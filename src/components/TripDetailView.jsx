import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChartPie,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Fuel,
  Gauge,
  MapPinned,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Users,
  Wallet
} from 'lucide-react';
import {
  CATEGORY_META,
  computeTripStats,
  fmtDate,
  fmtMoney,
  fmtNum,
  fmtShortDate,
  getLastFuelPrice,
  memberNameById,
  todayStr,
  uid
} from '../utils/tripMath';
import CategoryIcon from './CategoryIcon';
import AnalyticsTab from './AnalyticsTab';
import JourneyTab from './JourneyTab';
import MembersSplitTab from './MembersSplitTab';

export default function TripDetailView({
  trip,
  allTrips,
  currency,
  onBack,
  onEditTrip,
  onDeleteTrip,
  onUpdateTrip,
  onToast
}) {
  const stats = useMemo(() => computeTripStats(trip), [trip]);
  const [activeTab, setActiveTab] = useState('log');
  const [entryFilter, setEntryFilter] = useState('all');

  // Inline Entry Form state
  const [entryType, setEntryType] = useState('fuel');
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [lastEditedFuel, setLastEditedFuel] = useState([]);

  const [fAmount, setFAmount] = useState('');
  const [fPrice, setFPrice] = useState(() => String(getLastFuelPrice(allTrips, trip)));
  const [fLiters, setFLiters] = useState('');
  const [fDate, setFDate] = useState(todayStr());
  const [fOdo, setFOdo] = useState('');
  const [fStation, setFStation] = useState('');

  const [expCat, setExpCat] = useState('Toll');
  const [eAmount, setEAmount] = useState('');
  const [eDate, setEDate] = useState(todayStr());
  const [eTitle, setETitle] = useState('');

  const [paidById, setPaidById] = useState(trip.members[0]?.id || '');
  const [splitIds, setSplitIds] = useState(() => new Set(trip.members.map(m => m.id)));

  // Collapsible Tank Fuel Left & Quick Odometer
  const [tankOpen, setTankOpen] = useState(true);
  const [startFuelIn, setStartFuelIn] = useState(
    trip.startFuel !== null && trip.startFuel !== undefined ? String(trip.startFuel) : ''
  );
  const [endFuelIn, setEndFuelIn] = useState(
    trip.endFuel !== null && trip.endFuel !== undefined ? String(trip.endFuel) : ''
  );

  const [odoOpen, setOdoOpen] = useState(false);
  const [qStartOdo, setQStartOdo] = useState(trip.startOdo ?? '');
  const [qEndOdo, setQEndOdo] = useState(trip.endOdo ?? '');
  const [qManualDist, setQManualDist] = useState(trip.manualDistance ?? '');

  // Keep local quick inputs synced when trip changes
  useEffect(() => {
    setStartFuelIn(trip.startFuel !== null && trip.startFuel !== undefined ? String(trip.startFuel) : '');
    setEndFuelIn(trip.endFuel !== null && trip.endFuel !== undefined ? String(trip.endFuel) : '');
    setQStartOdo(trip.startOdo ?? '');
    setQEndOdo(trip.endOdo ?? '');
    setQManualDist(trip.manualDistance ?? '');

    const validIds = new Set(trip.members.map(m => m.id));
    if (!validIds.has(paidById)) {
      setPaidById(trip.members[0]?.id || '');
    }
    setSplitIds(prev => {
      const next = new Set([...prev].filter(id => validIds.has(id)));
      return next.size ? next : new Set(trip.members.map(m => m.id));
    });
  }, [trip]);

  const resetEntryForm = () => {
    setEditingEntryId(null);
    setLastEditedFuel([]);
    setFAmount('');
    setFPrice(String(getLastFuelPrice(allTrips, trip)));
    setFLiters('');
    setFDate(todayStr());
    setFOdo('');
    setFStation('');
    setEAmount('');
    setEDate(todayStr());
    setETitle('');
    setPaidById(trip.members[0]?.id || '');
    setSplitIds(new Set(trip.members.map(m => m.id)));
  };

  const handleFuelCalc = (field, rawVal) => {
    const updatedOrder = [field, ...lastEditedFuel.filter(f => f !== field)].slice(0, 2);
    setLastEditedFuel(updatedOrder);
    const has = f => updatedOrder.includes(f);

    let amt = field === 'amount' ? rawVal : fAmount;
    let prc = field === 'price' ? rawVal : fPrice;
    let lit = field === 'liters' ? rawVal : fLiters;

    const aNum = parseFloat(amt);
    const pNum = parseFloat(prc);
    const lNum = parseFloat(lit);

    if (field === 'amount') {
      setFAmount(rawVal);
      if (pNum > 0 && !has('liters')) setFLiters(aNum > 0 ? (aNum / pNum).toFixed(2) : '');
      else if (lNum > 0) setFPrice(aNum > 0 ? (aNum / lNum).toFixed(2) : '');
    } else if (field === 'price') {
      setFPrice(rawVal);
      if (aNum > 0 && !has('liters')) setFLiters(pNum > 0 ? (aNum / pNum).toFixed(2) : '');
      else if (lNum > 0) setFAmount(pNum > 0 ? (pNum * lNum).toFixed(2) : '');
    } else if (field === 'liters') {
      setFLiters(rawVal);
      if (pNum > 0 && !has('amount')) setFAmount(lNum > 0 ? (pNum * lNum).toFixed(2) : '');
      else if (aNum > 0) setFPrice(lNum > 0 ? (aNum / lNum).toFixed(2) : '');
    }
  };

  const handleEntrySubmit = e => {
    e.preventDefault();
    const allIds = trip.members.map(m => m.id);
    const chosenSplit = [...splitIds].filter(id => allIds.includes(id));
    if (!chosenSplit.length) {
      onToast('Select at least 1 member to split with');
      return;
    }
    const splitAmongIds = chosenSplit.length >= allIds.length ? null : chosenSplit;
    const payerId = allIds.includes(paidById) ? paidById : allIds[0];

    let entryObj;
    if (entryType === 'fuel') {
      const amount = parseFloat(fAmount);
      const liters = parseFloat(fLiters);
      const price = parseFloat(fPrice);
      if (!(amount > 0)) {
        onToast('Enter fuel amount paid');
        return;
      }
      const finalLiters = liters > 0 ? liters : price > 0 ? amount / price : 0;
      const finalPrice = price > 0 ? price : finalLiters > 0 ? amount / finalLiters : 0;

      entryObj = {
        id: editingEntryId || uid('e'),
        type: 'fuel',
        category: 'Fuel',
        date: fDate || todayStr(),
        amount,
        liters: Number(finalLiters.toFixed(2)),
        pricePerLiter: Number(finalPrice.toFixed(2)),
        odometer: fOdo !== '' ? parseFloat(fOdo) : null,
        title: fStation.trim() || 'Fuel Fill-up',
        paidById: payerId,
        splitAmongIds,
        createdAt: Date.now()
      };
    } else {
      const amount = parseFloat(eAmount);
      if (!(amount > 0)) {
        onToast('Enter expense amount');
        return;
      }
      entryObj = {
        id: editingEntryId || uid('e'),
        type: 'expense',
        category: expCat,
        date: eDate || todayStr(),
        amount,
        title: eTitle.trim() || expCat,
        paidById: payerId,
        splitAmongIds,
        createdAt: Date.now()
      };
    }

    const nextEntries = editingEntryId
      ? trip.entries.map(x => (x.id === editingEntryId ? { ...x, ...entryObj } : x))
      : [...trip.entries, entryObj];

    onUpdateTrip({ ...trip, entries: nextEntries });
    onToast(editingEntryId ? 'Entry updated' : entryType === 'fuel' ? 'Fuel fill-up added!' : 'Expense added!');
    resetEntryForm();
  };

  const handleLoadEntryForEdit = entry => {
    setActiveTab('log');
    setEditingEntryId(entry.id);
    setLastEditedFuel([]);

    if (entry.type === 'fuel') {
      setEntryType('fuel');
      setFAmount(String(entry.amount));
      setFPrice(entry.pricePerLiter ? String(Number(entry.pricePerLiter.toFixed(2))) : '');
      setFLiters(entry.liters ? String(entry.liters) : '');
      setFDate(entry.date || todayStr());
      setFOdo(entry.odometer ?? '');
      setFStation(entry.title || '');
    } else {
      setEntryType('expense');
      setExpCat(entry.category || 'Other');
      setEAmount(String(entry.amount));
      setEDate(entry.date || todayStr());
      setETitle(entry.title || '');
    }

    setPaidById(entry.paidById || trip.members[0]?.id || '');
    setSplitIds(
      Array.isArray(entry.splitAmongIds) && entry.splitAmongIds.length
        ? new Set(entry.splitAmongIds)
        : new Set(trip.members.map(m => m.id))
    );
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleDeleteEntry = entryId => {
    if (!window.confirm('Delete this entry?')) return;
    onUpdateTrip({
      ...trip,
      entries: trip.entries.filter(x => x.id !== entryId)
    });
    if (editingEntryId === entryId) resetEntryForm();
    onToast('Entry deleted');
  };

  const handleSaveFuelTank = () => {
    onUpdateTrip({
      ...trip,
      startFuel: startFuelIn !== '' ? Math.max(0, parseFloat(startFuelIn)) : null,
      endFuel: endFuelIn !== '' ? Math.max(0, parseFloat(endFuelIn)) : null
    });
    onToast('Tank fuel levels updated!');
  };

  const handleSaveQuickOdo = () => {
    onUpdateTrip({
      ...trip,
      startOdo: qStartOdo !== '' ? parseFloat(qStartOdo) : null,
      endOdo: qEndOdo !== '' ? parseFloat(qEndOdo) : null,
      manualDistance: qManualDist !== '' ? parseFloat(qManualDist) : null
    });
    onToast('Trip distance updated!');
  };

  const handleToggleSplitMember = memId => {
    setSplitIds(prev => {
      const next = new Set(prev);
      if (next.has(memId)) {
        if (next.size === 1) {
          onToast('At least 1 member must be in the split');
          return prev;
        }
        next.delete(memId);
      } else {
        next.add(memId);
      }
      return next;
    });
  };

  const buildShareSummary = () => {
    const lines = [
      `🚗 *${trip.name}*`,
      trip.from || trip.to ? `📍 ${trip.from || 'Start'} → ${trip.to || 'Destination'}` : null,
      `📅 ${fmtDate(trip.startDate)}${trip.endDate ? ` to ${fmtDate(trip.endDate)}` : ''} (${stats.daysCount}d)`,
      trip.vehicle ? `🚘 ${trip.vehicle} (${stats.fuelType})` : null,
      `👥 Members: ${stats.members.map(m => m.name).join(', ')}`,
      '',
      `📊 *Trip Summary*`,
      stats.distance ? `• Distance: ${fmtNum(stats.distance, 0)} km` : null,
      stats.fuelConsumedLiters
        ? `• Fuel Used: ${fmtNum(stats.fuelConsumedLiters, 2)} L${stats.hasFuelLeftTracking ? ` (${fmtNum(stats.endFuelLiters, 1)} L left)` : ''}`
        : null,
      stats.mileage ? `• Avg Mileage: ${fmtNum(stats.mileage, 2)} km/L` : null,
      `• Net Trip Spend: ${fmtMoney(stats.totalCost, currency, 0)}${stats.totalCostPerKm ? ` (${fmtMoney(stats.totalCostPerKm, currency, 2)}/km)` : ''}`,
      stats.leftoverAdjustment > 0
        ? `• Leftover Fuel Credit: -${fmtMoney(stats.leftoverAdjustment, currency, 0)} (kept by ${memberNameById(trip, trip.fuelKeeperId)})`
        : null
    ].filter(x => x !== null);

    const cats = Object.entries(stats.breakdown).sort((a, b) => b[1] - a[1]);
    if (cats.length) {
      lines.push('', '💰 *Breakdown*');
      cats.forEach(([cat, amt]) => {
        lines.push(`• ${cat}: ${fmtMoney(amt, currency, 0)} (${Math.round((amt / stats.totalCost) * 100)}%)`);
      });
    }

    if (stats.members.length > 1 && stats.totalPaidCost > 0) {
      lines.push('', '👤 *Member Summary*');
      stats.balances.forEach(b => {
        lines.push(`• ${b.name}: Paid ${fmtMoney(b.paid, currency, 0)} | Share ${fmtMoney(b.share, currency, 0)}`);
      });
    }

    if (stats.settlements.length) {
      lines.push('', '🤝 *Who Pays Whom*');
      stats.settlements.forEach(s => {
        lines.push(`• ${s.from} → ${s.to}: ${fmtMoney(s.amount, currency, 0)}`);
      });
    }

    return lines.join('\n');
  };

  const handleCopySummary = (msg = 'Trip summary copied (WhatsApp ready)!') => {
    const text = buildShareSummary();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => onToast(msg)).catch(() => onToast('Copy failed'));
    } else {
      onToast('Clipboard unavailable');
    }
  };

  const handleExportCsv = () => {
    if (!trip.entries.length) {
      onToast('No entries to export');
      return;
    }
    const headers = ['Date', 'Type', 'Category', 'Title', 'Amount', 'Liters', 'Price/L', 'Odometer', 'Paid By', 'Split Between'];
    const rows = trip.entries.map(e => {
      const splitNames =
        Array.isArray(e.splitAmongIds) && e.splitAmongIds.length
          ? e.splitAmongIds.map(id => memberNameById(trip, id)).join(' / ')
          : 'All';
      return [
        e.date || '',
        e.type || '',
        e.category || '',
        e.title || '',
        e.amount ?? '',
        e.liters ?? '',
        e.pricePerLiter ?? '',
        e.odometer ?? '',
        memberNameById(trip, e.paidById),
        splitNames
      ]
        .map(c => `"${String(c).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(trip.name || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-expenses.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Trip CSV exported!');
  };

  const filteredEntries = useMemo(() => {
    let list = [...stats.entries];
    if (entryFilter === 'fuel') list = list.filter(e => e.type === 'fuel');
    if (entryFilter === 'expense') list = list.filter(e => e.type !== 'fuel');
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
  }, [stats.entries, entryFilter]);

  const breakdownEntries = Object.entries(stats.breakdown).sort((a, b) => b[1] - a[1]);
  const fuelPctShare = stats.totalCost > 0 ? Math.round((stats.netFuelCost / stats.totalCost) * 100) : 0;

  const prepChecks = trip.checklist || [];
  const prepDone = prepChecks.filter(c => c.done).length;

  const metaLine = [
    trip.from || trip.to ? `${trip.from || 'Start'} → ${trip.to || 'Destination'}` : null,
    `${fmtDate(trip.startDate)}${trip.endDate ? ` – ${fmtDate(trip.endDate)}` : ''} (${stats.daysCount}d)`,
    trip.vehicle ? `${trip.vehicle} (${stats.fuelType})` : stats.fuelType,
    `${stats.travelers} ${stats.travelers > 1 ? 'members' : 'member'}`
  ]
    .filter(Boolean)
    .join('  •  ');

  const budgetPct = trip.budget > 0 ? (stats.totalCost / trip.budget) * 100 : null;
  const budgetRem = trip.budget > 0 ? trip.budget - stats.totalCost : 0;

  return (
    <section>
      {/* Top Bar */}
      <div className="detail-topbar">
        <div className="detail-top-left">
          <button type="button" className="reset btn-back no-print" onClick={onBack} title="Back to all trips">
            <ArrowLeft size={14} /> <span>Trips</span>
          </button>

          <div className="detail-title-wrap">
            <div className="detail-title-row">
              <h2>{trip.name}</h2>
              <span className={`status-pill ${trip.status === 'active' ? 'active' : 'completed'}`}>
                {trip.status === 'active' ? 'Active' : 'Completed'}
              </span>
              {trip.tripType && <span className="tag-pill">{trip.tripType}</span>}
            </div>
            <div className="detail-meta">{metaLine}</div>
          </div>
        </div>

        <div className="detail-actions no-print">
          <button type="button" className="secondary" onClick={() => handleCopySummary()} title="Copy WhatsApp-ready summary">
            <Share2 size={14} /> <span>Share</span>
          </button>
          <button type="button" className="reset" onClick={() => window.print()} title="Print / Save PDF">
            <Printer size={14} />
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              const nextStatus = trip.status === 'active' ? 'completed' : 'active';
              onUpdateTrip({
                ...trip,
                status: nextStatus,
                endDate: nextStatus === 'completed' && !trip.endDate ? todayStr() : trip.endDate
              });
              onToast(nextStatus === 'completed' ? 'Trip marked completed!' : 'Trip reopened');
            }}
          >
            {trip.status === 'active' ? <Check size={14} /> : <RotateCcw size={14} />}
            <span>{trip.status === 'active' ? 'Mark Done' : 'Reopen'}</span>
          </button>
          <button type="button" className="reset" onClick={onEditTrip} title="Edit Trip">
            <Pencil size={14} />
          </button>
          <button type="button" className="reset btn-danger-subtle" onClick={onDeleteTrip} title="Delete Trip">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* 4 Primary Trip Metrics */}
      <div className="results">
        <div className="metric">
          <div className="label">{stats.leftoverAdjustment > 0 ? 'Net Trip Spend' : 'Total Trip Spend'}</div>
          <div className="value">{fmtMoney(stats.totalCost, currency, 0)}</div>
          <div className="sub">
            {stats.leftoverAdjustment > 0
              ? `Paid ${fmtMoney(stats.totalPaidCost, currency, 0)} − ${fmtMoney(stats.leftoverAdjustment, currency, 0)} left`
              : stats.travelers > 1
                ? `Avg ${fmtMoney(stats.costPerPerson, currency, 0)} / member (${stats.travelers})`
                : `Fuel ${fmtMoney(stats.netFuelCost, currency, 0)} + Other ${fmtMoney(stats.totalOtherCost, currency, 0)}`}
          </div>
        </div>

        <div className="metric metric-highlight">
          <div className="label">Trip Mileage</div>
          <div className="value positive">{stats.mileage ? `${fmtNum(stats.mileage, 2)} km/L` : '--'}</div>
          <div className="sub">
            {fmtNum(stats.fuelConsumedLiters, 2)} L used
            {stats.hasFuelLeftTracking ? ` • ${fmtNum(stats.endFuelLiters, 1)} L left` : ''}
          </div>
        </div>

        <div className="metric">
          <div className="label">Distance Driven</div>
          <div className="value">{stats.distance ? `${fmtNum(stats.distance, 0)} km` : '--'}</div>
          <div className="sub">{stats.distSource || 'Update odometer/distance'}</div>
        </div>

        <div className="metric">
          <div className="label">Cost per km</div>
          <div className="value">{stats.totalCostPerKm ? fmtMoney(stats.totalCostPerKm, currency, 2) : '--'}</div>
          <div className="sub">
            {stats.fuelCostPerKm ? `Fuel/km: ${fmtMoney(stats.fuelCostPerKm, currency, 2)}` : 'Needs distance + entries'}
          </div>
        </div>
      </div>

      {/* Live Insight Banner */}
      <div className={`insight-banner ${stats.totalCost > 0 ? 'has-data' : ''}`}>
        <Sparkles size={15} />
        <span>
          {stats.totalCost > 0 ? (
            <>
              {stats.distance > 0 && stats.mileage ? (
                <>
                  Drove <strong>{fmtNum(stats.distance, 0)} km</strong> burning{' '}
                  <strong>{fmtNum(stats.fuelConsumedLiters, 1)} L</strong> (
                  <strong>{fmtNum(stats.mileage, 1)} km/L</strong>).{' '}
                </>
              ) : stats.distance > 0 ? (
                <>
                  Distance tracked: <strong>{fmtNum(stats.distance, 0)} km</strong>.{' '}
                </>
              ) : null}
              {stats.hasFuelLeftTracking && stats.endFuelLiters > 0 && (
                <>
                  <strong>{fmtNum(stats.endFuelLiters, 1)} L</strong> left in tank (~
                  <strong>{fmtMoney(stats.leftoverFuelValue, currency, 0)}</strong>
                  {stats.estRemainingRangeKm ? `, ~${fmtNum(stats.estRemainingRangeKm, 0)} km range` : ''}).{' '}
                </>
              )}
              Fuel is <strong>{fuelPctShare}%</strong> ({fmtMoney(stats.netFuelCost, currency, 0)}) of your{' '}
              <strong>{fmtMoney(stats.totalCost, currency, 0)}</strong> net spend.
            </>
          ) : (
            'Add your first petrol fill-up or trip expense below to calculate live mileage, leftover fuel, analytics & splits.'
          )}
        </span>
      </div>

      {/* Budget Progress Bar */}
      {budgetPct !== null && (
        <div className="budget-card">
          <div className="budget-head">
            <span>
              <Wallet size={13} /> Trip Budget: <strong>{fmtMoney(trip.budget, currency, 0)}</strong>
            </span>
            <span>
              {budgetRem >= 0 ? (
                <>
                  <strong className="positive">{Math.round(budgetPct)}% used</strong> ({fmtMoney(budgetRem, currency, 0)} left)
                </>
              ) : (
                <>
                  <strong className="negative">Over budget by {fmtMoney(Math.abs(budgetRem), currency, 0)}</strong> (
                  {Math.round(budgetPct)}%)
                </>
              )}
            </span>
          </div>
          <div className="progress-bar-wrap">
            <div
              className={`progress-bar-fill ${budgetPct > 100 ? 'danger' : budgetPct > 85 ? 'warning' : ''}`}
              style={{ width: `${Math.min(100, budgetPct)}%` }}
            />
          </div>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="detail-tabs-wrap no-print">
        <div className="detail-tabs" role="tablist">
          <button
            type="button"
            className={`dtab ${activeTab === 'log' ? 'active' : ''}`}
            onClick={() => setActiveTab('log')}
          >
            <Fuel size={14} /> <span>Fuel &amp; Expenses</span>
          </button>
          <button
            type="button"
            className={`dtab ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <ChartPie size={14} /> <span>Analytics</span>
          </button>
          <button
            type="button"
            className={`dtab ${activeTab === 'journey' ? 'active' : ''}`}
            onClick={() => setActiveTab('journey')}
          >
            <MapPinned size={14} /> <span>Stops &amp; Prep</span>
            {prepChecks.length > 0 && (
              <span className="tab-badge">
                {prepDone}/{prepChecks.length}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`dtab ${activeTab === 'split' ? 'active' : ''}`}
            onClick={() => setActiveTab('split')}
          >
            <Users size={14} /> <span>Members &amp; Split</span>
            <span className="tab-badge">{stats.members.length}</span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: FUEL & EXPENSES ================= */}
      {activeTab === 'log' && (
        <div className="layout detail-layout">
          {/* LEFT PANEL */}
          <aside className="panel add-entry-panel no-print">
            <div className="panel-header">
              <h2>{editingEntryId ? 'Edit Entry' : 'Add to Trip'}</h2>
              <div className="presets" role="group" aria-label="Entry type">
                <button
                  type="button"
                  className={`preset-chip ${entryType === 'fuel' ? 'active' : ''}`}
                  onClick={() => setEntryType('fuel')}
                >
                  <Fuel size={13} /> Fuel
                </button>
                <button
                  type="button"
                  className={`preset-chip ${entryType === 'expense' ? 'active' : ''}`}
                  onClick={() => setEntryType('expense')}
                >
                  <Receipt size={13} /> Expense
                </button>
              </div>
            </div>

            <form onSubmit={handleEntrySubmit}>
              {entryType === 'fuel' ? (
                <div>
                  <div className="calc-tip">Enter any 2 of Amount, Price/L, or Liters — 3rd auto-calculates</div>

                  <div className="field">
                    <label htmlFor="fAmount">
                      Amount Paid <span className="muted">Required</span>
                    </label>
                    <div className="input-wrap">
                      <span className="currency-prefix">{currency}</span>
                      <input
                        id="fAmount"
                        type="number"
                        min="0"
                        step="any"
                        value={fAmount}
                        onChange={e => handleFuelCalc('amount', e.target.value)}
                        placeholder="e.g. 2000"
                      />
                    </div>
                  </div>

                  <div className="field-row-equal">
                    <div className="field">
                      <label htmlFor="fPrice">Price / L</label>
                      <div className="input-wrap">
                        <span className="currency-prefix">{currency}</span>
                        <input
                          id="fPrice"
                          type="number"
                          min="0"
                          step="any"
                          value={fPrice}
                          onChange={e => handleFuelCalc('price', e.target.value)}
                          placeholder="104.5"
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="fLiters">
                        Quantity <span>Liters</span>
                      </label>
                      <input
                        id="fLiters"
                        type="number"
                        min="0"
                        step="any"
                        value={fLiters}
                        onChange={e => handleFuelCalc('liters', e.target.value)}
                        placeholder="19.14"
                      />
                    </div>
                  </div>

                  <div className="field-row-equal">
                    <div className="field">
                      <label htmlFor="fDate">Date</label>
                      <input id="fDate" type="date" value={fDate} onChange={e => setFDate(e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="fOdo">
                        Odometer <span>km (opt)</span>
                      </label>
                      <input
                        id="fOdo"
                        type="number"
                        min="0"
                        step="0.1"
                        value={fOdo}
                        onChange={e => setFOdo(e.target.value)}
                        placeholder="Optional"
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="fStation">Petrol Pump / Location</label>
                    <input
                      id="fStation"
                      type="text"
                      value={fStation}
                      onChange={e => setFStation(e.target.value)}
                      placeholder="e.g. IndianOil NH48, Full tank"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <div className="field">
                    <label>Category</label>
                    <div className="cat-chips">
                      {['Toll', 'Food', 'Stay', 'Parking', 'Repair', 'Other'].map(cat => (
                        <button
                          key={cat}
                          type="button"
                          className={`cat-chip ${expCat === cat ? 'active' : ''}`}
                          onClick={() => setExpCat(cat)}
                        >
                          <CategoryIcon category={cat} size={12} /> {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-row-equal">
                    <div className="field">
                      <label htmlFor="eAmount">Amount</label>
                      <div className="input-wrap">
                        <span className="currency-prefix">{currency}</span>
                        <input
                          id="eAmount"
                          type="number"
                          min="0"
                          step="any"
                          value={eAmount}
                          onChange={e => setEAmount(e.target.value)}
                          placeholder="e.g. 450"
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="eDate">Date</label>
                      <input id="eDate" type="date" value={eDate} onChange={e => setEDate(e.target.value)} />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="eTitle">Description</label>
                    <input
                      id="eTitle"
                      type="text"
                      value={eTitle}
                      onChange={e => setETitle(e.target.value)}
                      placeholder="e.g. Expressway FASTag, Highway Dhaba"
                    />
                  </div>
                </div>
              )}

              {/* Splitwise Paid By & Split Between */}
              <div className="split-entry-box">
                <div className="field" style={{ marginBottom: trip.members.length > 1 ? 8 : 0 }}>
                  <label htmlFor="entryPaidBy">
                    Paid By
                    <button
                      type="button"
                      className="inline-link-btn"
                      onClick={() => setActiveTab('split')}
                    >
                      + Manage members
                    </button>
                  </label>
                  <select id="entryPaidBy" value={paidById} onChange={e => setPaidById(e.target.value)}>
                    {trip.members.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {trip.members.length > 1 && (
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label>
                      <span>Split Equally Between</span>
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={() => setSplitIds(new Set(trip.members.map(m => m.id)))}
                      >
                        Select All
                      </button>
                    </label>
                    <div className="member-toggle-chips">
                      {trip.members.map(m => {
                        const isSel = splitIds.has(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            className={`mchip ${isSel ? 'selected' : ''}`}
                            onClick={() => handleToggleSplitMember(m.id)}
                          >
                            {isSel ? <Check size={11} /> : <Plus size={11} />}
                            {m.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="btn-group">
                <button type="submit" className="primary">
                  {editingEntryId ? <Check size={15} /> : <Plus size={15} />}
                  {editingEntryId
                    ? `Update ${entryType === 'fuel' ? 'Fuel' : 'Expense'}`
                    : `Add ${entryType === 'fuel' ? 'Fuel Fill-up' : 'Expense'}`}
                </button>
                {editingEntryId && (
                  <button type="button" className="reset" onClick={resetEntryForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            {/* Fuel Left in Tank Box (for exact mileage & leftover fuel split) */}
            <div className="planner-box" style={{ marginTop: 12 }}>
              <div className="planner-toggle" onClick={() => setTankOpen(v => !v)}>
                <span className="planner-title">
                  <Fuel size={14} className="planner-icon" />
                  Fuel Left in Tank (Mileage &amp; Split)
                </span>
                {tankOpen ? <ChevronUp size={15} className="muted" /> : <ChevronDown size={15} className="muted" />}
              </div>

              {tankOpen && (
                <div className="planner-body">
                  <div className="field-row-equal">
                    <div className="field">
                      <label htmlFor="qStartFuel">Start Fuel (L)</label>
                      <input
                        id="qStartFuel"
                        type="number"
                        min="0"
                        step="0.1"
                        value={startFuelIn}
                        onChange={e => setStartFuelIn(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="qEndFuel">
                        Fuel Left at End (L)
                      </label>
                      <input
                        id="qEndFuel"
                        type="number"
                        min="0"
                        step="0.1"
                        value={endFuelIn}
                        onChange={e => setEndFuelIn(e.target.value)}
                        placeholder="e.g. 10.5"
                      />
                    </div>
                  </div>

                  {/* Quick Tank % Presets */}
                  <div className="tank-pct-row">
                    <span className="muted" style={{ fontSize: 11 }}>
                      End % ({stats.tankCapacity}L):
                    </span>
                    {[0, 0.25, 0.5, 0.75, 1].map(frac => (
                      <button
                        key={frac}
                        type="button"
                        className="pct-chip"
                        onClick={() => setEndFuelIn((stats.tankCapacity * frac).toFixed(1))}
                      >
                        {frac === 0 ? 'Empty' : `${frac * 100}%`}
                      </button>
                    ))}
                  </div>

                  <button type="button" className="secondary btn-full" onClick={handleSaveFuelTank}>
                    <Check size={14} /> Update Tank Fuel
                  </button>

                  {stats.hasFuelLeftTracking && (
                    <div className="tank-mini-summary">
                      <div>
                        Burned: <strong>{fmtNum(stats.fuelConsumedLiters, 1)} L</strong>
                        {stats.mileage ? ` (${fmtNum(stats.mileage, 1)} km/L)` : ''}
                      </div>
                      {stats.endFuelLiters > 0 && stats.totalFuelFilledCost > 0 && (
                        <div>
                          Leftover: <strong>{fmtMoney(stats.leftoverFuelValue, currency, 0)}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {trip.members.length > 1 && stats.hasFuelLeftTracking && stats.endFuelLiters > 0 && stats.totalFuelFilledCost > 0 && (
                    <label className="checkbox-inline" style={{ marginTop: 8 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(trip.adjustLeftoverFuel)}
                        onChange={e => onUpdateTrip({ ...trip, adjustLeftoverFuel: e.target.checked })}
                      />
                      <span>
                        Deduct leftover fuel ({fmtMoney(stats.leftoverFuelValue, currency, 0)}) from split
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* Quick Odometer / Distance Box */}
            <div className="planner-box" style={{ marginTop: 10 }}>
              <div className="planner-toggle" onClick={() => setOdoOpen(v => !v)}>
                <span className="planner-title">
                  <Gauge size={14} className="planner-icon" />
                  Update Odometer / Distance
                </span>
                {odoOpen ? <ChevronUp size={15} className="muted" /> : <ChevronDown size={15} className="muted" />}
              </div>

              {odoOpen && (
                <div className="planner-body">
                  <div className="field-row-equal">
                    <div className="field">
                      <label htmlFor="qStartOdo">Start Odo (km)</label>
                      <input
                        id="qStartOdo"
                        type="number"
                        min="0"
                        step="0.1"
                        value={qStartOdo}
                        onChange={e => setQStartOdo(e.target.value)}
                        placeholder="e.g. 20100"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="qEndOdo">End Odo (km)</label>
                      <input
                        id="qEndOdo"
                        type="number"
                        min="0"
                        step="0.1"
                        value={qEndOdo}
                        onChange={e => setQEndOdo(e.target.value)}
                        placeholder="e.g. 20640"
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="qManualDist">Or Direct Distance (km)</label>
                    <input
                      id="qManualDist"
                      type="number"
                      min="0"
                      step="0.1"
                      value={qManualDist}
                      onChange={e => setQManualDist(e.target.value)}
                      placeholder="e.g. 540"
                    />
                  </div>
                  <button type="button" className="secondary btn-full" onClick={handleSaveQuickOdo}>
                    <Check size={14} /> Save Distance
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* RIGHT COLUMN */}
          <div className="dashboard">
            {/* Cost Breakdown */}
            <div className="section compact-section" style={{ marginTop: 0 }}>
              <div className="section-head" style={{ marginBottom: 8 }}>
                <div>
                  <h2>Cost Breakdown</h2>
                  <p>
                    {stats.leftoverAdjustment > 0
                      ? 'Net fuel consumed vs tolls, food, stay & other expenses'
                      : 'Fuel vs tolls, food, stay & other expenses'}
                  </p>
                </div>
                <span className="mini-tag">Fuel: {fuelPctShare}%</span>
              </div>

              {!breakdownEntries.length ? (
                <div className="muted" style={{ fontSize: 12 }}>
                  No expenses recorded yet.
                </div>
              ) : (
                <>
                  <div className="segmented-bar">
                    {breakdownEntries.map(([cat, amt]) => {
                      const pct = (amt / stats.totalCost) * 100;
                      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
                      return (
                        <div
                          key={cat}
                          className="seg-slice"
                          style={{ width: `${pct.toFixed(2)}%`, background: meta.color }}
                          title={`${cat}: ${fmtMoney(amt, currency, 0)} (${pct.toFixed(0)}%)`}
                        />
                      );
                    })}
                  </div>
                  <div className="breakdown-legend">
                    {breakdownEntries.map(([cat, amt]) => {
                      const pct = Math.round((amt / stats.totalCost) * 100);
                      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
                      return (
                        <div key={cat} className="legend-item">
                          <div className="legend-left">
                            <span className="legend-dot" style={{ background: meta.color }} />
                            <span>
                              <strong>{cat}</strong> <span className="legend-pct">{pct}%</span>
                            </span>
                          </div>
                          <strong>{fmtMoney(amt, currency, 0)}</strong>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Trip Entries */}
            <div className="section" style={{ marginTop: 0 }}>
              <div className="section-head">
                <div>
                  <h2>Trip Entries ({filteredEntries.length})</h2>
                  <p>All petrol fill-ups and expenses logged for this trip</p>
                </div>
                <div className="table-tools no-print">
                  <div className="view-toggle">
                    {[
                      { k: 'all', l: 'All' },
                      { k: 'fuel', l: 'Fuel' },
                      { k: 'expense', l: 'Other' }
                    ].map(tab => (
                      <button
                        key={tab.k}
                        type="button"
                        className={`toggle-btn ${entryFilter === tab.k ? 'active' : ''}`}
                        onClick={() => setEntryFilter(tab.k)}
                      >
                        {tab.l}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="reset btn-xs" onClick={handleExportCsv} title="Export trip entries as CSV">
                    <FileSpreadsheet size={13} /> CSV
                  </button>
                </div>
              </div>

              {!filteredEntries.length ? (
                <div className="empty-inline">
                  No entries yet. Use the form to add your first petrol fill-up or toll expense.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="table-wrap desktop-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Category &amp; Details</th>
                          <th>Fuel / Info</th>
                          <th>Amount</th>
                          <th className="no-print">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEntries.map(e => {
                          const cat = e.type === 'fuel' ? 'Fuel' : e.category || 'Other';
                          const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
                          const payer = memberNameById(trip, e.paidById);
                          const isPartialSplit =
                            trip.members.length > 1 &&
                            Array.isArray(e.splitAmongIds) &&
                            e.splitAmongIds.length > 0 &&
                            e.splitAmongIds.length < trip.members.length;
                          const titleText = e.title || (e.type === 'fuel' ? 'Fuel Fill-up' : cat);

                          return (
                            <tr key={e.id}>
                              <td>{fmtShortDate(e.date)}</td>
                              <td>
                                <span className="cat-badge" style={{ background: meta.bg, color: meta.color }}>
                                  <CategoryIcon category={cat} size={11} /> {cat}
                                </span>
                                <strong>{titleText}</strong>
                                {isPartialSplit && (
                                  <span
                                    className="split-tag"
                                    title={`Split between: ${e.splitAmongIds.map(id => memberNameById(trip, id)).join(', ')}`}
                                  >
                                    Split {e.splitAmongIds.length}/{trip.members.length}
                                  </span>
                                )}
                                {e.type === 'fuel' && <span className="muted"> • {payer}</span>}
                              </td>
                              <td className="muted">
                                {e.type === 'fuel'
                                  ? `${fmtNum(e.liters, 2)} L @ ${fmtMoney(e.pricePerLiter, currency, 2)}/L${
                                      e.odometer ? ` • ${fmtNum(e.odometer, 0)} km` : ''
                                    }`
                                  : `Paid by ${payer}`}
                              </td>
                              <td>
                                <strong>{fmtMoney(e.amount, currency, 0)}</strong>
                              </td>
                              <td className="no-print">
                                <div className="row-actions">
                                  <button
                                    type="button"
                                    className="row-icon-btn"
                                    title="Edit"
                                    onClick={() => handleLoadEntryForEdit(e)}
                                  >
                                    <Pencil size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    className="row-icon-btn del"
                                    title="Delete"
                                    onClick={() => handleDeleteEntry(e.id)}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="mobile-entries">
                    {filteredEntries.map(e => {
                      const cat = e.type === 'fuel' ? 'Fuel' : e.category || 'Other';
                      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
                      const payer = memberNameById(trip, e.paidById);
                      const isPartialSplit =
                        trip.members.length > 1 &&
                        Array.isArray(e.splitAmongIds) &&
                        e.splitAmongIds.length > 0 &&
                        e.splitAmongIds.length < trip.members.length;
                      const titleText = e.title || (e.type === 'fuel' ? 'Fuel Fill-up' : cat);
                      const subBits = [
                        fmtShortDate(e.date),
                        `By ${payer}`,
                        e.type === 'fuel' ? `${fmtNum(e.liters, 2)} L @ ${fmtMoney(e.pricePerLiter, currency, 2)}` : null,
                        e.odometer ? `Odo ${fmtNum(e.odometer, 0)} km` : null
                      ]
                        .filter(Boolean)
                        .join(' • ');

                      return (
                        <div key={e.id} className="entry-card">
                          <div className="entry-card-top">
                            <div>
                              <span
                                className="cat-badge"
                                style={{ background: meta.bg, color: meta.color, marginBottom: 4 }}
                              >
                                <CategoryIcon category={cat} size={11} /> {cat}
                              </span>
                              {isPartialSplit && (
                                <span className="split-tag">
                                  Split {e.splitAmongIds.length}/{trip.members.length}
                                </span>
                              )}
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{titleText}</div>
                            </div>
                            <div className="entry-card-amt">{fmtMoney(e.amount, currency, 0)}</div>
                          </div>
                          <div className="entry-card-meta">
                            <span>{subBits}</span>
                            <div className="row-actions no-print">
                              <button
                                type="button"
                                className="row-icon-btn"
                                title="Edit"
                                onClick={() => handleLoadEntryForEdit(e)}
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                className="row-icon-btn del"
                                title="Delete"
                                onClick={() => handleDeleteEntry(e.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: ANALYTICS ================= */}
      {activeTab === 'analytics' && <AnalyticsTab trip={trip} stats={stats} currency={currency} />}

      {/* ================= TAB 3: STOPS & PREP ================= */}
      {activeTab === 'journey' && (
        <JourneyTab trip={trip} onUpdateTrip={onUpdateTrip} onToast={onToast} />
      )}

      {/* ================= TAB 4: MEMBERS & SPLIT ================= */}
      {activeTab === 'split' && (
        <MembersSplitTab
          trip={trip}
          stats={stats}
          currency={currency}
          onUpdateTrip={onUpdateTrip}
          onCopySummary={() => handleCopySummary('Trip & split summary copied!')}
          onToast={onToast}
        />
      )}
    </section>
  );
}
