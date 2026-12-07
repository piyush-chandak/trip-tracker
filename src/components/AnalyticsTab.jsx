import React from 'react';
import { Fuel, Gauge } from 'lucide-react';
import {
  CATEGORY_META,
  fmtDate,
  fmtMoney,
  fmtNum,
  fmtShortDate,
  memberNameById
} from '../utils/tripMath';

export default function AnalyticsTab({ trip, stats, currency }) {
  const breakdownItems = Object.entries(stats.breakdown).sort((a, b) => b[1] - a[1]);

  // Donut geometry
  const r = 64;
  const cx = 88;
  const cy = 88;
  const circumference = 2 * Math.PI * r;

  // Daily Bar Chart geometry
  const series = stats.dailySeries;
  const peakDay = series.length
    ? series.reduce((best, d) => (d.amount > best.amount ? d : best), series[0])
    : null;
  const W = 460;
  const H = 195;
  const padL = 14;
  const padR = 14;
  const padT = 26;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = series.length ? Math.max(100, ...series.map(s => s.amount)) : 100;
  const slotW = series.length ? plotW / series.length : plotW;
  const barW = Math.min(46, slotW * 0.58);
  const avgAmt = series.length ? series.reduce((s, d) => s + d.amount, 0) / series.length : 0;
  const avgY = padT + plotH - (avgAmt / maxVal) * plotH;

  // Tank gauge percentages
  const tankCap = stats.tankCapacity || 45;
  const endFuelPct = stats.hasFuelLeftTracking
    ? Math.min(100, Math.round((stats.endFuelLiters / tankCap) * 100))
    : null;

  return (
    <div>
      {/* 4 Deep Efficiency Metrics */}
      <div className="results results-analytics">
        <div className="metric">
          <div className="label">Consumption Rate</div>
          <div className="value">
            {stats.lPer100 ? `${fmtNum(stats.lPer100, 2)} L/100km` : '--'}
          </div>
          <div className="sub">
            {stats.kmPer100Curr
              ? `${fmtNum(stats.kmPer100Curr, 1)} km per ${currency}100 fuel`
              : 'Add distance & fuel'}
          </div>
        </div>
        <div className="metric">
          <div className="label">Avg Fuel Price</div>
          <div className="value">
            {stats.avgFuelPrice ? `${fmtMoney(stats.avgFuelPrice, currency, 2)}/L` : '--'}
          </div>
          <div className="sub">
            {stats.minFuelPrice && stats.maxFuelPrice
              ? `Min ${fmtMoney(stats.minFuelPrice, currency, 1)} • Max ${fmtMoney(stats.maxFuelPrice, currency, 1)}`
              : 'No fuel fills logged'}
          </div>
        </div>
        <div className="metric">
          <div className="label">Daily Average</div>
          <div className="value">
            {stats.totalCost > 0 ? `${fmtMoney(stats.costPerDay, currency, 0)}/day` : '--'}
          </div>
          <div className="sub">
            {stats.kmPerDay
              ? `${fmtNum(stats.kmPerDay, 0)} km/day (${stats.daysCount}d trip)`
              : `${stats.daysCount} ${stats.daysCount === 1 ? 'day' : 'days'} tracked`}
          </div>
        </div>
        <div className="metric">
          <div className="label">Est. CO₂ Footprint</div>
          <div className="value">
            {stats.fuelConsumedLiters > 0 ? `${fmtNum(stats.co2Kg, 1)} kg` : '--'}
          </div>
          <div className="sub">
            {stats.fuelType === 'EV'
              ? 'Zero tailpipe emissions'
              : `${stats.fuelType} (${fmtNum(stats.fuelConsumedLiters, 1)} L burned)`}
          </div>
        </div>
      </div>

      {/* Fuel Tank & Leftover Summary Card */}
      <div className="section" style={{ marginTop: 0, marginBottom: 12 }}>
        <div className="section-head" style={{ marginBottom: 10 }}>
          <div>
            <h2>Fuel Tank Balance &amp; Leftover Analysis</h2>
            <p>
              Start fuel + filled − fuel left at end = true fuel burned for accurate mileage &amp; cost sharing
            </p>
          </div>
          <span className="mini-tag">
            <Gauge size={12} style={{ marginRight: 4 }} />
            Tank: {fmtNum(tankCap, 0)} L
          </span>
        </div>

        <div className="tank-analytics-grid">
          <div className="tank-stat-box">
            <span>Start Fuel</span>
            <strong>{trip.startFuel !== null ? `${fmtNum(stats.startFuelLiters, 1)} L` : '0 L (not set)'}</strong>
          </div>
          <div className="tank-stat-box">
            <span>Fuel Filled</span>
            <strong>+{fmtNum(stats.totalFuelFilledLiters, 2)} L</strong>
          </div>
          <div className="tank-stat-box">
            <span>Fuel Left at End</span>
            <strong className="positive">
              {stats.hasFuelLeftTracking ? `${fmtNum(stats.endFuelLiters, 1)} L (${endFuelPct}%)` : 'Not set'}
            </strong>
          </div>
          <div className="tank-stat-box">
            <span>Actual Fuel Used</span>
            <strong>{fmtNum(stats.fuelConsumedLiters, 2)} L</strong>
          </div>
        </div>

        {stats.hasFuelLeftTracking && (
          <div className="tank-extra-strip">
            <span>
              <Fuel size={13} /> Leftover Value:{' '}
              <strong>{fmtMoney(stats.leftoverFuelValue, currency, 0)}</strong>
              {trip.adjustLeftoverFuel && (
                <em className="muted"> (credited to split)</em>
              )}
            </span>
            {stats.estRemainingRangeKm && (
              <span>
                Est. Range Left: <strong>~{fmtNum(stats.estRemainingRangeKm, 0)} km</strong>
              </span>
            )}
            {stats.refillToFullLiters !== null && stats.refillToFullCost !== null && (
              <span>
                To Full Tank: <strong>{fmtNum(stats.refillToFullLiters, 1)} L</strong> (
                {fmtMoney(stats.refillToFullCost, currency, 0)})
              </span>
            )}
          </div>
        )}
      </div>

      {/* Charts Grid */}
      <div className="analytics-charts-grid">
        {/* Donut Chart */}
        <div className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <div>
              <h2>Spend Distribution</h2>
              <p>Share of every expense category on this trip</p>
            </div>
          </div>

          {!breakdownItems.length || stats.totalCost <= 0 ? (
            <div className="empty-inline">Add expenses to see your visual spending donut chart.</div>
          ) : (
            <div className="donut-layout">
              <svg className="donut-svg" viewBox="0 0 176 176" role="img" aria-label="Spend distribution donut chart">
                <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--line)" strokeWidth="22" />
                {(() => {
                  let offset = 0;
                  return breakdownItems.map(([cat, amt]) => {
                    const frac = amt / stats.totalCost;
                    const dash = frac * circumference;
                    const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
                    const curOffset = offset;
                    offset += dash;
                    return (
                      <circle
                        key={cat}
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="none"
                        stroke={meta.color}
                        strokeWidth="22"
                        strokeDasharray={`${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`}
                        strokeDashoffset={(-curOffset).toFixed(2)}
                        transform={`rotate(-90 ${cx} ${cy})`}
                      >
                        <title>
                          {cat}: {fmtMoney(amt, currency, 0)} ({Math.round(frac * 100)}%)
                        </title>
                      </circle>
                    );
                  });
                })()}
                <text x={cx} y={cy - 4} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--muted)">
                  NET TOTAL
                </text>
                <text x={cx} y={cy + 16} textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--ink)">
                  {fmtMoney(stats.totalCost, currency, 0)}
                </text>
              </svg>

              <div className="donut-list">
                {breakdownItems.map(([cat, amt]) => {
                  const pct = Math.round((amt / stats.totalCost) * 100);
                  const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
                  return (
                    <div key={cat} className="legend-item">
                      <div className="legend-left">
                        <span className="legend-dot" style={{ background: meta.color }} />
                        <span>
                          <strong>{cat}</strong> <span className="legend-pct">({pct}%)</span>
                        </span>
                      </div>
                      <strong>{fmtMoney(amt, currency, 0)}</strong>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Daily Spending Bar Chart */}
        <div className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <div>
              <h2>Daily Spending Trend</h2>
              <p>How much was spent each day of the trip</p>
            </div>
            <span className="mini-tag">
              {peakDay ? `Peak: ${fmtShortDate(peakDay.date)} (${fmtMoney(peakDay.amount, currency, 0)})` : 'Peak: --'}
            </span>
          </div>

          {!series.length ? (
            <div className="empty-inline">Daily spending bars will appear as you add trip entries.</div>
          ) : (
            <div className="svg-chart-wrap">
              <svg
                className="svg-bar-chart"
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Daily spending bar chart"
              >
                <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="var(--line)" />
                <line
                  x1={padL}
                  y1={avgY}
                  x2={W - padR}
                  y2={avgY}
                  stroke="var(--muted)"
                  strokeDasharray="4 4"
                  opacity="0.5"
                />
                {series.map((d, i) => {
                  const bh = Math.max(4, (d.amount / maxVal) * plotH);
                  const xCenter = padL + slotW * i + slotW / 2;
                  const x = xCenter - barW / 2;
                  const y = padT + plotH - bh;
                  const isPeak = peakDay && d.date === peakDay.date && series.length > 1;
                  const shortVal = d.amount >= 1000 ? `${(d.amount / 1000).toFixed(1)}k` : Math.round(d.amount);
                  return (
                    <g key={d.date}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={bh}
                        rx="6"
                        fill={isPeak ? 'var(--amber)' : 'var(--primary)'}
                      >
                        <title>
                          {fmtDate(d.date)}: {fmtMoney(d.amount, currency, 0)}
                        </title>
                      </rect>
                      <text
                        x={xCenter}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="700"
                        fill="var(--ink)"
                      >
                        {currency}
                        {shortVal}
                      </text>
                      <text x={xCenter} y={H - 10} textAnchor="middle" fontSize="10.5" fill="var(--muted)">
                        {fmtShortDate(d.date)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Fuel Stops & Segment Mileage */}
      <div className="section">
        <div className="section-head">
          <div>
            <h2>Fuel Stops &amp; Segment Mileage</h2>
            <p>Compare fuel pump rates and segment efficiency between odometer readings</p>
          </div>
        </div>

        {!stats.fuelLegs.length ? (
          <div className="empty-inline">
            Log fuel fill-ups with odometer readings to compare pump prices and segment mileage (e.g. highway vs ghat).
          </div>
        ) : (
          <div className="legs-grid">
            {stats.fuelLegs.map(leg => (
              <div key={leg.id} className="leg-card">
                <div className="leg-head">
                  <span>
                    #{leg.index} {leg.title || 'Fuel Stop'}
                  </span>
                  <strong className="positive">
                    {leg.legMil ? `${fmtNum(leg.legMil, 1)} km/L` : fmtMoney(leg.amount, currency, 0)}
                  </strong>
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {fmtShortDate(leg.date)} • {fmtNum(leg.liters, 2)} L @{' '}
                  <strong>{fmtMoney(leg.pricePerLiter, currency, 2)}/L</strong> •{' '}
                  {memberNameById(trip, leg.paidById)}
                </div>
                <div className="leg-stats">
                  <span>{leg.odometer ? `Odo: ${fmtNum(leg.odometer, 0)} km` : 'No odometer'}</span>
                  <span>
                    {leg.legDist
                      ? `Segment: +${fmtNum(leg.legDist, 0)} km`
                      : `Paid: ${fmtMoney(leg.amount, currency, 0)}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
