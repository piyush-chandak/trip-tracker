import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { todayStr, uid } from '../utils/tripMath';

export default function TripModal({ open, editingTrip, currency, onClose, onSave }) {
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [tripType, setTripType] = useState('Road Trip');
  const [fuelType, setFuelType] = useState('Petrol');
  const [vehicle, setVehicle] = useState('');
  const [tankCapacity, setTankCapacity] = useState('45');
  const [startFuel, setStartFuel] = useState('');
  const [endFuel, setEndFuel] = useState('');
  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState('');
  const [startOdo, setStartOdo] = useState('');
  const [endOdo, setEndOdo] = useState('');
  const [manualDistance, setManualDistance] = useState('');
  const [budget, setBudget] = useState('');
  const [status, setStatus] = useState('active');
  const [membersInput, setMembersInput] = useState('Me');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTrip) {
      setName(editingTrip.name || '');
      setFrom(editingTrip.from || '');
      setTo(editingTrip.to || '');
      setTripType(editingTrip.tripType || 'Road Trip');
      setFuelType(editingTrip.fuelType || 'Petrol');
      setVehicle(editingTrip.vehicle || '');
      setTankCapacity(editingTrip.tankCapacity ? String(editingTrip.tankCapacity) : '45');
      setStartFuel(editingTrip.startFuel !== null && editingTrip.startFuel !== undefined ? String(editingTrip.startFuel) : '');
      setEndFuel(editingTrip.endFuel !== null && editingTrip.endFuel !== undefined ? String(editingTrip.endFuel) : '');
      setStartDate(editingTrip.startDate || todayStr());
      setEndDate(editingTrip.endDate || '');
      setStartOdo(editingTrip.startOdo ?? '');
      setEndOdo(editingTrip.endOdo ?? '');
      setManualDistance(editingTrip.manualDistance ?? '');
      setBudget(editingTrip.budget ?? '');
      setStatus(editingTrip.status || 'active');
      setNotes(editingTrip.notes || '');
    } else {
      setName('');
      setFrom('');
      setTo('');
      setTripType('Road Trip');
      setFuelType('Petrol');
      setVehicle('');
      setTankCapacity('45');
      setStartFuel('');
      setEndFuel('');
      setStartDate(todayStr());
      setEndDate('');
      setStartOdo('');
      setEndOdo('');
      setManualDistance('');
      setBudget('');
      setStatus('active');
      setMembersInput('Me');
      setNotes('');
    }
  }, [open, editingTrip]);

  useEffect(() => {
    if (!open) return;
    const onEsc = e => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = e => {
    e.preventDefault();
    if (!name.trim()) return;

    let members;
    if (editingTrip) {
      members = editingTrip.members;
    } else {
      const rawNames = (membersInput || 'Me')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const unique = [];
      rawNames.forEach(n => {
        if (!unique.some(x => x.toLowerCase() === n.toLowerCase())) unique.push(n);
      });
      members = (unique.length ? unique : ['Me']).map(n => ({ id: uid('mem'), name: n }));
    }

    onSave({
      id: editingTrip ? editingTrip.id : uid('trip'),
      name: name.trim(),
      from: from.trim(),
      to: to.trim(),
      tripType,
      fuelType,
      vehicle: vehicle.trim(),
      tankCapacity: parseFloat(tankCapacity) || 45,
      startFuel: startFuel !== '' ? parseFloat(startFuel) : null,
      endFuel: endFuel !== '' ? parseFloat(endFuel) : null,
      adjustLeftoverFuel: editingTrip ? Boolean(editingTrip.adjustLeftoverFuel) : false,
      fuelKeeperId: editingTrip ? editingTrip.fuelKeeperId : members[0].id,
      startDate: startDate || todayStr(),
      endDate: endDate || '',
      startOdo: startOdo !== '' ? parseFloat(startOdo) : null,
      endOdo: endOdo !== '' ? parseFloat(endOdo) : null,
      manualDistance: manualDistance !== '' ? parseFloat(manualDistance) : null,
      budget: budget !== '' ? parseFloat(budget) : null,
      status,
      notes: notes.trim(),
      members,
      travelers: members.length,
      entries: editingTrip ? editingTrip.entries : [],
      stops: editingTrip ? editingTrip.stops || [] : [],
      checklist: editingTrip ? editingTrip.checklist || [] : []
    });
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tripModalTitle"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <h2 id="tripModalTitle">{editingTrip ? 'Edit Trip' : 'Create New Trip'}</h2>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="mTripName">Trip Name</label>
            <input
              id="mTripName"
              type="text"
              required
              autoFocus
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Goa Road Trip, Lonavala Drive"
            />
          </div>

          <div className="field-row-equal">
            <div className="field">
              <label htmlFor="mTripFrom">From</label>
              <input
                id="mTripFrom"
                type="text"
                value={from}
                onChange={e => setFrom(e.target.value)}
                placeholder="e.g. Pune"
              />
            </div>
            <div className="field">
              <label htmlFor="mTripTo">To (Destination)</label>
              <input
                id="mTripTo"
                type="text"
                value={to}
                onChange={e => setTo(e.target.value)}
                placeholder="e.g. North Goa"
              />
            </div>
          </div>

          <div className="field-row-equal">
            <div className="field">
              <label htmlFor="mTripType">Trip Type</label>
              <select id="mTripType" value={tripType} onChange={e => setTripType(e.target.value)}>
                <option value="Road Trip">Road Trip</option>
                <option value="Weekend Drive">Weekend Drive</option>
                <option value="Family Trip">Family Trip</option>
                <option value="Work / Office">Work / Office</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="mFuelType">Vehicle Fuel</label>
              <select id="mFuelType" value={fuelType} onChange={e => setFuelType(e.target.value)}>
                <option value="Petrol">Petrol</option>
                <option value="Diesel">Diesel</option>
                <option value="CNG">CNG</option>
                <option value="EV">Electric (EV)</option>
              </select>
            </div>
          </div>

          <div className="field-row-equal">
            <div className="field">
              <label htmlFor="mTripStart">Start Date</label>
              <input id="mTripStart" type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="mTripEnd">
                End Date <span>Optional</span>
              </label>
              <input id="mTripEnd" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
          </div>

          <div className="field-row-equal">
            <div className="field">
              <label htmlFor="mStartOdo">
                Start Odometer <span>km</span>
              </label>
              <input
                id="mStartOdo"
                type="number"
                min="0"
                step="0.1"
                value={startOdo}
                onChange={e => setStartOdo(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="field">
              <label htmlFor="mEndOdo">
                End Odometer <span>km</span>
              </label>
              <input
                id="mEndOdo"
                type="number"
                min="0"
                step="0.1"
                value={endOdo}
                onChange={e => setEndOdo(e.target.value)}
                placeholder="Fill after trip"
              />
            </div>
          </div>

          <div className="field-row-equal">
            <div className="field">
              <label htmlFor="mManualDist">
                Or Direct Distance <span>km</span>
              </label>
              <input
                id="mManualDist"
                type="number"
                min="0"
                step="0.1"
                value={manualDistance}
                onChange={e => setManualDistance(e.target.value)}
                placeholder="e.g. 920"
              />
            </div>
            <div className="field">
              <label htmlFor="mBudget">
                Budget <span>Optional</span>
              </label>
              <div className="input-wrap">
                <span className="currency-prefix">{currency}</span>
                <input
                  id="mBudget"
                  type="number"
                  min="0"
                  step="any"
                  value={budget}
                  onChange={e => setBudget(e.target.value)}
                  placeholder="e.g. 15000"
                />
              </div>
            </div>
          </div>

          {/* Fuel Tank & Leftover Fuel Setup */}
          <div className="modal-fuel-box">
            <div className="modal-fuel-title">Fuel Tank Tracking (Optional — for exact mileage &amp; leftover split)</div>
            <div className="field-row-3">
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="mTankCap">Tank (L)</label>
                <input
                  id="mTankCap"
                  type="number"
                  min="1"
                  step="0.5"
                  value={tankCapacity}
                  onChange={e => setTankCapacity(e.target.value)}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="mStartFuel">Start Fuel (L)</label>
                <input
                  id="mStartFuel"
                  type="number"
                  min="0"
                  step="0.1"
                  value={startFuel}
                  onChange={e => setStartFuel(e.target.value)}
                  placeholder="e.g. 10"
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="mEndFuel">Left at End (L)</label>
                <input
                  id="mEndFuel"
                  type="number"
                  min="0"
                  step="0.1"
                  value={endFuel}
                  onChange={e => setEndFuel(e.target.value)}
                  placeholder="e.g. 8.5"
                />
              </div>
            </div>
          </div>

          {!editingTrip && (
            <div className="field">
              <label htmlFor="mMembersInput">
                Trip Members <span>Comma separated</span>
              </label>
              <input
                id="mMembersInput"
                type="text"
                value={membersInput}
                onChange={e => setMembersInput(e.target.value)}
                placeholder="e.g. Me, Rahul, Amit, Neha"
              />
            </div>
          )}

          <div className="field-row-equal">
            <div className="field">
              <label htmlFor="mVehicle">
                Car / Vehicle <span>Optional</span>
              </label>
              <input
                id="mVehicle"
                type="text"
                value={vehicle}
                onChange={e => setVehicle(e.target.value)}
                placeholder="e.g. Hyundai Creta SX"
              />
            </div>
            <div className="field">
              <label htmlFor="mStatus">Status</label>
              <select id="mStatus" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="active">Active / Ongoing</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="mNotes">
              Notes <span>Optional</span>
            </label>
            <input
              id="mNotes"
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Route highlights, companions..."
            />
          </div>

          <div className="modal-foot">
            <button type="button" className="reset" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary btn-auto">
              <Check size={15} /> Save Trip
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
