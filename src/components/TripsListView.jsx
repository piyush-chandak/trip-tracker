import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  Copy,
  MapPin,
  Plus,
  Search,
  Users,
  WandSparkles
} from 'lucide-react';
import { computeTripStats, fmtDate, fmtMoney, fmtNum, fmtShortDate } from '../utils/tripMath';

export default function TripsListView({
  trips,
  currency,
  onOpenTrip,
  onNewTrip,
  onLoadSample,
  onDuplicateTrip
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const overall = useMemo(() => {
    let totalDist = 0;
    let totalBurnedLiters = 0;
    let totalFuelCost = 0;
    let totalSpend = 0;
    let distForMil = 0;
    let litersForMil = 0;

    const enriched = trips.map(t => {
      const st = computeTripStats(t);
      totalDist += st.distance;
      totalBurnedLiters += st.fuelConsumedLiters;
      totalFuelCost += st.netFuelCost;
      totalSpend += st.totalCost;
      if (st.distance > 0 && st.fuelConsumedLiters > 0) {
        distForMil += st.distance;
        litersForMil += st.fuelConsumedLiters;
      }
      return { trip: t, stats: st };
    });

    const activeCount = trips.filter(t => t.status === 'active').length;
    const avgMil = litersForMil > 0 ? distForMil / litersForMil : null;
    const avgFuelPerKm = totalDist > 0 && totalFuelCost > 0 ? totalFuelCost / totalDist : null;

    return {
      enriched,
      activeCount,
      totalDist,
      totalBurnedLiters,
      totalFuelCost,
      totalSpend,
      avgMil,
      avgFuelPerKm
    };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return overall.enriched
      .filter(({ trip: t }) => {
        if (filter !== 'all' && t.status !== filter) return false;
        if (q) {
          const memberNames = (t.members || []).map(m => m.name).join(' ');
          const hay = `${t.name} ${t.from || ''} ${t.to || ''} ${t.vehicle || ''} ${t.tripType || ''} ${memberNames} ${t.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.trip.status !== b.trip.status) return a.trip.status === 'active' ? -1 : 1;
        return (b.trip.startDate || '').localeCompare(a.trip.startDate || '');
      });
  }, [overall.enriched, filter, query]);

  return (
    <section>
      {/* Overall Summary Metrics */}
      <div className="results">
        <div className="metric">
          <div className="label">Total Trips</div>
          <div className="value">{trips.length}</div>
          <div className="sub">
            {overall.activeCount} active • {trips.length - overall.activeCount} completed
          </div>
        </div>
        <div className="metric">
          <div className="label">Total Distance</div>
          <div className="value">{fmtNum(overall.totalDist, 0)} km</div>
          <div className="sub">{fmtNum(overall.totalBurnedLiters, 1)} L fuel used</div>
        </div>
        <div className="metric metric-highlight">
          <div className="label">Overall Mileage</div>
          <div className="value positive">
            {overall.avgMil ? `${fmtNum(overall.avgMil, 1)} km/L` : '--'}
          </div>
          <div className="sub">
            {overall.avgFuelPerKm
              ? `Fuel cost/km: ${fmtMoney(overall.avgFuelPerKm, currency, 2)}`
              : 'Add distance & fuel'}
          </div>
        </div>
        <div className="metric">
          <div className="label">Net Trip Spend</div>
          <div className="value">{fmtMoney(overall.totalSpend, currency, 0)}</div>
          <div className="sub">Fuel: {fmtMoney(overall.totalFuelCost, currency, 0)}</div>
        </div>
      </div>

      {/* Trips List Card */}
      <div className="section">
        <div className="section-head">
          <div>
            <h2>Your Trips</h2>
            <p>Tap any trip to log petrol, leftover fuel, route stops &amp; Splitwise expenses.</p>
          </div>
          <div className="table-tools">
            <div className="view-toggle" role="group" aria-label="Filter trips">
              {['all', 'active', 'completed'].map(key => (
                <button
                  key={key}
                  type="button"
                  className={`toggle-btn ${filter === key ? 'active' : ''}`}
                  onClick={() => setFilter(key)}
                >
                  {key === 'all' ? 'All' : key === 'active' ? 'Active' : 'Completed'}
                </button>
              ))}
            </div>
            <div className="search-wrap">
              <Search size={13} className="search-icon" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search trip, route, car..."
              />
            </div>
          </div>
        </div>

        {!trips.length ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Compass size={26} />
            </div>
            <h3>Ready for your next drive?</h3>
            <p>
              Create a trip to track fuel fill-ups, leftover tank fuel, true mileage, route halts,
              car prep checklist, and Splitwise expense sharing.
            </p>
            <div className="empty-actions">
              <button type="button" className="primary btn-auto" onClick={onNewTrip}>
                <Plus size={15} /> Create First Trip
              </button>
              <button type="button" className="secondary" onClick={onLoadSample}>
                <WandSparkles size={15} /> Load Sample Trips
              </button>
            </div>
          </div>
        ) : !filteredTrips.length ? (
          <div className="empty-inline">No trips match your current filter or search.</div>
        ) : (
          <div className="trips-grid">
            {filteredTrips.map(({ trip: t, stats: st }) => {
              const budgetPct = t.budget > 0 ? Math.min(100, (st.totalCost / t.budget) * 100) : null;
              const barCls =
                t.budget > 0
                  ? st.totalCost > t.budget
                    ? 'danger'
                    : st.totalCost / t.budget > 0.85
                      ? 'warning'
                      : ''
                  : '';

              return (
                <article
                  key={t.id}
                  className="trip-card"
                  onClick={() => onOpenTrip(t.id)}
                >
                  <div className="trip-card-head">
                    <div>
                      <div className="trip-card-title">{t.name}</div>
                      <div className="trip-card-route">
                        {t.from || t.to ? (
                          <>
                            <MapPin size={12} className="route-pin" />
                            <span>
                              {t.from || 'Start'} → {t.to || 'Destination'}
                            </span>
                            <span>• {fmtShortDate(t.startDate)}</span>
                          </>
                        ) : (
                          <>
                            <Calendar size={12} />
                            <span>{fmtDate(t.startDate)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className={`status-pill ${t.status === 'active' ? 'active' : 'completed'}`}>
                      {t.status === 'active' ? 'Active' : 'Done'}
                    </span>
                  </div>

                  <div className="trip-card-stats">
                    <div className="tcs-item">
                      <span>Distance</span>
                      <strong>{st.distance ? `${fmtNum(st.distance, 0)} km` : '--'}</strong>
                    </div>
                    <div className="tcs-item">
                      <span>Mileage</span>
                      <strong className={st.mileage ? 'positive' : ''}>
                        {st.mileage ? `${fmtNum(st.mileage, 1)} km/L` : '--'}
                      </strong>
                    </div>
                    <div className="tcs-item">
                      <span>
                        Fuel ({fmtNum(st.fuelConsumedLiters, 1)} L{st.hasFuelLeftTracking ? ' used' : ''})
                      </span>
                      <strong>{fmtMoney(st.netFuelCost, currency, 0)}</strong>
                    </div>
                  </div>

                  {budgetPct !== null && (
                    <div>
                      <div className="budget-head" style={{ marginBottom: 4, fontSize: 11 }}>
                        <span className="muted">Budget {fmtMoney(t.budget, currency, 0)}</span>
                        <strong className={st.totalCost > t.budget ? 'negative' : ''}>
                          {Math.round((st.totalCost / t.budget) * 100)}%
                        </strong>
                      </div>
                      <div className="progress-bar-wrap">
                        <div className={`progress-bar-fill ${barCls}`} style={{ width: `${budgetPct}%` }} />
                      </div>
                    </div>
                  )}

                  <div className="trip-card-foot">
                    <span className="trip-card-meta-left">
                      <Users size={11} /> {st.travelers} • {st.entries.length}{' '}
                      {st.entries.length === 1 ? 'entry' : 'entries'}
                      {st.totalCostPerKm ? ` • ${fmtMoney(st.totalCostPerKm, currency, 2)}/km` : ''}
                      <button
                        type="button"
                        className="card-dup-btn"
                        title="Duplicate trip as template"
                        onClick={e => {
                          e.stopPropagation();
                          onDuplicateTrip(t.id);
                        }}
                      >
                        <Copy size={11} />
                      </button>
                    </span>
                    <span className="trip-card-spend">{fmtMoney(st.totalCost, currency, 0)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
