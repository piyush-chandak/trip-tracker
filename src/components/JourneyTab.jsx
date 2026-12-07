import React, { useState } from 'react';
import { Check, Clock, ListChecks, Plus, Trash2, X } from 'lucide-react';
import { ROAD_TRIP_ESSENTIALS, fmtNum, uid } from '../utils/tripMath';

export default function JourneyTab({ trip, onUpdateTrip, onToast }) {
  const [stopPlace, setStopPlace] = useState('');
  const [stopKm, setStopKm] = useState('');
  const [stopTime, setStopTime] = useState('');
  const [stopNote, setStopNote] = useState('');
  const [checkText, setCheckText] = useState('');

  const stops = trip.stops || [];
  const visitedCount = stops.filter(s => s.visited).length;

  const checks = trip.checklist || [];
  const doneCount = checks.filter(c => c.done).length;
  const checkPct = checks.length ? Math.round((doneCount / checks.length) * 100) : 0;

  const handleAddStop = e => {
    e.preventDefault();
    if (!stopPlace.trim()) return;
    const nextStops = [
      ...stops,
      {
        id: uid('s'),
        place: stopPlace.trim(),
        km: stopKm !== '' ? parseFloat(stopKm) : null,
        time: stopTime || '',
        note: stopNote.trim(),
        visited: false
      }
    ];
    onUpdateTrip({ ...trip, stops: nextStops });
    setStopPlace('');
    setStopKm('');
    setStopTime('');
    setStopNote('');
    onToast('Route stop added');
  };

  const handleToggleStop = stopId => {
    const nextStops = stops.map(s => (s.id === stopId ? { ...s, visited: !s.visited } : s));
    onUpdateTrip({ ...trip, stops: nextStops });
  };

  const handleDeleteStop = stopId => {
    onUpdateTrip({ ...trip, stops: stops.filter(s => s.id !== stopId) });
  };

  const handleAddCheck = e => {
    e.preventDefault();
    if (!checkText.trim()) return;
    const nextChecks = [...checks, { id: uid('c'), text: checkText.trim(), done: false }];
    onUpdateTrip({ ...trip, checklist: nextChecks });
    setCheckText('');
  };

  const handleToggleCheck = checkId => {
    const nextChecks = checks.map(c => (c.id === checkId ? { ...c, done: !c.done } : c));
    onUpdateTrip({ ...trip, checklist: nextChecks });
  };

  const handleDeleteCheck = checkId => {
    onUpdateTrip({ ...trip, checklist: checks.filter(c => c.id !== checkId) });
  };

  const handleLoadEssentials = () => {
    const existing = new Set(checks.map(c => c.text.toLowerCase()));
    const toAdd = ROAD_TRIP_ESSENTIALS.filter(text => !existing.has(text.toLowerCase())).map(text => ({
      id: uid('c'),
      text,
      done: false
    }));
    if (!toAdd.length) {
      onToast('All essentials already in checklist');
      return;
    }
    onUpdateTrip({ ...trip, checklist: [...checks, ...toAdd] });
    onToast(`Added ${toAdd.length} road-trip essentials!`);
  };

  return (
    <div className="two-col-equal">
      {/* Route Stops & Halts */}
      <div className="section" style={{ marginTop: 0 }}>
        <div className="section-head">
          <div>
            <h2>Route Stops &amp; Halts</h2>
            <p>Plan waypoints, dhabas, viewpoints, or fuel halts along your drive</p>
          </div>
          <span className="mini-tag">
            {visitedCount}/{stops.length} visited
          </span>
        </div>

        <form className="inline-mini-form" onSubmit={handleAddStop}>
          <input
            type="text"
            value={stopPlace}
            onChange={e => setStopPlace(e.target.value)}
            placeholder="Place / Halt (e.g. Amboli Ghat)"
            required
          />
          <div className="stop-meta-row">
            <input
              type="number"
              min="0"
              step="1"
              value={stopKm}
              onChange={e => setStopKm(e.target.value)}
              placeholder="km mark (opt)"
            />
            <input
              type="time"
              aria-label="Stop time"
              value={stopTime}
              onChange={e => setStopTime(e.target.value)}
            />
          </div>
          <div className="inline-mini-row">
            <input
              type="text"
              value={stopNote}
              onChange={e => setStopNote(e.target.value)}
              placeholder="Note (e.g. Lunch halt, scenic stop)"
            />
            <button type="submit" className="primary btn-auto">
              <Plus size={14} /> Add Stop
            </button>
          </div>
        </form>

        <div className="stops-timeline">
          {!stops.length ? (
            <div className="empty-inline">
              Add planned dhabas, fuel pumps, viewpoints, or toll plazas along your route.
            </div>
          ) : (
            stops.map(s => (
              <div key={s.id} className={`stop-item ${s.visited ? 'visited' : ''}`}>
                <button
                  type="button"
                  className="stop-dot-btn"
                  title="Mark visited"
                  onClick={() => handleToggleStop(s.id)}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <div className="stop-content">
                  <div className="stop-title">
                    <span className="stop-title-text">{s.place}</span>
                    {s.km ? <span className="tag-pill">{fmtNum(s.km, 0)} km</span> : null}
                    {s.time && (
                      <span className="muted" style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Clock size={11} /> {s.time}
                      </span>
                    )}
                  </div>
                  {s.note && <div className="stop-meta">{s.note}</div>}
                </div>
                <button
                  type="button"
                  className="row-icon-btn del"
                  title="Remove stop"
                  onClick={() => handleDeleteStop(s.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Pre-Trip Checklist */}
      <div className="section" style={{ marginTop: 0 }}>
        <div className="section-head">
          <div>
            <h2>Pre-Trip &amp; Car Checklist</h2>
            <p>
              {checks.length
                ? `${doneCount} of ${checks.length} items ready (${checkPct}%)`
                : 'Click "Load Essentials" for a 10-point car & road-trip prep list'}
            </p>
          </div>
          <button type="button" className="secondary btn-xs" onClick={handleLoadEssentials}>
            <ListChecks size={13} /> Load Essentials
          </button>
        </div>

        <div className="progress-bar-wrap" style={{ marginBottom: 12 }}>
          <div className="progress-bar-fill" style={{ width: `${checkPct}%` }} />
        </div>

        <form className="inline-mini-row" style={{ marginBottom: 12 }} onSubmit={handleAddCheck}>
          <input
            type="text"
            value={checkText}
            onChange={e => setCheckText(e.target.value)}
            placeholder="Add check item (e.g. Check tyre PSI, FASTag)..."
            required
          />
          <button type="submit" className="primary btn-auto">
            <Plus size={14} /> Add
          </button>
        </form>

        <div className="checklist-list">
          {!checks.length ? (
            <div className="empty-inline">
              No checklist items yet. Tap <strong>Load Essentials</strong> above to populate standard car checks.
            </div>
          ) : (
            checks.map(c => (
              <div key={c.id} className={`check-row ${c.done ? 'done' : ''}`}>
                <input
                  type="checkbox"
                  id={`chk_${c.id}`}
                  checked={c.done}
                  onChange={() => handleToggleCheck(c.id)}
                />
                <label className="check-label" htmlFor={`chk_${c.id}`}>
                  {c.text}
                </label>
                <button
                  type="button"
                  className="row-icon-btn del"
                  title="Remove"
                  onClick={() => handleDeleteCheck(c.id)}
                >
                  <X size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
