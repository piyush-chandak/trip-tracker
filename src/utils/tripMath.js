export const CATEGORY_META = {
  Fuel:    { color: '#0f766e', bg: 'rgba(15, 118, 110, 0.13)', label: 'Fuel' },
  Toll:    { color: '#3b6ea5', bg: 'rgba(59, 110, 165, 0.13)', label: 'Toll' },
  Food:    { color: '#d97706', bg: 'rgba(217, 119, 6, 0.14)',  label: 'Food' },
  Stay:    { color: '#c2410c', bg: 'rgba(194, 65, 12, 0.13)',  label: 'Stay' },
  Parking: { color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.13)', label: 'Parking' },
  Repair:  { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)',  label: 'Repair' },
  Other:   { color: '#64748b', bg: 'rgba(100, 116, 139, 0.13)', label: 'Other' }
};

export const CO2_FACTOR = {
  Petrol: 2.31,
  Diesel: 2.68,
  CNG: 2.75,
  EV: 0
};

export const ROAD_TRIP_ESSENTIALS = [
  'Check tyre pressure (all 4 + spare wheel)',
  'Recharge FASTag & keep backup cash',
  'Verify RC, Driving License, Insurance & PUC',
  'Check engine oil, coolant & brake fluid',
  'Top up windshield washer fluid & check wipers',
  'Fill full tank before departure',
  'Download offline Google Maps for route',
  'Pack car phone mount, charger & power bank',
  'Keep puncture kit / inflator, torch & first-aid',
  'Drinking water, snacks & sunglasses'
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fmtMoney(val, currency = '₹', decimals = 0) {
  if (val === null || val === undefined || isNaN(val)) return '--';
  const locale = currency === '₹' ? 'en-IN' : 'en-US';
  return `${currency}${Number(val).toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

export function fmtNum(val, decimals = 1) {
  if (val === null || val === undefined || isNaN(val)) return '--';
  return Number(val).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

export function fmtDate(iso) {
  if (!iso) return '--';
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtShortDate(iso) {
  if (!iso) return '--';
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function initials(name) {
  const parts = (name || '?').trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

export function normalizeTrip(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const trip = { ...raw };
  trip.entries = Array.isArray(trip.entries) ? trip.entries.map(e => ({ ...e })) : [];
  trip.stops = Array.isArray(trip.stops) ? trip.stops.map(s => ({ ...s })) : [];
  trip.checklist = Array.isArray(trip.checklist) ? trip.checklist.map(c => ({ ...c })) : [];

  if (!Array.isArray(trip.members) || !trip.members.length) {
    const names = [];
    const addUnique = n => {
      const clean = (n || '').trim();
      if (clean && !names.some(x => x.toLowerCase() === clean.toLowerCase())) names.push(clean);
    };
    addUnique('Me');
    trip.entries.forEach(e => {
      if (e.paidBy) addUnique(e.paidBy === 'Self' ? 'Me' : e.paidBy);
    });
    const targetCount = Math.max(1, Number(trip.travelers) || names.length);
    let idx = names.length + 1;
    while (names.length < targetCount) names.push(`Member ${idx++}`);
    trip.members = names.map(name => ({ id: uid('mem'), name }));
  } else {
    trip.members = trip.members.map(m => ({ ...m }));
  }

  const firstId = trip.members[0].id;
  const validIds = new Set(trip.members.map(m => m.id));

  trip.entries.forEach(e => {
    if (!e.paidById || !validIds.has(e.paidById)) {
      const legacy = (e.paidBy || '').trim();
      const match = legacy
        ? trip.members.find(m => m.name.toLowerCase() === (legacy === 'Self' ? 'me' : legacy.toLowerCase()))
        : null;
      e.paidById = match ? match.id : firstId;
    }
    if (Array.isArray(e.splitAmongIds)) {
      const filtered = e.splitAmongIds.filter(id => validIds.has(id));
      e.splitAmongIds = filtered.length && filtered.length < trip.members.length ? filtered : null;
    } else {
      e.splitAmongIds = null;
    }
  });

  trip.travelers = trip.members.length;
  trip.tankCapacity = Number(trip.tankCapacity) > 0 ? Number(trip.tankCapacity) : 45;
  trip.startFuel = trip.startFuel !== undefined && trip.startFuel !== null && trip.startFuel !== ''
    ? Number(trip.startFuel)
    : null;
  trip.endFuel = trip.endFuel !== undefined && trip.endFuel !== null && trip.endFuel !== ''
    ? Number(trip.endFuel)
    : null;
  trip.adjustLeftoverFuel = Boolean(trip.adjustLeftoverFuel);
  trip.fuelKeeperId = trip.fuelKeeperId && validIds.has(trip.fuelKeeperId)
    ? trip.fuelKeeperId
    : firstId;

  return trip;
}

export function memberNameById(trip, memberId) {
  const m = (trip?.members || []).find(x => x.id === memberId);
  return m ? m.name : (trip?.members?.[0]?.name || 'Me');
}

export function getLastFuelPrice(trips, activeTrip) {
  const checkEntries = es => {
    for (let i = es.length - 1; i >= 0; i--) {
      if (es[i].type === 'fuel' && Number(es[i].pricePerLiter) > 0) {
        return Number(Number(es[i].pricePerLiter).toFixed(2));
      }
    }
    return null;
  };
  if (activeTrip?.entries) {
    const p = checkEntries(activeTrip.entries);
    if (p) return p;
  }
  for (let i = (trips || []).length - 1; i >= 0; i--) {
    const p = checkEntries(trips[i].entries || []);
    if (p) return p;
  }
  return 104.5;
}

export function computeTripStats(rawTrip) {
  const trip = normalizeTrip(rawTrip);
  const members = trip.members;
  const memberIds = members.map(m => m.id);
  const validSet = new Set(memberIds);

  const entries = trip.entries;
  const fuelEntries = entries.filter(e => e.type === 'fuel');
  const otherEntries = entries.filter(e => e.type !== 'fuel');

  const totalFuelFilledCost = fuelEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalFuelFilledLiters = fuelEntries.reduce((s, e) => s + (Number(e.liters) || 0), 0);
  const totalOtherCost = otherEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalPaidCost = totalFuelFilledCost + totalOtherCost;

  // Distance
  let distance = 0;
  let distSource = '';
  const sOdo = Number(trip.startOdo) || 0;
  const eOdo = Number(trip.endOdo) || 0;

  if (eOdo > sOdo && sOdo > 0) {
    distance = eOdo - sOdo;
    distSource = `${fmtNum(sOdo, 0)} → ${fmtNum(eOdo, 0)} km`;
  } else if (Number(trip.manualDistance) > 0) {
    distance = Number(trip.manualDistance);
    distSource = 'Manual distance';
  } else {
    const odos = [
      ...(sOdo > 0 ? [sOdo] : []),
      ...fuelEntries.map(f => Number(f.odometer)).filter(n => n > 0)
    ];
    if (odos.length >= 2) {
      const minO = Math.min(...odos);
      const maxO = Math.max(...odos);
      if (maxO > minO) {
        distance = maxO - minO;
        distSource = `${fmtNum(minO, 0)} → ${fmtNum(maxO, 0)} km`;
      }
    }
  }

  // Fuel Price Stats
  const prices = fuelEntries.map(f => Number(f.pricePerLiter)).filter(p => p > 0);
  const avgFuelPrice = totalFuelFilledLiters > 0
    ? totalFuelFilledCost / totalFuelFilledLiters
    : (prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null);
  const minFuelPrice = prices.length ? Math.min(...prices) : null;
  const maxFuelPrice = prices.length ? Math.max(...prices) : null;

  // Fuel Leftover & True Consumed Fuel Calculation
  const tankCapacity = trip.tankCapacity || 45;
  const startFuelLiters = trip.startFuel !== null ? Math.max(0, trip.startFuel) : 0;
  const endFuelLiters = trip.endFuel !== null ? Math.max(0, trip.endFuel) : null;
  const hasFuelLeftTracking = endFuelLiters !== null;

  const totalAvailableLiters = startFuelLiters + totalFuelFilledLiters;
  const fuelConsumedLiters = hasFuelLeftTracking
    ? Math.max(0, totalAvailableLiters - endFuelLiters)
    : totalFuelFilledLiters;

  const leftoverFuelValue = (hasFuelLeftTracking && endFuelLiters > 0 && avgFuelPrice)
    ? endFuelLiters * avgFuelPrice
    : 0;

  const leftoverAdjustment = (trip.adjustLeftoverFuel && leftoverFuelValue > 0 && totalFuelFilledCost > 0)
    ? Math.min(leftoverFuelValue, totalFuelFilledCost)
    : 0;

  // Net trip cost (after optional leftover fuel credit)
  const netFuelCost = Math.max(0, totalFuelFilledCost - leftoverAdjustment);
  const totalCost = netFuelCost + totalOtherCost;

  // Mileage based on actual fuel consumed
  const mileage = (distance > 0 && fuelConsumedLiters > 0) ? distance / fuelConsumedLiters : null;
  const lPer100 = (distance > 0 && fuelConsumedLiters > 0) ? (fuelConsumedLiters / distance) * 100 : null;

  const fuelCostPerKm = (distance > 0 && netFuelCost > 0) ? netFuelCost / distance : null;
  const totalCostPerKm = (distance > 0 && totalCost > 0) ? totalCost / distance : null;
  const kmPer100Curr = fuelCostPerKm ? (100 / fuelCostPerKm) : null;

  const estRemainingRangeKm = (hasFuelLeftTracking && endFuelLiters > 0 && mileage)
    ? endFuelLiters * mileage
    : null;
  const refillToFullLiters = hasFuelLeftTracking ? Math.max(0, tankCapacity - endFuelLiters) : null;
  const refillToFullCost = (refillToFullLiters !== null && avgFuelPrice)
    ? refillToFullLiters * avgFuelPrice
    : null;

  // Duration
  let daysCount = 1;
  if (trip.startDate && trip.endDate && trip.endDate >= trip.startDate) {
    const d1 = new Date(trip.startDate + 'T00:00:00');
    const d2 = new Date(trip.endDate + 'T00:00:00');
    daysCount = Math.max(1, Math.round((d2 - d1) / 86400000) + 1);
  } else {
    const uniqueDates = new Set(entries.map(e => e.date).filter(Boolean));
    if (trip.startDate) uniqueDates.add(trip.startDate);
    daysCount = Math.max(1, uniqueDates.size);
  }

  const costPerDay = totalCost / daysCount;
  const kmPerDay = distance > 0 ? distance / daysCount : null;

  const fuelType = trip.fuelType || 'Petrol';
  const co2Kg = fuelConsumedLiters * (CO2_FACTOR[fuelType] ?? 2.31);

  // Category Breakdown (reflects netFuelCost if leftover adjustment is active)
  const breakdown = {};
  if (netFuelCost > 0) breakdown.Fuel = netFuelCost;
  otherEntries.forEach(e => {
    const cat = e.category || 'Other';
    breakdown[cat] = (breakdown[cat] || 0) + (Number(e.amount) || 0);
  });

  // Daily Spending Series
  const dailyMap = {};
  entries.forEach(e => {
    const dt = e.date || trip.startDate || todayStr();
    dailyMap[dt] = (dailyMap[dt] || 0) + (Number(e.amount) || 0);
  });
  const dailySeries = Object.keys(dailyMap).sort().map(date => ({ date, amount: dailyMap[date] }));

  // Fuel Segment / Leg Mileage
  const chronoFuel = [...fuelEntries].sort((a, b) => {
    if ((a.date || '') !== (b.date || '')) return (a.date || '').localeCompare(b.date || '');
    return (Number(a.odometer) || 0) - (Number(b.odometer) || 0);
  });
  let prevOdo = sOdo > 0 ? sOdo : null;
  const fuelLegs = chronoFuel.map((f, idx) => {
    const curOdo = Number(f.odometer) > 0 ? Number(f.odometer) : null;
    let legDist = null;
    let legMil = null;
    if (curOdo && prevOdo && curOdo > prevOdo) {
      legDist = curOdo - prevOdo;
      if (Number(f.liters) > 0) legMil = legDist / Number(f.liters);
    }
    if (curOdo) prevOdo = curOdo;
    return { ...f, index: idx + 1, legDist, legMil };
  });

  // Splitwise Ledger per Member
  const ledger = {};
  members.forEach(m => {
    ledger[m.id] = { id: m.id, name: m.name, paid: 0, share: 0, fuelShare: 0, leftoverCharge: 0 };
  });

  entries.forEach(e => {
    const amt = Number(e.amount) || 0;
    const payerId = validSet.has(e.paidById) ? e.paidById : memberIds[0];
    ledger[payerId].paid += amt;

    const splitIds = Array.isArray(e.splitAmongIds) && e.splitAmongIds.length
      ? e.splitAmongIds.filter(id => validSet.has(id))
      : memberIds;
    const effectiveSplit = splitIds.length ? splitIds : memberIds;
    const sharePerHead = amt / effectiveSplit.length;
    effectiveSplit.forEach(id => {
      ledger[id].share += sharePerHead;
      if (e.type === 'fuel') ledger[id].fuelShare += sharePerHead;
    });
  });

  // Distribute leftover fuel credit: reduce everyone's fuel share proportionally, charge leftover to fuelKeeperId
  if (leftoverAdjustment > 0 && totalFuelFilledCost > 0) {
    const keeperId = validSet.has(trip.fuelKeeperId) ? trip.fuelKeeperId : memberIds[0];
    members.forEach(m => {
      const credit = (ledger[m.id].fuelShare / totalFuelFilledCost) * leftoverAdjustment;
      ledger[m.id].share -= credit;
    });
    ledger[keeperId].share += leftoverAdjustment;
    ledger[keeperId].leftoverCharge = leftoverAdjustment;
  }

  const balances = members.map(m => {
    const row = ledger[m.id];
    return { ...row, balance: row.paid - row.share };
  });

  // Greedy minimum-transfer settlement
  const creditors = balances.filter(b => b.balance > 0.5).map(b => ({ name: b.name, amt: b.balance })).sort((a, b) => b.amt - a.amt);
  const debtors = balances.filter(b => b.balance < -0.5).map(b => ({ name: b.name, amt: -b.balance })).sort((a, b) => b.amt - a.amt);
  const settlements = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const pay = Math.min(creditors[ci].amt, debtors[di].amt);
    if (pay >= 1) {
      settlements.push({ from: debtors[di].name, to: creditors[ci].name, amount: pay });
    }
    creditors[ci].amt -= pay;
    debtors[di].amt -= pay;
    if (creditors[ci].amt < 0.5) ci++;
    if (debtors[di].amt < 0.5) di++;
  }

  return {
    members,
    entries,
    fuelEntries,
    otherEntries,
    totalFuelFilledCost,
    totalFuelFilledLiters,
    netFuelCost,
    totalOtherCost,
    totalPaidCost,
    totalCost,
    tankCapacity,
    startFuelLiters,
    endFuelLiters,
    hasFuelLeftTracking,
    fuelConsumedLiters,
    leftoverFuelValue,
    leftoverAdjustment,
    estRemainingRangeKm,
    refillToFullLiters,
    refillToFullCost,
    distance,
    distSource,
    mileage,
    lPer100,
    fuelCostPerKm,
    totalCostPerKm,
    kmPer100Curr,
    avgFuelPrice,
    minFuelPrice,
    maxFuelPrice,
    daysCount,
    costPerDay,
    kmPerDay,
    fuelType,
    co2Kg,
    breakdown,
    dailySeries,
    fuelLegs,
    travelers: members.length,
    costPerPerson: members.length ? totalCost / members.length : totalCost,
    balances,
    settlements
  };
}
