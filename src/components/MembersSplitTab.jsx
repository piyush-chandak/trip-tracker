import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Fuel,
  Pencil,
  Trash2,
  UserPlus,
  X
} from 'lucide-react';
import { fmtMoney, fmtNum, initials, uid } from '../utils/tripMath';

export default function MembersSplitTab({ trip, stats, currency, onUpdateTrip, onCopySummary, onToast }) {
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameVal, setRenameVal] = useState('');

  const handleAddMember = e => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    if (trip.members.some(m => m.name.toLowerCase() === clean.toLowerCase())) {
      onToast(`"${clean}" is already in this trip`);
      return;
    }
    const nextMembers = [...trip.members, { id: uid('mem'), name: clean }];
    onUpdateTrip({
      ...trip,
      members: nextMembers,
      travelers: nextMembers.length
    });
    setNewName('');
    onToast(`Added ${clean} to trip`);
  };

  const handleSaveRename = e => {
    e.preventDefault();
    const clean = renameVal.trim();
    if (!clean) return;
    if (trip.members.some(m => m.id !== renamingId && m.name.toLowerCase() === clean.toLowerCase())) {
      onToast(`"${clean}" already exists`);
      return;
    }
    const nextMembers = trip.members.map(m => (m.id === renamingId ? { ...m, name: clean } : m));
    onUpdateTrip({ ...trip, members: nextMembers });
    setRenamingId(null);
    onToast(`Renamed to ${clean}`);
  };

  const handleDeleteMember = mem => {
    if (trip.members.length <= 1) return;
    const paidCount = trip.entries.filter(en => en.paidById === mem.id).length;
    const fallback = trip.members.find(m => m.id !== mem.id);
    const msg =
      paidCount > 0
        ? `Remove "${mem.name}"? Their ${paidCount} paid ${paidCount === 1 ? 'entry' : 'entries'} will be reassigned to "${fallback.name}".`
        : `Remove "${mem.name}" from this trip?`;
    if (!window.confirm(msg)) return;

    const nextMembers = trip.members.filter(m => m.id !== mem.id);
    const nextEntries = trip.entries.map(en => {
      const updated = { ...en };
      if (updated.paidById === mem.id) updated.paidById = fallback.id;
      if (Array.isArray(updated.splitAmongIds)) {
        const rem = updated.splitAmongIds.filter(id => id !== mem.id);
        updated.splitAmongIds = rem.length && rem.length < nextMembers.length ? rem : null;
      }
      return updated;
    });

    onUpdateTrip({
      ...trip,
      members: nextMembers,
      travelers: nextMembers.length,
      fuelKeeperId: trip.fuelKeeperId === mem.id ? fallback.id : trip.fuelKeeperId,
      entries: nextEntries
    });
    if (renamingId === mem.id) setRenamingId(null);
    onToast(`Removed ${mem.name}`);
  };

  return (
    <div className="two-col-equal">
      {/* Left: Members CRUD & Balances */}
      <div className="section" style={{ marginTop: 0 }}>
        <div className="section-head">
          <div>
            <h2>Trip Members ({stats.members.length})</h2>
            <p>
              {stats.totalCost > 0
                ? `Net Total ${fmtMoney(stats.totalCost, currency, 0)} • Avg ${fmtMoney(stats.costPerPerson, currency, 0)} per member`
                : 'Add trip members here — they appear directly in Fuel & Expense forms'}
            </p>
          </div>
          <button type="button" className="secondary btn-xs" onClick={onCopySummary}>
            <Copy size={12} /> Copy Split
          </button>
        </div>

        <form className="inline-mini-row" style={{ marginBottom: 12 }} onSubmit={handleAddMember}>
          <input
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="Add member name (e.g. Rahul, Priya)..."
            required
          />
          <button type="submit" className="primary btn-auto">
            <UserPlus size={14} /> Add
          </button>
        </form>

        <div className="split-list">
          {stats.balances.map(b => {
            const isRenaming = renamingId === b.id;
            const canDelete = stats.members.length > 1;
            const balCls = Math.abs(b.balance) < 1 ? 'muted' : b.balance > 0 ? 'positive' : 'negative';
            const balLabel =
              Math.abs(b.balance) < 1
                ? 'Settled'
                : b.balance > 0
                  ? `+${fmtMoney(b.balance, currency, 0)}`
                  : `-${fmtMoney(Math.abs(b.balance), currency, 0)}`;

            return (
              <div key={b.id} className="member-row">
                <div className="member-left">
                  <span className="member-avatar">{initials(b.name)}</span>
                  {isRenaming ? (
                    <form className="member-rename-form" onSubmit={handleSaveRename}>
                      <input
                        type="text"
                        autoFocus
                        value={renameVal}
                        onChange={e => setRenameVal(e.target.value)}
                        required
                      />
                      <button type="submit" className="row-icon-btn" title="Save name">
                        <Check size={12} />
                      </button>
                      <button
                        type="button"
                        className="row-icon-btn"
                        title="Cancel"
                        onClick={() => setRenamingId(null)}
                      >
                        <X size={12} />
                      </button>
                    </form>
                  ) : (
                    <div className="member-info">
                      <div className="member-name">{b.name}</div>
                      <div className="member-sub">
                        Paid {fmtMoney(b.paid, currency, 0)} • Share {fmtMoney(b.share, currency, 0)}
                        {b.leftoverCharge > 0 && ` (incl. ${fmtMoney(b.leftoverCharge, currency, 0)} tank fuel)`}
                      </div>
                    </div>
                  )}
                </div>

                {!isRenaming && (
                  <div className="member-right">
                    <div className="member-bal">
                      <strong className={balCls}>{balLabel}</strong>
                      <span className="muted">
                        {b.balance > 0.5 ? 'gets back' : b.balance < -0.5 ? 'owes' : 'even'}
                      </span>
                    </div>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="row-icon-btn"
                        title="Rename member"
                        onClick={() => {
                          setRenamingId(b.id);
                          setRenameVal(b.name);
                        }}
                      >
                        <Pencil size={12} />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          className="row-icon-btn del"
                          title="Remove member"
                          onClick={() => handleDeleteMember(b)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Leftover Fuel Distribution + Who Pays Whom */}
      <div className="dashboard">
        {/* Leftover Fuel Distribution Card */}
        {stats.members.length > 1 && (
          <div className="section compact-section" style={{ marginTop: 0 }}>
            <div className="section-head" style={{ marginBottom: 8 }}>
              <div>
                <h2>
                  <Fuel size={15} style={{ marginRight: 6, verticalAlign: '-2px', color: 'var(--primary)' }} />
                  Leftover Fuel Adjustment
                </h2>
                <p>
                  {stats.hasFuelLeftTracking && stats.endFuelLiters > 0
                    ? `${fmtNum(stats.endFuelLiters, 1)} L left in tank (~${fmtMoney(stats.leftoverFuelValue, currency, 0)})`
                    : 'Set "Fuel Left at End" in Fuel & Expenses to deduct unused fuel from the group split'}
                </p>
              </div>
            </div>

            {stats.hasFuelLeftTracking && stats.endFuelLiters > 0 && stats.totalFuelFilledCost > 0 && (
              <div className="leftover-split-controls">
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={Boolean(trip.adjustLeftoverFuel)}
                    onChange={e => onUpdateTrip({ ...trip, adjustLeftoverFuel: e.target.checked })}
                  />
                  <span>
                    Credit leftover fuel (<strong>{fmtMoney(stats.leftoverAdjustment || stats.leftoverFuelValue, currency, 0)}</strong>) back to the group
                  </span>
                </label>

                {trip.adjustLeftoverFuel && (
                  <div className="field" style={{ marginTop: 8, marginBottom: 0 }}>
                    <label htmlFor="fuelKeeperSelect">Who keeps the leftover fuel in their car?</label>
                    <select
                      id="fuelKeeperSelect"
                      value={trip.fuelKeeperId || stats.members[0]?.id}
                      onChange={e => onUpdateTrip({ ...trip, fuelKeeperId: e.target.value })}
                    >
                      {stats.members.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} (car keeper)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Who Pays Whom */}
        <div className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <div>
              <h2>Who Pays Whom</h2>
              <p>Minimum transfers to settle everyone evenly</p>
            </div>
          </div>

          <div className="settlement-list">
            {stats.members.length <= 1 ? (
              <div className="empty-inline">
                Add 1 or more trip members on the left to split fuel &amp; expenses Splitwise-style!
              </div>
            ) : stats.totalPaidCost <= 0 ? (
              <div className="empty-inline">
                No expenses logged yet. Add fuel or trip costs to see who pays whom.
              </div>
            ) : !stats.settlements.length ? (
              <div className="empty-inline">
                <CheckCircle2 size={15} className="positive" style={{ verticalAlign: '-2px', marginRight: 5 }} />
                All members are completely settled!
              </div>
            ) : (
              stats.settlements.map((s, idx) => (
                <div key={`${s.from}-${s.to}-${idx}`} className="settle-card">
                  <div className="settle-arrow">
                    <span>{s.from}</span>
                    <ArrowRight size={14} className="settle-arrow-icon" />
                    <span>{s.to}</span>
                  </div>
                  <div className="settle-amt">{fmtMoney(s.amount, currency, 0)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
