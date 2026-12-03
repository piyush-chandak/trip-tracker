/* =========================================================
   TripTracker — Single-Page Road Trip, Mileage & Splitwise App
   Pure Vanilla JS + LocalStorage
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEY = 'trip_tracker_v1';

  const CATEGORY_META = {
    Fuel: { color: '#0f766e', bg: 'rgba(15, 118, 110, 0.13)', icon: 'fa-gas-pump' },
    Toll: { color: '#3b6ea5', bg: 'rgba(59, 110, 165, 0.13)', icon: 'fa-road' },
    Food: { color: '#d97706', bg: 'rgba(217, 119, 6, 0.14)', icon: 'fa-utensils' },
    Stay: { color: '#c2410c', bg: 'rgba(194, 65, 12, 0.13)', icon: 'fa-bed' },
    Parking: { color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.13)', icon: 'fa-square-parking' },
    Repair: { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)', icon: 'fa-wrench' },
    Other: { color: '#64748b', bg: 'rgba(100, 116, 139, 0.13)', icon: 'fa-receipt' }
  };

  const CO2_FACTOR = { Petrol: 2.31, Diesel: 2.68, CNG: 2.75, EV: 0 };

  const ROAD_TRIP_ESSENTIALS = [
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

  function defaultState() {
    return {
      settings: { currency: '₹', theme: 'light' },
      trips: []
    };
  }

  let state = loadState();
  let activeTripId = null;
  let activeDetailTab = 'log';
  let tripFilter = 'all';
  let entryFilter = 'all';
  let activeEntryType = 'fuel';
  let activeExpenseCat = 'Toll';
  let lastEditedFuelFields = [];
  let selectedSplitIds = new Set(); // empty/all-match means split among all
  let renamingMemberId = null;

  // ---------------- State Load & Seamless Migration ----------------
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizeTrip(trip) {
    if (!trip || typeof trip !== 'object') return trip;
    if (!Array.isArray(trip.entries)) trip.entries = [];
    if (!Array.isArray(trip.stops)) trip.stops = [];
    if (!Array.isArray(trip.checklist)) trip.checklist = [];

    // Migrate or initialize trip.members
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
    }

    const firstMemberId = trip.members[0].id;
    const validIds = new Set(trip.members.map(m => m.id));

    // Migrate each entry to use paidById & splitAmongIds
    trip.entries.forEach(e => {
      if (!e.paidById || !validIds.has(e.paidById)) {
        const legacy = (e.paidBy || '').trim();
        const match = legacy
          ? trip.members.find(m => m.name.toLowerCase() === (legacy === 'Self' ? 'me' : legacy.toLowerCase()))
          : null;
        e.paidById = match ? match.id : firstMemberId;
      }
      if (Array.isArray(e.splitAmongIds)) {
        const filtered = e.splitAmongIds.filter(id => validIds.has(id));
        e.splitAmongIds = filtered.length && filtered.length < trip.members.length ? filtered : null;
      } else {
        e.splitAmongIds = null; // null = split equally among all current members
      }
    });

    trip.travelers = trip.members.length;
    return trip;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const trips = Array.isArray(parsed.trips) ? parsed.trips.map(normalizeTrip) : [];
      return {
        settings: { ...defaultState().settings, ...(parsed.settings || {}) },
        trips
      };
    } catch (err) {
      console.error('Failed to load state:', err);
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('Could not save to localStorage');
    }
  }

  // ---------------- DOM & Format Helpers ----------------
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function curr() {
    return state.settings.currency || '₹';
  }

  function fmtMoney(val, decimals = 0) {
    if (val === null || val === undefined || isNaN(val)) return '--';
    const locale = curr() === '₹' ? 'en-IN' : 'en-US';
    return `${curr()}${Number(val).toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })}`;
  }

  function fmtNum(val, decimals = 1) {
    if (val === null || val === undefined || isNaN(val)) return '--';
    return Number(val).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function fmtDate(iso) {
    if (!iso) return '--';
    const p = iso.split('-');
    if (p.length !== 3) return iso;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fmtShortDate(iso) {
    if (!iso) return '--';
    const p = iso.split('-');
    if (p.length !== 3) return iso;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    const parts = (name || '?').trim().split(/\s+/);
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
  }

  function showToast(msg) {
    const box = $('#toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.22s ease';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function getTrip(id = activeTripId) {
    return state.trips.find(t => t.id === id) || null;
  }

  function memberNameById(trip, memberId) {
    const m = (trip.members || []).find(x => x.id === memberId);
    return m ? m.name : (trip.members?.[0]?.name || 'Me');
  }

  function getLastFuelPrice(trip) {
    const entries = trip?.entries || [];
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].type === 'fuel' && Number(entries[i].pricePerLiter) > 0) {
        return Number(Number(entries[i].pricePerLiter).toFixed(2));
      }
    }
    for (let tIdx = state.trips.length - 1; tIdx >= 0; tIdx--) {
      const es = state.trips[tIdx].entries || [];
      for (let i = es.length - 1; i >= 0; i--) {
        if (es[i].type === 'fuel' && Number(es[i].pricePerLiter) > 0) {
          return Number(Number(es[i].pricePerLiter).toFixed(2));
        }
      }
    }
    return 104.5;
  }

  function copyText(text, successMsg = 'Copied to clipboard!') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch {
      showToast('Copy failed');
    }
    ta.remove();
  }

  // ---------------- Trip Analytics & Splitwise Engine ----------------
  function computeTripStats(trip) {
    normalizeTrip(trip);
    const members = trip.members;
    const memberIds = members.map(m => m.id);
    const validSet = new Set(memberIds);

    const entries = trip.entries;
    const fuelEntries = entries.filter(e => e.type === 'fuel');
    const otherEntries = entries.filter(e => e.type !== 'fuel');

    const totalFuelCost = fuelEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalFuelLiters = fuelEntries.reduce((s, e) => s + (Number(e.liters) || 0), 0);
    const totalOtherCost = otherEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalCost = totalFuelCost + totalOtherCost;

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

    const mileage = (distance > 0 && totalFuelLiters > 0) ? distance / totalFuelLiters : null;
    const lPer100 = (distance > 0 && totalFuelLiters > 0) ? (totalFuelLiters / distance) * 100 : null;
    const fuelCostPerKm = (distance > 0 && totalFuelCost > 0) ? totalFuelCost / distance : null;
    const totalCostPerKm = (distance > 0 && totalCost > 0) ? totalCost / distance : null;
    const kmPer100Curr = fuelCostPerKm ? (100 / fuelCostPerKm) : null;

    // Fuel price stats
    const prices = fuelEntries.map(f => Number(f.pricePerLiter)).filter(p => p > 0);
    const avgFuelPrice = totalFuelLiters > 0 ? totalFuelCost / totalFuelLiters : (prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null);
    const minFuelPrice = prices.length ? Math.min(...prices) : null;
    const maxFuelPrice = prices.length ? Math.max(...prices) : null;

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

    // CO2
    const fuelType = trip.fuelType || 'Petrol';
    const co2Kg = totalFuelLiters * (CO2_FACTOR[fuelType] ?? 2.31);

    // Breakdown by category
    const breakdown = {};
    if (totalFuelCost > 0) breakdown.Fuel = totalFuelCost;
    otherEntries.forEach(e => {
      const cat = e.category || 'Other';
      breakdown[cat] = (breakdown[cat] || 0) + (Number(e.amount) || 0);
    });

    // Daily spend
    const dailyMap = {};
    entries.forEach(e => {
      const dt = e.date || trip.startDate || todayStr();
      dailyMap[dt] = (dailyMap[dt] || 0) + (Number(e.amount) || 0);
    });
    const dailySeries = Object.keys(dailyMap).sort().map(date => ({ date, amount: dailyMap[date] }));

    // Fuel segment / leg mileage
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
      ledger[m.id] = { id: m.id, name: m.name, paid: 0, share: 0, paidCount: 0 };
    });

    entries.forEach(e => {
      const amt = Number(e.amount) || 0;
      const payerId = validSet.has(e.paidById) ? e.paidById : memberIds[0];
      ledger[payerId].paid += amt;
      ledger[payerId].paidCount += 1;

      const splitIds = Array.isArray(e.splitAmongIds) && e.splitAmongIds.length
        ? e.splitAmongIds.filter(id => validSet.has(id))
        : memberIds;
      const effectiveSplit = splitIds.length ? splitIds : memberIds;
      const sharePerHead = amt / effectiveSplit.length;
      effectiveSplit.forEach(id => {
        ledger[id].share += sharePerHead;
      });
    });

    const balances = members.map(m => {
      const row = ledger[m.id];
      return { ...row, balance: row.paid - row.share };
    });

    // Greedy minimum-transfer Splitwise settlement
    const creditors = balances.filter(b => b.balance > 0.5).map(b => ({ id: b.id, name: b.name, amt: b.balance })).sort((a, b) => b.amt - a.amt);
    const debtors = balances.filter(b => b.balance < -0.5).map(b => ({ id: b.id, name: b.name, amt: -b.balance })).sort((a, b) => b.amt - a.amt);
    const settlements = [];
    let ci = 0, di = 0;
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

    const avgPerPerson = members.length ? totalCost / members.length : totalCost;

    return {
      members,
      entries,
      fuelEntries,
      otherEntries,
      totalFuelCost,
      totalFuelLiters,
      totalOtherCost,
      totalCost,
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
      costPerPerson: avgPerPerson,
      balances,
      settlements
    };
  }

  // ---------------- Theme, Currency & Header Dropdown ----------------
  function applyThemeAndCurrency() {
    const theme = state.settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    $('#themeIcon').className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    $('#currencySelect').value = curr();
    $$('[data-curr]').forEach(el => (el.textContent = curr()));
  }

  function closeHeaderDropdown() {
    $('#headerDropdown').hidden = true;
    $('#headerMenuBtn').setAttribute('aria-expanded', 'false');
  }

  // ---------------- Main Render Router ----------------
  function render() {
    applyThemeAndCurrency();

    if (activeTripId && getTrip(activeTripId)) {
      $('#tripsListView').hidden = true;
      $('#tripDetailView').hidden = false;
      renderTripDetail(getTrip(activeTripId));
    } else {
      activeTripId = null;
      $('#tripsListView').hidden = false;
      $('#tripDetailView').hidden = true;
      renderTripsList();
    }
  }

  // ---------------- Trips List View ----------------
  function renderTripsList() {
    const allTrips = state.trips;
    let totalDist = 0, totalLiters = 0, totalFuelCost = 0, totalSpend = 0;
    let distForMil = 0, litersForMil = 0;

    allTrips.forEach(t => {
      const st = computeTripStats(t);
      totalDist += st.distance;
      totalLiters += st.totalFuelLiters;
      totalFuelCost += st.totalFuelCost;
      totalSpend += st.totalCost;
      if (st.distance > 0 && st.totalFuelLiters > 0) {
        distForMil += st.distance;
        litersForMil += st.totalFuelLiters;
      }
    });

    const activeCount = allTrips.filter(t => t.status === 'active').length;
    const avgMil = litersForMil > 0 ? distForMil / litersForMil : null;
    const avgFuelPerKm = totalDist > 0 && totalFuelCost > 0 ? totalFuelCost / totalDist : null;

    $('#statTotalTrips').textContent = allTrips.length;
    $('#statActiveTripsSub').textContent = `${activeCount} active • ${allTrips.length - activeCount} completed`;
    $('#statTotalDist').textContent = `${fmtNum(totalDist, 0)} km`;
    $('#statTotalFuelSub').textContent = `${fmtNum(totalLiters, 1)} L fuel logged`;
    $('#statAvgMileage').textContent = avgMil ? `${fmtNum(avgMil, 1)} km/L` : '--';
    $('#statCostPerKmSub').textContent = avgFuelPerKm ? `Fuel cost/km: ${fmtMoney(avgFuelPerKm, 2)}` : 'Add distance & fuel';
    $('#statTotalSpend').textContent = fmtMoney(totalSpend, 0);
    $('#statFuelShareSub').textContent = `Fuel: ${fmtMoney(totalFuelCost, 0)}`;

    const q = ($('#tripSearchInput').value || '').trim().toLowerCase();
    let list = allTrips.filter(t => {
      if (tripFilter !== 'all' && t.status !== tripFilter) return false;
      if (q) {
        const memberNames = (t.members || []).map(m => m.name).join(' ');
        const hay = `${t.name} ${t.from || ''} ${t.to || ''} ${t.vehicle || ''} ${t.tripType || ''} ${memberNames} ${t.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      return (b.startDate || '').localeCompare(a.startDate || '');
    });

    const emptyEl = $('#tripsEmptyState');
    const gridEl = $('#tripsGrid');

    if (!allTrips.length) {
      emptyEl.hidden = false;
      gridEl.innerHTML = '';
      return;
    }

    emptyEl.hidden = true;
    if (!list.length) {
      gridEl.innerHTML = `<div class="empty-inline" style="grid-column:1/-1;">No trips match your current filter or search.</div>`;
      return;
    }

    gridEl.innerHTML = list.map(t => {
      const st = computeTripStats(t);
      const routeText = (t.from || t.to)
        ? `<i class="fa-solid fa-location-dot"></i> ${esc(t.from || 'Start')} → ${esc(t.to || 'Destination')}`
        : `<i class="fa-regular fa-calendar"></i> ${fmtDate(t.startDate)}`;
      const budgetPct = t.budget > 0 ? Math.min(100, (st.totalCost / t.budget) * 100) : null;
      const barCls = t.budget > 0
        ? (st.totalCost > t.budget ? 'danger' : (st.totalCost / t.budget > 0.85 ? 'warning' : ''))
        : '';

      return `
        <article class="trip-card" data-open-trip="${esc(t.id)}">
          <div class="trip-card-head">
            <div>
              <div class="trip-card-title">${esc(t.name)}</div>
              <div class="trip-card-route">
                ${routeText}
                ${(t.from || t.to) ? `<span>• ${fmtShortDate(t.startDate)}</span>` : ''}
              </div>
            </div>
            <span class="status-pill ${t.status === 'active' ? 'active' : 'completed'}">
              ${t.status === 'active' ? 'Active' : 'Done'}
            </span>
          </div>

          <div class="trip-card-stats">
            <div class="tcs-item">
              <span>Distance</span>
              <strong>${st.distance ? `${fmtNum(st.distance, 0)} km` : '--'}</strong>
            </div>
            <div class="tcs-item">
              <span>Mileage</span>
              <strong class="${st.mileage ? 'positive' : ''}">${st.mileage ? `${fmtNum(st.mileage, 1)} km/L` : '--'}</strong>
            </div>
            <div class="tcs-item">
              <span>Fuel (${fmtNum(st.totalFuelLiters, 1)} L)</span>
              <strong>${fmtMoney(st.totalFuelCost, 0)}</strong>
            </div>
          </div>

          ${budgetPct !== null ? `
            <div>
              <div class="budget-head" style="margin-bottom:4px;font-size:11px;">
                <span class="muted">Budget ${fmtMoney(t.budget, 0)}</span>
                <strong class="${st.totalCost > t.budget ? 'negative' : ''}">${Math.round((st.totalCost / t.budget) * 100)}%</strong>
              </div>
              <div class="progress-bar-wrap">
                <div class="progress-bar-fill ${barCls}" style="width:${budgetPct}%"></div>
              </div>
            </div>
          ` : ''}

          <div class="trip-card-foot">
            <span>
              <i class="fa-solid fa-users" style="font-size:10px;"></i> ${st.travelers}
              • ${st.entries.length} ${st.entries.length === 1 ? 'entry' : 'entries'}
              ${st.totalCostPerKm ? ` • ${fmtMoney(st.totalCostPerKm, 2)}/km` : ''}
            </span>
            <span class="trip-card-spend">${fmtMoney(st.totalCost, 0)}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  // ---------------- Trip Detail View ----------------
  function setDetailTab(tabName) {
    activeDetailTab = tabName;
    $$('#detailTabs .dtab').forEach(b => b.classList.toggle('active', b.dataset.dtab === tabName));
    $$('.dtab-panel').forEach(p => p.classList.toggle('active', p.id === `dpanel-${tabName}`));
  }

  function renderMemberControlsInEntryForm(trip) {
    const members = trip.members || [];
    const paidSel = $('#entryPaidBy');
    const prevVal = paidSel.value;
    paidSel.innerHTML = members.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
    if (prevVal && members.some(m => m.id === prevVal)) {
      paidSel.value = prevVal;
    } else if (members.length) {
      paidSel.value = members[0].id;
    }

    const splitField = $('#splitAmongField');
    const chipsWrap = $('#splitAmongChips');

    if (members.length <= 1) {
      splitField.hidden = true;
      selectedSplitIds = new Set(members.map(m => m.id));
      return;
    }

    splitField.hidden = false;
    // Keep only valid IDs; if none selected yet, default to all
    const validIds = new Set(members.map(m => m.id));
    selectedSplitIds = new Set([...selectedSplitIds].filter(id => validIds.has(id)));
    if (!selectedSplitIds.size) {
      selectedSplitIds = new Set(members.map(m => m.id));
    }

    chipsWrap.innerHTML = members.map(m => {
      const isSel = selectedSplitIds.has(m.id);
      return `
        <button type="button" class="mchip ${isSel ? 'selected' : ''}" data-split-member="${esc(m.id)}">
          <i class="fa-solid ${isSel ? 'fa-check' : 'fa-plus'}"></i>
          ${esc(m.name)}
        </button>
      `;
    }).join('');
  }

  function renderTripDetail(trip) {
    const st = computeTripStats(trip);
    setDetailTab(activeDetailTab);

    // Topbar
    $('#detailTripName').textContent = trip.name;
    const statusPill = $('#detailTripStatus');
    statusPill.textContent = trip.status === 'active' ? 'Active' : 'Completed';
    statusPill.className = `status-pill ${trip.status === 'active' ? 'active' : 'completed'}`;

    const typePill = $('#detailTripType');
    if (trip.tripType) {
      typePill.textContent = trip.tripType;
      typePill.hidden = false;
    } else {
      typePill.hidden = true;
    }

    $('#detailToggleStatusText').textContent = trip.status === 'active' ? 'Mark Done' : 'Reopen';

    const metaParts = [
      (trip.from || trip.to) ? `${trip.from || 'Start'} → ${trip.to || 'Destination'}` : null,
      `${fmtDate(trip.startDate)}${trip.endDate ? ` – ${fmtDate(trip.endDate)}` : ''} (${st.daysCount}d)`,
      trip.vehicle ? `${trip.vehicle} (${st.fuelType})` : st.fuelType,
      `${st.travelers} ${st.travelers > 1 ? 'members' : 'member'}`
    ].filter(Boolean);
    $('#detailTripMeta').textContent = metaParts.join('  •  ');

    // 4 Primary Metrics
    $('#dTotalCost').textContent = fmtMoney(st.totalCost, 0);
    $('#dPerPersonSub').textContent = st.travelers > 1
      ? `Avg ${fmtMoney(st.costPerPerson, 0)} / member (${st.travelers})`
      : `Fuel ${fmtMoney(st.totalFuelCost, 0)} + Other ${fmtMoney(st.totalOtherCost, 0)}`;

    $('#dMileage').textContent = st.mileage ? `${fmtNum(st.mileage, 2)} km/L` : '--';
    $('#dFuelVolSub').textContent = `${fmtNum(st.totalFuelLiters, 2)} L (${st.fuelEntries.length} ${st.fuelEntries.length === 1 ? 'fill' : 'fills'})`;

    $('#dDistance').textContent = st.distance ? `${fmtNum(st.distance, 0)} km` : '--';
    $('#dOdoSub').textContent = st.distSource || 'Update odometer/distance';

    $('#dCostPerKm').textContent = st.totalCostPerKm ? fmtMoney(st.totalCostPerKm, 2) : '--';
    $('#dFuelPerKmSub').textContent = st.fuelCostPerKm
      ? `Fuel/km: ${fmtMoney(st.fuelCostPerKm, 2)}`
      : 'Needs distance + entries';

    // Insight Banner
    const banner = $('#detailInsightBanner');
    const insightText = $('#detailInsightText');
    if (st.totalCost > 0) {
      banner.classList.add('has-data');
      const fuelPct = Math.round((st.totalFuelCost / st.totalCost) * 100);
      const parts = [];
      if (st.distance > 0 && st.mileage) {
        parts.push(`Drove <strong>${fmtNum(st.distance, 0)} km</strong> using <strong>${fmtNum(st.totalFuelLiters, 1)} L</strong> (<strong>${fmtNum(st.mileage, 1)} km/L</strong>).`);
      } else if (st.distance > 0) {
        parts.push(`Distance tracked: <strong>${fmtNum(st.distance, 0)} km</strong>.`);
      }
      parts.push(`Fuel is <strong>${fuelPct}%</strong> (${fmtMoney(st.totalFuelCost, 0)}) of your <strong>${fmtMoney(st.totalCost, 0)}</strong> spend.`);
      if (st.fuelCostPerKm && st.totalCostPerKm) {
        parts.push(`Cost: <strong>${fmtMoney(st.fuelCostPerKm, 2)}/km</strong> fuel, <strong>${fmtMoney(st.totalCostPerKm, 2)}/km</strong> total.`);
      }
      insightText.innerHTML = parts.join(' ');
    } else {
      banner.classList.remove('has-data');
      insightText.textContent = 'Add your first petrol fill-up or trip expense below to calculate live mileage, analytics & splits.';
    }

    // Budget bar
    const budgetCard = $('#detailBudgetCard');
    if (Number(trip.budget) > 0) {
      budgetCard.hidden = false;
      const pct = (st.totalCost / trip.budget) * 100;
      $('#dBudgetTotal').textContent = fmtMoney(trip.budget, 0);
      const rem = trip.budget - st.totalCost;
      $('#dBudgetStatus').innerHTML = rem >= 0
        ? `<strong class="positive">${Math.round(pct)}% used</strong> (${fmtMoney(rem, 0)} left)`
        : `<strong class="negative">Over budget by ${fmtMoney(Math.abs(rem), 0)}</strong> (${Math.round(pct)}%)`;
      const bar = $('#dBudgetBar');
      bar.style.width = `${Math.min(100, pct)}%`;
      bar.className = `progress-bar-fill ${pct > 100 ? 'danger' : (pct > 85 ? 'warning' : '')}`;
    } else {
      budgetCard.hidden = true;
    }

    // Tab Badges
    const checks = trip.checklist || [];
    const prepBadge = $('#prepBadge');
    if (checks.length) {
      prepBadge.textContent = `${checks.filter(c => c.done).length}/${checks.length}`;
      prepBadge.hidden = false;
    } else {
      prepBadge.hidden = true;
    }

    const memBadge = $('#membersBadge');
    memBadge.textContent = st.members.length;
    memBadge.hidden = false;

    // Sync Quick Odo & Entry Form Members
    $('#qStartOdo').value = trip.startOdo ?? '';
    $('#qEndOdo').value = trip.endOdo ?? '';
    $('#qManualDist').value = trip.manualDistance ?? '';

    renderMemberControlsInEntryForm(trip);
    if (!$('#entryEditId').value && !$('#fPrice').value) $('#fPrice').value = getLastFuelPrice(trip);
    if (!$('#fDate').value) $('#fDate').value = todayStr();
    if (!$('#eDate').value) $('#eDate').value = todayStr();

    // Render all 4 tabs
    renderBreakdown(st);
    renderEntries(trip, st);
    renderAnalyticsTab(trip, st);
    renderJourneyTab(trip);
    renderSplitTab(trip, st);
  }

  function renderBreakdown(st) {
    const barEl = $('#segmentedBar');
    const legendEl = $('#breakdownLegend');
    const badgeEl = $('#breakdownFuelPct');

    const entries = Object.entries(st.breakdown).sort((a, b) => b[1] - a[1]);
    const fuelPct = st.totalCost > 0 ? Math.round((st.totalFuelCost / st.totalCost) * 100) : 0;
    badgeEl.textContent = `Fuel: ${fuelPct}%`;

    if (!entries.length) {
      barEl.innerHTML = '';
      legendEl.innerHTML = `<div class="muted" style="font-size:12px;">No expenses recorded yet.</div>`;
      return;
    }

    barEl.innerHTML = entries.map(([cat, amt]) => {
      const pct = (amt / st.totalCost) * 100;
      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
      return `<div class="seg-slice" style="width:${pct.toFixed(2)}%;background:${meta.color}" title="${cat}: ${fmtMoney(amt, 0)} (${pct.toFixed(0)}%)"></div>`;
    }).join('');

    legendEl.innerHTML = entries.map(([cat, amt]) => {
      const pct = Math.round((amt / st.totalCost) * 100);
      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
      return `
        <div class="legend-item">
          <div class="legend-left">
            <span class="legend-dot" style="background:${meta.color}"></span>
            <span><strong>${esc(cat)}</strong> <span class="legend-pct">${pct}%</span></span>
          </div>
          <strong>${fmtMoney(amt, 0)}</strong>
        </div>
      `;
    }).join('');
  }

  function renderEntries(trip, st) {
    let list = [...st.entries];
    if (entryFilter === 'fuel') list = list.filter(e => e.type === 'fuel');
    if (entryFilter === 'expense') list = list.filter(e => e.type !== 'fuel');

    list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));

    $('#entriesCount').textContent = list.length;
    const emptyEl = $('#entriesEmpty');
    const tableWrap = $('#entriesTableWrap');
    const tbody = $('#entriesTableBody');
    const mobileList = $('#entriesMobileList');

    if (!list.length) {
      emptyEl.hidden = false;
      tableWrap.hidden = true;
      mobileList.innerHTML = '';
      return;
    }

    emptyEl.hidden = true;
    tableWrap.hidden = false;
    const totalMembers = trip.members.length;

    const formatSplitTag = e => {
      if (totalMembers <= 1 || !Array.isArray(e.splitAmongIds) || !e.splitAmongIds.length || e.splitAmongIds.length >= totalMembers) {
        return '';
      }
      const names = e.splitAmongIds.map(id => memberNameById(trip, id)).join(', ');
      return `<span class="split-tag" title="Split between: ${esc(names)}">Split ${e.splitAmongIds.length}/${totalMembers}</span>`;
    };

    tbody.innerHTML = list.map(e => {
      const cat = e.type === 'fuel' ? 'Fuel' : (e.category || 'Other');
      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
      const payer = memberNameById(trip, e.paidById);
      const titleText = e.title || (e.type === 'fuel' ? 'Fuel Fill-up' : cat);
      const infoText = e.type === 'fuel'
        ? `${fmtNum(e.liters, 2)} L @ ${fmtMoney(e.pricePerLiter, 2)}/L${e.odometer ? ` • ${fmtNum(e.odometer, 0)} km` : ''}`
        : `Paid by ${esc(payer)}`;

      return `
        <tr>
          <td>${fmtShortDate(e.date)}</td>
          <td>
            <span class="cat-badge" style="background:${meta.bg};color:${meta.color}">
              <i class="fa-solid ${meta.icon}"></i> ${esc(cat)}
            </span>
            <strong>${esc(titleText)}</strong>
            ${formatSplitTag(e)}
            ${e.type === 'fuel' ? `<span class="muted"> • ${esc(payer)}</span>` : ''}
          </td>
          <td class="muted">${infoText}</td>
          <td><strong>${fmtMoney(e.amount, 0)}</strong></td>
          <td>
            <div class="row-actions">
              <button type="button" class="row-icon-btn" data-edit-entry="${esc(e.id)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button type="button" class="row-icon-btn del" data-delete-entry="${esc(e.id)}" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    mobileList.innerHTML = list.map(e => {
      const cat = e.type === 'fuel' ? 'Fuel' : (e.category || 'Other');
      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
      const payer = memberNameById(trip, e.paidById);
      const titleText = e.title || (e.type === 'fuel' ? 'Fuel Fill-up' : cat);
      const subBits = [
        fmtShortDate(e.date),
        `By ${payer}`,
        e.type === 'fuel' ? `${fmtNum(e.liters, 2)} L @ ${fmtMoney(e.pricePerLiter, 2)}` : null,
        e.odometer ? `Odo ${fmtNum(e.odometer, 0)} km` : null
      ].filter(Boolean).join(' • ');

      return `
        <div class="entry-card">
          <div class="entry-card-top">
            <div>
              <span class="cat-badge" style="background:${meta.bg};color:${meta.color};margin-bottom:4px;">
                <i class="fa-solid ${meta.icon}"></i> ${esc(cat)}
              </span>${formatSplitTag(e)}
              <div style="font-weight:700;font-size:13.5px;">${esc(titleText)}</div>
            </div>
            <div class="entry-card-amt">${fmtMoney(e.amount, 0)}</div>
          </div>
          <div class="entry-card-meta">
            <span>${esc(subBits)}</span>
            <div class="row-actions">
              <button type="button" class="row-icon-btn" data-edit-entry="${esc(e.id)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button type="button" class="row-icon-btn del" data-delete-entry="${esc(e.id)}" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ---------------- TAB 2: ANALYTICS ----------------
  function renderAnalyticsTab(trip, st) {
    $('#anL100').textContent = st.lPer100 ? `${fmtNum(st.lPer100, 2)} L/100km` : '--';
    $('#anKmPer100Curr').textContent = st.kmPer100Curr
      ? `${fmtNum(st.kmPer100Curr, 1)} km per ${curr()}100 fuel`
      : 'Add distance & fuel';

    $('#anAvgPrice').textContent = st.avgFuelPrice ? `${fmtMoney(st.avgFuelPrice, 2)}/L` : '--';
    $('#anPriceRange').textContent = (st.minFuelPrice && st.maxFuelPrice)
      ? `Min ${fmtMoney(st.minFuelPrice, 1)} • Max ${fmtMoney(st.maxFuelPrice, 1)}`
      : 'No fuel fills logged';

    $('#anCostPerDay').textContent = st.totalCost > 0 ? `${fmtMoney(st.costPerDay, 0)}/day` : '--';
    $('#anKmPerDay').textContent = st.kmPerDay
      ? `${fmtNum(st.kmPerDay, 0)} km/day (${st.daysCount}d trip)`
      : `${st.daysCount} ${st.daysCount === 1 ? 'day' : 'days'} tracked`;

    $('#anCo2').textContent = st.totalFuelLiters > 0 ? `${fmtNum(st.co2Kg, 1)} kg` : '--';
    $('#anCo2Sub').textContent = st.fuelType === 'EV'
      ? 'Zero tailpipe emissions'
      : `${st.fuelType} (${fmtNum(st.totalFuelLiters, 1)} L burned)`;

    renderDonutChart(st);
    renderDailyBarChart(st);

    const legsEl = $('#analyticsFuelLegs');
    if (!st.fuelLegs.length) {
      legsEl.innerHTML = `<div class="empty-inline">Log fuel fill-ups with odometer readings to compare pump prices and segment mileage (e.g. highway vs ghat).</div>`;
    } else {
      legsEl.innerHTML = `<div class="legs-grid">${st.fuelLegs.map(leg => `
        <div class="leg-card">
          <div class="leg-head">
            <span>#${leg.index} ${esc(leg.title || 'Fuel Stop')}</span>
            <strong class="positive">${leg.legMil ? `${fmtNum(leg.legMil, 1)} km/L` : fmtMoney(leg.amount, 0)}</strong>
          </div>
          <div style="font-size:12px;color:var(--muted);">
            ${fmtShortDate(leg.date)} • ${fmtNum(leg.liters, 2)} L @ <strong>${fmtMoney(leg.pricePerLiter, 2)}/L</strong> • ${esc(memberNameById(trip, leg.paidById))}
          </div>
          <div class="leg-stats">
            <span>${leg.odometer ? `Odo: ${fmtNum(leg.odometer, 0)} km` : 'No odometer'}</span>
            <span>${leg.legDist ? `Segment: +${fmtNum(leg.legDist, 0)} km` : `Paid: ${fmtMoney(leg.amount, 0)}`}</span>
          </div>
        </div>
      `).join('')}</div>`;
    }
  }

  function renderDonutChart(st) {
    const wrap = $('#analyticsDonutWrap');
    const items = Object.entries(st.breakdown).sort((a, b) => b[1] - a[1]);
    if (!items.length || st.totalCost <= 0) {
      wrap.innerHTML = `<div class="empty-inline" style="width:100%;">Add expenses to see your visual spending donut chart.</div>`;
      return;
    }

    const r = 64, cx = 88, cy = 88;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const slices = items.map(([cat, amt]) => {
      const frac = amt / st.totalCost;
      const dash = frac * circumference;
      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
      const circle = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${meta.color}" stroke-width="22" stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${cat}: ${fmtMoney(amt, 0)} (${Math.round(frac * 100)}%)</title></circle>`;
      offset += dash;
      return circle;
    }).join('');

    const listHtml = items.map(([cat, amt]) => {
      const pct = Math.round((amt / st.totalCost) * 100);
      const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
      return `
        <div class="legend-item">
          <div class="legend-left">
            <span class="legend-dot" style="background:${meta.color}"></span>
            <span><strong>${esc(cat)}</strong> <span class="legend-pct">(${pct}%)</span></span>
          </div>
          <strong>${fmtMoney(amt, 0)}</strong>
        </div>
      `;
    }).join('');

    wrap.innerHTML = `
      <svg class="donut-svg" viewBox="0 0 176 176" role="img" aria-label="Spend distribution donut chart">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--line)" stroke-width="22" />
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--muted)">TOTAL</text>
        <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)">${esc(fmtMoney(st.totalCost, 0))}</text>
      </svg>
      <div class="donut-list">${listHtml}</div>
    `;
  }

  function renderDailyBarChart(st) {
    const wrap = $('#analyticsDailyChart');
    const peakTag = $('#anPeakDayTag');
    const series = st.dailySeries;

    if (!series.length) {
      peakTag.textContent = 'Peak: --';
      wrap.innerHTML = `<div class="empty-inline">Daily spending bars will appear as you add trip entries.</div>`;
      return;
    }

    const peak = series.reduce((best, d) => (d.amount > best.amount ? d : best), series[0]);
    peakTag.textContent = `Peak: ${fmtShortDate(peak.date)} (${fmtMoney(peak.amount, 0)})`;

    const W = 460, H = 195;
    const padL = 14, padR = 14, padT = 26, padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxVal = Math.max(100, ...series.map(s => s.amount));
    const slotW = plotW / series.length;
    const barW = Math.min(46, slotW * 0.58);

    const avgAmt = series.reduce((s, d) => s + d.amount, 0) / series.length;
    const avgY = padT + plotH - (avgAmt / maxVal) * plotH;

    const bars = series.map((d, i) => {
      const bh = Math.max(4, (d.amount / maxVal) * plotH);
      const cx = padL + slotW * i + slotW / 2;
      const x = cx - barW / 2;
      const y = padT + plotH - bh;
      const isPeak = d.date === peak.date && series.length > 1;
      const shortVal = d.amount >= 1000 ? `${(d.amount / 1000).toFixed(1)}k` : Math.round(d.amount);

      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${isPeak ? 'var(--amber)' : 'var(--primary)'}">
            <title>${fmtDate(d.date)}: ${fmtMoney(d.amount, 0)}</title>
          </rect>
          <text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink)">${curr()}${shortVal}</text>
          <text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${fmtShortDate(d.date)}</text>
        </g>
      `;
    }).join('');

    wrap.innerHTML = `
      <svg class="svg-bar-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Daily spending bar chart">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--line)" />
        <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${W - padR}" y2="${avgY.toFixed(1)}" stroke="var(--muted)" stroke-dasharray="4 4" opacity="0.5" />
        ${bars}
      </svg>
    `;
  }

  // ---------------- TAB 3: STOPS & CHECKLIST ----------------
  function renderJourneyTab(trip) {
    const stops = trip.stops || [];
    const visitedCount = stops.filter(s => s.visited).length;
    $('#stopsCountBadge').textContent = `${visitedCount}/${stops.length} visited`;

    const stopsEl = $('#stopsTimeline');
    if (!stops.length) {
      stopsEl.innerHTML = `<div class="empty-inline">Add planned dhabas, fuel pumps, viewpoints, or toll plazas along your route.</div>`;
    } else {
      stopsEl.innerHTML = stops.map(s => `
        <div class="stop-item ${s.visited ? 'visited' : ''}">
          <button type="button" class="stop-dot-btn" data-toggle-stop="${esc(s.id)}" title="Mark visited">
            <i class="fa-solid fa-check"></i>
          </button>
          <div class="stop-content">
            <div class="stop-title">
              <span class="stop-title-text">${esc(s.place)}</span>
              ${s.km ? `<span class="tag-pill">${fmtNum(s.km, 0)} km</span>` : ''}
              ${s.time ? `<span class="muted" style="font-size:11px;"><i class="fa-regular fa-clock"></i> ${esc(s.time)}</span>` : ''}
            </div>
            ${s.note ? `<div class="stop-meta">${esc(s.note)}</div>` : ''}
          </div>
          <button type="button" class="row-icon-btn del" data-delete-stop="${esc(s.id)}" title="Remove stop">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      `).join('');
    }

    const checks = trip.checklist || [];
    const done = checks.filter(c => c.done).length;
    const pct = checks.length ? Math.round((done / checks.length) * 100) : 0;

    $('#checklistProgressText').textContent = checks.length
      ? `${done} of ${checks.length} items ready (${pct}%)`
      : 'Click "Load Essentials" for a 10-point car & road-trip prep list';
    $('#checklistBar').style.width = `${pct}%`;

    const listEl = $('#checklistItems');
    if (!checks.length) {
      listEl.innerHTML = `<div class="empty-inline">No checklist items yet. Tap <strong>Load Essentials</strong> above to populate standard car checks.</div>`;
    } else {
      listEl.innerHTML = checks.map(c => `
        <div class="check-row ${c.done ? 'done' : ''}">
          <input type="checkbox" id="chk_${esc(c.id)}" data-toggle-check="${esc(c.id)}" ${c.done ? 'checked' : ''} />
          <label class="check-label" for="chk_${esc(c.id)}">${esc(c.text)}</label>
          <button type="button" class="row-icon-btn del" data-delete-check="${esc(c.id)}" title="Remove">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `).join('');
    }
  }

  // ---------------- TAB 4: MEMBERS & SPLITWISE SETTLEMENTS ----------------
  function renderSplitTab(trip, st) {
    $('#membersCountHeading').textContent = st.members.length;
    $('#splitHeaderSub').textContent = st.totalCost > 0
      ? `Total ${fmtMoney(st.totalCost, 0)} • Avg ${fmtMoney(st.costPerPerson, 0)} per member`
      : 'Add trip members here — they appear directly in Fuel & Expense forms';

    const paidEl = $('#splitPaidList');
    paidEl.innerHTML = st.balances.map(b => {
      const isRenaming = renamingMemberId === b.id;
      const canDelete = st.members.length > 1;
      const balText = Math.abs(b.balance) < 1
        ? `<span class="muted">Settled</span>`
        : (b.balance > 0
          ? `<span class="positive">+${fmtMoney(b.balance, 0)}</span>`
          : `<span class="negative">-${fmtMoney(Math.abs(b.balance), 0)}</span>`);

      return `
        <div class="member-row">
          <div class="member-left">
            <span class="member-avatar">${esc(initials(b.name))}</span>
            ${isRenaming ? `
              <form class="member-rename-form" data-rename-form="${esc(b.id)}">
                <input type="text" class="member-rename-input" value="${esc(b.name)}" required />
                <button type="submit" class="row-icon-btn" title="Save name"><i class="fa-solid fa-check"></i></button>
                <button type="button" class="row-icon-btn" data-cancel-rename title="Cancel"><i class="fa-solid fa-xmark"></i></button>
              </form>
            ` : `
              <div class="member-info">
                <div class="member-name">${esc(b.name)}</div>
                <div class="member-sub">Paid ${fmtMoney(b.paid, 0)} • Share ${fmtMoney(b.share, 0)}</div>
              </div>
            `}
          </div>
          ${isRenaming ? '' : `
            <div class="member-right">
              <div class="member-bal">
                <strong>${balText}</strong>
                <span class="muted">${b.balance > 0.5 ? 'gets back' : (b.balance < -0.5 ? 'owes' : 'even')}</span>
              </div>
              <div class="row-actions">
                <button type="button" class="row-icon-btn" data-start-rename="${esc(b.id)}" title="Rename member"><i class="fa-solid fa-pen"></i></button>
                ${canDelete ? `<button type="button" class="row-icon-btn del" data-delete-member="${esc(b.id)}" title="Remove member"><i class="fa-solid fa-trash"></i></button>` : ''}
              </div>
            </div>
          `}
        </div>
      `;
    }).join('');

    if (renamingMemberId) {
      const inp = $('.member-rename-input');
      if (inp) { inp.focus(); inp.select(); }
    }

    const settleEl = $('#settlementList');
    if (st.members.length <= 1) {
      settleEl.innerHTML = `<div class="empty-inline">Add 1 or more trip members on the left to split fuel &amp; expenses Splitwise-style!</div>`;
    } else if (st.totalCost <= 0) {
      settleEl.innerHTML = `<div class="empty-inline">No expenses logged yet. Add fuel or trip costs to see who pays whom.</div>`;
    } else if (!st.settlements.length) {
      settleEl.innerHTML = `<div class="empty-inline"><i class="fa-solid fa-circle-check positive"></i> All members are completely settled!</div>`;
    } else {
      settleEl.innerHTML = st.settlements.map(s => `
        <div class="settle-card">
          <div class="settle-arrow">
            <span>${esc(s.from)}</span>
            <i class="fa-solid fa-arrow-right"></i>
            <span>${esc(s.to)}</span>
          </div>
          <div class="settle-amt">${fmtMoney(s.amount, 0)}</div>
        </div>
      `).join('');
    }
  }

  // ---------------- WhatsApp Share Summary & CSV ----------------
  function buildShareSummary(trip) {
    const st = computeTripStats(trip);
    const lines = [
      `🚗 *${trip.name}*`,
      (trip.from || trip.to) ? `📍 ${trip.from || 'Start'} → ${trip.to || 'Destination'}` : null,
      `📅 ${fmtDate(trip.startDate)}${trip.endDate ? ` to ${fmtDate(trip.endDate)}` : ''} (${st.daysCount}d)`,
      trip.vehicle ? `🚘 ${trip.vehicle} (${st.fuelType})` : null,
      `👥 Members: ${st.members.map(m => m.name).join(', ')}`,
      '',
      `📊 *Trip Summary*`,
      st.distance ? `• Distance: ${fmtNum(st.distance, 0)} km` : null,
      st.totalFuelLiters ? `• Fuel Used: ${fmtNum(st.totalFuelLiters, 2)} L (${fmtMoney(st.totalFuelCost, 0)})` : null,
      st.mileage ? `• Avg Mileage: ${fmtNum(st.mileage, 2)} km/L` : null,
      `• Total Spend: ${fmtMoney(st.totalCost, 0)}${st.totalCostPerKm ? ` (${fmtMoney(st.totalCostPerKm, 2)}/km)` : ''}`
    ].filter(x => x !== null);

    const cats = Object.entries(st.breakdown).sort((a, b) => b[1] - a[1]);
    if (cats.length) {
      lines.push('', '💰 *Breakdown*');
      cats.forEach(([cat, amt]) => {
        lines.push(`• ${cat}: ${fmtMoney(amt, 0)} (${Math.round((amt / st.totalCost) * 100)}%)`);
      });
    }

    if (st.members.length > 1 && st.totalCost > 0) {
      lines.push('', '👤 *Member Summary*');
      st.balances.forEach(b => {
        lines.push(`• ${b.name}: Paid ${fmtMoney(b.paid, 0)} | Share ${fmtMoney(b.share, 0)}`);
      });
    }

    if (st.settlements.length) {
      lines.push('', '🤝 *Who Pays Whom*');
      st.settlements.forEach(s => {
        lines.push(`• ${s.from} → ${s.to}: ${fmtMoney(s.amount, 0)}`);
      });
    }

    return lines.join('\n');
  }

  function exportTripCsv(trip) {
    const entries = trip.entries || [];
    if (!entries.length) {
      showToast('No entries to export');
      return;
    }
    const headers = ['Date', 'Type', 'Category', 'Title', 'Amount', 'Liters', 'Price/L', 'Odometer', 'Paid By', 'Split Between'];
    const rows = entries.map(e => {
      const splitNames = Array.isArray(e.splitAmongIds) && e.splitAmongIds.length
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
      ].map(c => `"${String(c).replace(/"/g, '""')}"`).join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const safeName = (trip.name || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${safeName}-expenses.csv`);
    showToast('Trip CSV exported!');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------------- Inline Add/Edit Entry Form ----------------
  function setEntryType(type) {
    activeEntryType = type;
    $$('#entryTypeToggle .preset-chip').forEach(b => b.classList.toggle('active', b.dataset.entryType === type));
    $('#fuelFieldsWrap').hidden = type !== 'fuel';
    $('#expenseFieldsWrap').hidden = type !== 'expense';

    const isEditing = Boolean($('#entryEditId').value);
    $('#entrySubmitBtn').innerHTML = isEditing
      ? `<i class="fa-solid fa-check"></i> Update ${type === 'fuel' ? 'Fuel' : 'Expense'}`
      : `<i class="fa-solid fa-plus"></i> Add ${type === 'fuel' ? 'Fuel Fill-up' : 'Expense'}`;
  }

  function setExpenseCategory(cat) {
    activeExpenseCat = cat;
    $$('#expenseCatChips .cat-chip').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  }

  function resetEntryForm() {
    const trip = getTrip();
    $('#entryForm').reset();
    $('#entryEditId').value = '';
    $('#entryFormHeading').textContent = 'Add to Trip';
    $('#entryCancelEditBtn').hidden = true;
    lastEditedFuelFields = [];
    $('#fDate').value = todayStr();
    $('#eDate').value = todayStr();
    $('#fPrice').value = getLastFuelPrice(trip);
    if (trip && trip.members) {
      selectedSplitIds = new Set(trip.members.map(m => m.id));
      renderMemberControlsInEntryForm(trip);
    }
    setEntryType(activeEntryType);
  }

  function loadEntryForEdit(entryId) {
    const trip = getTrip();
    if (!trip) return;
    const entry = (trip.entries || []).find(e => e.id === entryId);
    if (!entry) return;

    setDetailTab('log');
    $('#entryEditId').value = entry.id;
    $('#entryFormHeading').textContent = 'Edit Entry';
    $('#entryCancelEditBtn').hidden = false;
    lastEditedFuelFields = [];

    if (entry.type === 'fuel') {
      setEntryType('fuel');
      $('#fAmount').value = entry.amount;
      $('#fPrice').value = entry.pricePerLiter ? Number(entry.pricePerLiter.toFixed(2)) : '';
      $('#fLiters').value = entry.liters || '';
      $('#fDate').value = entry.date || todayStr();
      $('#fOdo').value = entry.odometer ?? '';
      $('#fStation').value = entry.title || '';
    } else {
      setEntryType('expense');
      setExpenseCategory(entry.category || 'Other');
      $('#eAmount').value = entry.amount;
      $('#eDate').value = entry.date || todayStr();
      $('#eTitle').value = entry.title || '';
    }

    selectedSplitIds = Array.isArray(entry.splitAmongIds) && entry.splitAmongIds.length
      ? new Set(entry.splitAmongIds)
      : new Set(trip.members.map(m => m.id));
    renderMemberControlsInEntryForm(trip);
    $('#entryPaidBy').value = entry.paidById || trip.members[0].id;

    $('.add-entry-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleFuelAutoCalc(changed) {
    lastEditedFuelFields = [changed, ...lastEditedFuelFields.filter(f => f !== changed)].slice(0, 2);
    const amtEl = $('#fAmount');
    const prcEl = $('#fPrice');
    const litEl = $('#fLiters');

    const amt = parseFloat(amtEl.value);
    const prc = parseFloat(prcEl.value);
    const lit = parseFloat(litEl.value);
    const has = f => lastEditedFuelFields.includes(f);

    if (changed === 'amount') {
      if (prc > 0 && !has('liters')) litEl.value = (amt / prc).toFixed(2);
      else if (lit > 0) prcEl.value = (amt / lit).toFixed(2);
    } else if (changed === 'price') {
      if (amt > 0 && !has('liters')) litEl.value = (amt / prc).toFixed(2);
      else if (lit > 0) amtEl.value = (prc * lit).toFixed(2);
    } else if (changed === 'liters') {
      if (prc > 0 && !has('amount')) amtEl.value = (prc * lit).toFixed(2);
      else if (amt > 0) prcEl.value = (amt / lit).toFixed(2);
    }
  }

  // ---------------- Trip Modal ----------------
  function openTripModal(editId = null) {
    closeHeaderDropdown();
    $('#tripForm').reset();
    $('#tripEditId').value = editId || '';
    $('#tripModalTitle').textContent = editId ? 'Edit Trip' : 'Create New Trip';

    if (editId) {
      const t = getTrip(editId);
      if (!t) return;
      $('#mTripName').value = t.name;
      $('#mTripFrom').value = t.from || '';
      $('#mTripTo').value = t.to || '';
      $('#mTripType').value = t.tripType || 'Road Trip';
      $('#mFuelType').value = t.fuelType || 'Petrol';
      $('#mTripStart').value = t.startDate || todayStr();
      $('#mTripEnd').value = t.endDate || '';
      $('#mStartOdo').value = t.startOdo ?? '';
      $('#mEndOdo').value = t.endOdo ?? '';
      $('#mManualDist').value = t.manualDistance ?? '';
      $('#mBudget').value = t.budget ?? '';
      $('#mStatus').value = t.status || 'active';
      $('#mVehicle').value = t.vehicle || '';
      $('#mNotes').value = t.notes || '';
      // Hide comma-separated member creator when editing (use Members & Split tab to rename/delete safely)
      $('#modalMembersField').hidden = true;
    } else {
      $('#mTripStart').value = todayStr();
      $('#mStatus').value = 'active';
      $('#mTripType').value = 'Road Trip';
      $('#mFuelType').value = 'Petrol';
      $('#mMembersInput').value = 'Me';
      $('#modalMembersField').hidden = false;
    }

    $('#tripModalOverlay').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('#mTripName').focus(), 60);
  }

  function closeTripModal() {
    $('#tripModalOverlay').hidden = true;
    document.body.style.overflow = '';
  }

  // ---------------- Sample Data ----------------
  function loadSampleTrips() {
    const daysAgo = n => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      return d.toISOString().slice(0, 10);
    };

    const gMe = uid('mem'), gRahul = uid('mem'), gAmit = uid('mem'), gNeha = uid('mem');
    const lMe = uid('mem'), lRahul = uid('mem');

    state.trips = [
      {
        id: uid('trip'),
        name: 'Goa Highway Road Trip',
        from: 'Pune',
        to: 'North Goa',
        tripType: 'Road Trip',
        fuelType: 'Petrol',
        vehicle: 'Hyundai Creta SX',
        startDate: daysAgo(12),
        endDate: daysAgo(9),
        startOdo: 19455,
        endOdo: 20545,
        manualDistance: 1090,
        budget: 25000,
        status: 'completed',
        notes: 'NH48 via Kolhapur & Amboli Ghat',
        members: [
          { id: gMe, name: 'Me' },
          { id: gRahul, name: 'Rahul' },
          { id: gAmit, name: 'Amit' },
          { id: gNeha, name: 'Neha' }
        ],
        entries: [
          { id: uid('e'), type: 'fuel', category: 'Fuel', date: daysAgo(12), amount: 3420, pricePerLiter: 104.5, liters: 32.73, odometer: 20015, title: 'BPCL Kolhapur NH48', paidById: gMe, splitAmongIds: null, createdAt: Date.now() - 8000 },
          { id: uid('e'), type: 'fuel', category: 'Fuel', date: daysAgo(9), amount: 3050, pricePerLiter: 97.8, liters: 31.19, odometer: 20545, title: 'IndianOil Mapusa (Goa rate)', paidById: gAmit, splitAmongIds: null, createdAt: Date.now() - 7000 },
          { id: uid('e'), type: 'expense', category: 'Toll', date: daysAgo(12), amount: 980, title: 'NH48 Round-trip FASTag', paidById: gMe, splitAmongIds: null, createdAt: Date.now() - 6000 },
          { id: uid('e'), type: 'expense', category: 'Stay', date: daysAgo(11), amount: 9600, title: 'Beach Resort (3 Nights)', paidById: gRahul, splitAmongIds: null, createdAt: Date.now() - 5000 },
          { id: uid('e'), type: 'expense', category: 'Food', date: daysAgo(11), amount: 2650, title: 'Highway Dhaba & Dinner', paidById: gMe, splitAmongIds: null, createdAt: Date.now() - 4500 },
          { id: uid('e'), type: 'expense', category: 'Food', date: daysAgo(10), amount: 1800, title: 'Anjuna Seafood Shack', paidById: gNeha, splitAmongIds: [gMe, gRahul, gNeha], createdAt: Date.now() - 4000 },
          { id: uid('e'), type: 'expense', category: 'Parking', date: daysAgo(10), amount: 350, title: 'Baga & Chapora Parking', paidById: gAmit, splitAmongIds: null, createdAt: Date.now() - 3500 }
        ],
        stops: [
          { id: uid('s'), place: 'Satara Highway Food Plaza', km: 115, time: '08:30', note: 'Misal & tea break', visited: true },
          { id: uid('s'), place: 'Kolhapur Fuel & Lunch', km: 235, time: '11:15', note: 'Top up before ghats', visited: true },
          { id: uid('s'), place: 'Amboli Ghat Viewpoint', km: 355, time: '14:20', note: 'Photo halt & corn', visited: true },
          { id: uid('s'), place: 'North Goa Resort Check-in', km: 465, time: '17:00', note: 'Reached smoothly', visited: true }
        ],
        checklist: ROAD_TRIP_ESSENTIALS.slice(0, 6).map(text => ({ id: uid('c'), text, done: true }))
      },
      {
        id: uid('trip'),
        name: 'Lonavala Weekend Drive',
        from: 'Pune',
        to: 'Lonavala',
        tripType: 'Weekend Drive',
        fuelType: 'Petrol',
        vehicle: 'Hyundai Creta SX',
        startDate: daysAgo(1),
        endDate: '',
        startOdo: 21010,
        endOdo: 21290,
        manualDistance: 280,
        budget: 5500,
        status: 'active',
        notes: 'Expressway & Tiger Point ghat road',
        members: [
          { id: lMe, name: 'Me' },
          { id: lRahul, name: 'Rahul' }
        ],
        entries: [
          { id: uid('e'), type: 'fuel', category: 'Fuel', date: daysAgo(1), amount: 1880, pricePerLiter: 104.5, liters: 17.99, odometer: 21290, title: 'Shell Expressway Pump', paidById: lMe, splitAmongIds: null, createdAt: Date.now() - 3000 },
          { id: uid('e'), type: 'expense', category: 'Toll', date: daysAgo(1), amount: 480, title: 'Mumbai–Pune Expressway Toll', paidById: lMe, splitAmongIds: null, createdAt: Date.now() - 2000 },
          { id: uid('e'), type: 'expense', category: 'Food', date: todayStr(), amount: 1540, title: 'Breakfast, Lunch & Chikki', paidById: lRahul, splitAmongIds: null, createdAt: Date.now() - 1000 }
        ],
        stops: [
          { id: uid('s'), place: 'Expressway Food Mall', km: 42, time: '07:45', note: 'Coffee stop', visited: true },
          { id: uid('s'), place: 'Tiger Point Sunset', km: 78, time: '17:30', note: 'Evening chai & corn', visited: false }
        ],
        checklist: ROAD_TRIP_ESSENTIALS.slice(0, 5).map((text, idx) => ({ id: uid('c'), text, done: idx < 3 }))
      }
    ];

    saveState();
    activeTripId = null;
    render();
    showToast('Loaded 2 sample road trips with members!');
  }

  function exportBackup() {
    closeHeaderDropdown();
    downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), `triptracker-backup-${todayStr()}.json`);
    showToast('Backup exported as JSON');
  }

  // ---------------- Event Bindings ----------------
  function bindEvents() {
    const goHome = () => {
      activeTripId = null;
      activeDetailTab = 'log';
      renamingMemberId = null;
      resetEntryForm();
      render();
    };
    $('#brandHomeBtn').addEventListener('click', goHome);
    $('#backToListBtn').addEventListener('click', goHome);

    // Header Menu Dropdown
    $('#headerMenuBtn').addEventListener('click', e => {
      e.stopPropagation();
      const dd = $('#headerDropdown');
      const willOpen = dd.hidden;
      dd.hidden = !willOpen;
      $('#headerMenuBtn').setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.menu-wrap')) closeHeaderDropdown();
    });

    // Currency & Theme
    $('#currencySelect').addEventListener('change', e => {
      state.settings.currency = e.target.value;
      saveState();
      render();
    });

    $('#themeToggle').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyThemeAndCurrency();
    });

    $('#headerNewTripBtn').addEventListener('click', () => openTripModal());
    $('#emptyNewTripBtn').addEventListener('click', () => openTripModal());
    $('#exportBackupBtn').addEventListener('click', exportBackup);

    $('#importBackupInput').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      closeHeaderDropdown();
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (!Array.isArray(parsed.trips)) throw new Error('Invalid format');
          state = {
            settings: { ...defaultState().settings, ...(parsed.settings || {}) },
            trips: parsed.trips.map(normalizeTrip)
          };
          saveState();
          activeTripId = null;
          render();
          showToast('Trips backup restored!');
        } catch {
          showToast('Invalid JSON backup file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Sample & Reset
    const handleLoadSample = () => {
      closeHeaderDropdown();
      if (state.trips.length && !confirm('Replace existing trips with sample trips?')) return;
      loadSampleTrips();
    };
    $('#loadSampleBtn').addEventListener('click', handleLoadSample);
    $('#menuSampleBtn').addEventListener('click', handleLoadSample);
    $('#footerSampleBtn').addEventListener('click', handleLoadSample);

    const handleClearAll = () => {
      closeHeaderDropdown();
      if (!confirm('Delete all saved trips? This cannot be undone.')) return;
      state.trips = [];
      activeTripId = null;
      saveState();
      render();
      showToast('All trips cleared');
    };
    $('#menuClearBtn').addEventListener('click', handleClearAll);
    $('#footerClearBtn').addEventListener('click', handleClearAll);

    // Trips list filters
    $$('#tripFilterToggle .toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        tripFilter = btn.dataset.filter;
        $$('#tripFilterToggle .toggle-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderTripsList();
      });
    });
    $('#tripSearchInput').addEventListener('input', renderTripsList);

    // Detail Sub-Tabs
    $$('#detailTabs .dtab').forEach(btn => {
      btn.addEventListener('click', () => {
        renamingMemberId = null;
        setDetailTab(btn.dataset.dtab);
      });
    });

    // Quick link from entry form -> Members & Split tab
    $('#quickManageMembersBtn').addEventListener('click', () => {
      setDetailTab('split');
      setTimeout(() => $('#newMemberInput').focus(), 80);
    });

    $('#splitSelectAllBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (!trip) return;
      selectedSplitIds = new Set(trip.members.map(m => m.id));
      renderMemberControlsInEntryForm(trip);
    });

    // Detail Header Actions
    $('#detailShareBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (trip) copyText(buildShareSummary(trip), 'Trip summary copied (WhatsApp ready)!');
    });
    $('#copySettlementBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (trip) copyText(buildShareSummary(trip), 'Trip & split summary copied!');
    });
    $('#exportTripCsvBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (trip) exportTripCsv(trip);
    });
    $('#detailEditTripBtn').addEventListener('click', () => openTripModal(activeTripId));

    $('#detailToggleStatusBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (!trip) return;
      trip.status = trip.status === 'active' ? 'completed' : 'active';
      if (trip.status === 'completed' && !trip.endDate) trip.endDate = todayStr();
      saveState();
      render();
      showToast(trip.status === 'completed' ? 'Trip marked completed!' : 'Trip reopened');
    });

    $('#detailDeleteTripBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (!trip || !confirm(`Delete "${trip.name}" and all its entries?`)) return;
      state.trips = state.trips.filter(t => t.id !== trip.id);
      activeTripId = null;
      saveState();
      render();
      showToast('Trip deleted');
    });

    // Entry type & category toggles
    $$('#entryTypeToggle .preset-chip').forEach(btn => {
      btn.addEventListener('click', () => setEntryType(btn.dataset.entryType));
    });
    $$('#expenseCatChips .cat-chip').forEach(btn => {
      btn.addEventListener('click', () => setExpenseCategory(btn.dataset.cat));
    });

    // Fuel 3-way auto-calc
    $('#fAmount').addEventListener('input', () => handleFuelAutoCalc('amount'));
    $('#fPrice').addEventListener('input', () => handleFuelAutoCalc('price'));
    $('#fLiters').addEventListener('input', () => handleFuelAutoCalc('liters'));
    $('#entryCancelEditBtn').addEventListener('click', resetEntryForm);

    // Entry Form Submit
    $('#entryForm').addEventListener('submit', e => {
      e.preventDefault();
      const trip = getTrip();
      if (!trip) return;
      if (!Array.isArray(trip.entries)) trip.entries = [];

      const editId = $('#entryEditId').value;
      const paidById = $('#entryPaidBy').value || trip.members[0].id;
      const allMemberIds = trip.members.map(m => m.id);
      const splitArr = [...selectedSplitIds].filter(id => allMemberIds.includes(id));
      if (!splitArr.length) {
        showToast('Select at least 1 member to split with');
        return;
      }
      const splitAmongIds = splitArr.length >= allMemberIds.length ? null : splitArr;

      let entryObj;
      if (activeEntryType === 'fuel') {
        const amount = parseFloat($('#fAmount').value);
        const liters = parseFloat($('#fLiters').value);
        const price = parseFloat($('#fPrice').value);

        if (!(amount > 0)) {
          showToast('Enter fuel amount paid');
          $('#fAmount').focus();
          return;
        }
        const finalLiters = liters > 0 ? liters : (price > 0 ? amount / price : 0);
        const finalPrice = price > 0 ? price : (finalLiters > 0 ? amount / finalLiters : 0);

        entryObj = {
          id: editId || uid('e'),
          type: 'fuel',
          category: 'Fuel',
          date: $('#fDate').value || todayStr(),
          amount,
          liters: Number(finalLiters.toFixed(2)),
          pricePerLiter: Number(finalPrice.toFixed(2)),
          odometer: $('#fOdo').value !== '' ? parseFloat($('#fOdo').value) : null,
          title: $('#fStation').value.trim() || 'Fuel Fill-up',
          paidById,
          splitAmongIds,
          createdAt: Date.now()
        };
      } else {
        const amount = parseFloat($('#eAmount').value);
        if (!(amount > 0)) {
          showToast('Enter expense amount');
          $('#eAmount').focus();
          return;
        }
        entryObj = {
          id: editId || uid('e'),
          type: 'expense',
          category: activeExpenseCat,
          date: $('#eDate').value || todayStr(),
          amount,
          title: $('#eTitle').value.trim() || activeExpenseCat,
          paidById,
          splitAmongIds,
          createdAt: Date.now()
        };
      }

      if (editId) {
        const idx = trip.entries.findIndex(x => x.id === editId);
        if (idx >= 0) trip.entries[idx] = { ...trip.entries[idx], ...entryObj };
        showToast('Entry updated');
      } else {
        trip.entries.push(entryObj);
        showToast(activeEntryType === 'fuel' ? 'Fuel fill-up added!' : 'Expense added!');
      }

      saveState();
      resetEntryForm();
      render();
    });

    // Quick Odometer Collapsible
    $('#quickOdoToggle').addEventListener('click', () => {
      const body = $('#quickOdoBody');
      const isHidden = body.hidden;
      body.hidden = !isHidden;
      $('#quickOdoChevron').className = isHidden ? 'fa-solid fa-chevron-up muted' : 'fa-solid fa-chevron-down muted';
    });

    $('#saveQuickOdoBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (!trip) return;
      trip.startOdo = $('#qStartOdo').value !== '' ? parseFloat($('#qStartOdo').value) : null;
      trip.endOdo = $('#qEndOdo').value !== '' ? parseFloat($('#qEndOdo').value) : null;
      trip.manualDistance = $('#qManualDist').value !== '' ? parseFloat($('#qManualDist').value) : null;
      saveState();
      render();
      showToast('Trip distance updated!');
    });

    // Entry Filter Tabs
    $$('#entryFilterToggle .toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        entryFilter = btn.dataset.efilter;
        $$('#entryFilterToggle .toggle-btn').forEach(b => b.classList.toggle('active', b === btn));
        const trip = getTrip();
        if (trip) renderEntries(trip, computeTripStats(trip));
      });
    });

    // Add Member Form
    $('#addMemberForm').addEventListener('submit', e => {
      e.preventDefault();
      const trip = getTrip();
      if (!trip) return;
      const name = $('#newMemberInput').value.trim();
      if (!name) return;
      if (trip.members.some(m => m.name.toLowerCase() === name.toLowerCase())) {
        showToast(`"${name}" is already in this trip`);
        return;
      }
      const newMem = { id: uid('mem'), name };
      trip.members.push(newMem);
      trip.travelers = trip.members.length;
      selectedSplitIds.add(newMem.id);
      $('#newMemberInput').value = '';
      saveState();
      render();
      showToast(`Added ${name} to trip`);
    });

    // Stops Form
    $('#stopForm').addEventListener('submit', e => {
      e.preventDefault();
      const trip = getTrip();
      if (!trip) return;
      const place = $('#stopPlace').value.trim();
      if (!place) return;
      if (!Array.isArray(trip.stops)) trip.stops = [];
      trip.stops.push({
        id: uid('s'),
        place,
        km: $('#stopKm').value !== '' ? parseFloat($('#stopKm').value) : null,
        time: $('#stopTime').value || '',
        note: $('#stopNote').value.trim(),
        visited: false
      });
      $('#stopForm').reset();
      saveState();
      render();
      showToast('Route stop added');
    });

    // Checklist Form & Load Essentials
    $('#checklistForm').addEventListener('submit', e => {
      e.preventDefault();
      const trip = getTrip();
      if (!trip) return;
      const text = $('#checkItemInput').value.trim();
      if (!text) return;
      if (!Array.isArray(trip.checklist)) trip.checklist = [];
      trip.checklist.push({ id: uid('c'), text, done: false });
      $('#checkItemInput').value = '';
      saveState();
      render();
    });

    $('#loadEssentialsBtn').addEventListener('click', () => {
      const trip = getTrip();
      if (!trip) return;
      if (!Array.isArray(trip.checklist)) trip.checklist = [];
      const existing = new Set(trip.checklist.map(c => c.text.toLowerCase()));
      let added = 0;
      ROAD_TRIP_ESSENTIALS.forEach(text => {
        if (!existing.has(text.toLowerCase())) {
          trip.checklist.push({ id: uid('c'), text, done: false });
          added++;
        }
      });
      saveState();
      render();
      showToast(added ? `Added ${added} road-trip essentials!` : 'All essentials already in checklist');
    });

    // Trip Modal events
    $('#closeTripModalBtn').addEventListener('click', closeTripModal);
    $('#cancelTripModalBtn').addEventListener('click', closeTripModal);
    $('#tripModalOverlay').addEventListener('click', e => {
      if (e.target === $('#tripModalOverlay')) closeTripModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeHeaderDropdown();
        if (renamingMemberId) {
          renamingMemberId = null;
          render();
        }
        if (!$('#tripModalOverlay').hidden) closeTripModal();
      }
    });

    $('#tripForm').addEventListener('submit', e => {
      e.preventDefault();
      const editId = $('#tripEditId').value;
      const existing = editId ? getTrip(editId) : null;

      let members;
      if (existing) {
        members = existing.members;
      } else {
        const rawNames = ($('#mMembersInput').value || 'Me')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
        const unique = [];
        rawNames.forEach(n => {
          if (!unique.some(x => x.toLowerCase() === n.toLowerCase())) unique.push(n);
        });
        members = (unique.length ? unique : ['Me']).map(name => ({ id: uid('mem'), name }));
      }

      const tripObj = {
        id: editId || uid('trip'),
        name: $('#mTripName').value.trim(),
        from: $('#mTripFrom').value.trim(),
        to: $('#mTripTo').value.trim(),
        tripType: $('#mTripType').value,
        fuelType: $('#mFuelType').value,
        vehicle: $('#mVehicle').value.trim(),
        startDate: $('#mTripStart').value || todayStr(),
        endDate: $('#mTripEnd').value || '',
        startOdo: $('#mStartOdo').value !== '' ? parseFloat($('#mStartOdo').value) : null,
        endOdo: $('#mEndOdo').value !== '' ? parseFloat($('#mEndOdo').value) : null,
        manualDistance: $('#mManualDist').value !== '' ? parseFloat($('#mManualDist').value) : null,
        budget: $('#mBudget').value !== '' ? parseFloat($('#mBudget').value) : null,
        status: $('#mStatus').value,
        notes: $('#mNotes').value.trim(),
        members,
        travelers: members.length,
        entries: existing ? existing.entries : [],
        stops: existing ? (existing.stops || []) : [],
        checklist: existing ? (existing.checklist || []) : []
      };

      if (editId) {
        const idx = state.trips.findIndex(t => t.id === editId);
        if (idx >= 0) state.trips[idx] = tripObj;
        showToast('Trip updated');
      } else {
        state.trips.push(tripObj);
        activeTripId = tripObj.id;
        activeDetailTab = 'log';
        entryFilter = 'all';
        showToast('Trip created!');
      }

      saveState();
      closeTripModal();
      resetEntryForm();
      render();
    });

    // Delegated Form Submit (Inline Member Rename)
    document.body.addEventListener('submit', e => {
      const rForm = e.target.closest('[data-rename-form]');
      if (!rForm) return;
      e.preventDefault();
      const trip = getTrip();
      if (!trip) return;
      const memId = rForm.dataset.renameForm;
      const newName = ($('.member-rename-input', rForm)?.value || '').trim();
      if (!newName) return;
      if (trip.members.some(m => m.id !== memId && m.name.toLowerCase() === newName.toLowerCase())) {
        showToast(`"${newName}" already exists`);
        return;
      }
      const target = trip.members.find(m => m.id === memId);
      if (target) target.name = newName;
      renamingMemberId = null;
      saveState();
      render();
      showToast(`Renamed to ${newName}`);
    });

    // Delegated Clicks & Checkboxes
    document.body.addEventListener('click', e => {
      const openCard = e.target.closest('[data-open-trip]');
      if (openCard) {
        activeTripId = openCard.dataset.openTrip;
        activeDetailTab = 'log';
        entryFilter = 'all';
        renamingMemberId = null;
        $$('#entryFilterToggle .toggle-btn').forEach(b => b.classList.toggle('active', b.dataset.efilter === 'all'));
        resetEntryForm();
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const splitChip = e.target.closest('[data-split-member]');
      if (splitChip) {
        const trip = getTrip();
        if (!trip) return;
        const id = splitChip.dataset.splitMember;
        if (selectedSplitIds.has(id)) {
          if (selectedSplitIds.size === 1) {
            showToast('At least 1 member must be included in the split');
            return;
          }
          selectedSplitIds.delete(id);
        } else {
          selectedSplitIds.add(id);
        }
        renderMemberControlsInEntryForm(trip);
        return;
      }

      const startRename = e.target.closest('[data-start-rename]');
      if (startRename) {
        renamingMemberId = startRename.dataset.startRename;
        render();
        return;
      }

      if (e.target.closest('[data-cancel-rename]')) {
        renamingMemberId = null;
        render();
        return;
      }

      const delMem = e.target.closest('[data-delete-member]');
      if (delMem) {
        const trip = getTrip();
        if (!trip || trip.members.length <= 1) return;
        const memId = delMem.dataset.deleteMember;
        const mem = trip.members.find(m => m.id === memId);
        if (!mem) return;

        const paidCount = trip.entries.filter(en => en.paidById === memId).length;
        const fallback = trip.members.find(m => m.id !== memId);
        const msg = paidCount > 0
          ? `Remove "${mem.name}"? Their ${paidCount} paid ${paidCount === 1 ? 'entry' : 'entries'} will be reassigned to "${fallback.name}".`
          : `Remove "${mem.name}" from this trip?`;
        if (!confirm(msg)) return;

        trip.members = trip.members.filter(m => m.id !== memId);
        trip.travelers = trip.members.length;
        trip.entries.forEach(en => {
          if (en.paidById === memId) en.paidById = fallback.id;
          if (Array.isArray(en.splitAmongIds)) {
            const rem = en.splitAmongIds.filter(id => id !== memId);
            en.splitAmongIds = rem.length && rem.length < trip.members.length ? rem : null;
          }
        });
        selectedSplitIds.delete(memId);
        renamingMemberId = null;
        saveState();
        render();
        showToast(`Removed ${mem.name}`);
        return;
      }

      const editEntry = e.target.closest('[data-edit-entry]');
      if (editEntry) {
        loadEntryForEdit(editEntry.dataset.editEntry);
        return;
      }

      const delEntry = e.target.closest('[data-delete-entry]');
      if (delEntry) {
        const trip = getTrip();
        if (!trip || !confirm('Delete this entry?')) return;
        trip.entries = (trip.entries || []).filter(x => x.id !== delEntry.dataset.deleteEntry);
        if ($('#entryEditId').value === delEntry.dataset.deleteEntry) resetEntryForm();
        saveState();
        render();
        showToast('Entry deleted');
        return;
      }

      const toggleStop = e.target.closest('[data-toggle-stop]');
      if (toggleStop) {
        const trip = getTrip();
        const stop = (trip?.stops || []).find(s => s.id === toggleStop.dataset.toggleStop);
        if (stop) {
          stop.visited = !stop.visited;
          saveState();
          render();
        }
        return;
      }

      const delStop = e.target.closest('[data-delete-stop]');
      if (delStop) {
        const trip = getTrip();
        if (!trip) return;
        trip.stops = (trip.stops || []).filter(s => s.id !== delStop.dataset.deleteStop);
        saveState();
        render();
        return;
      }

      const delCheck = e.target.closest('[data-delete-check]');
      if (delCheck) {
        const trip = getTrip();
        if (!trip) return;
        trip.checklist = (trip.checklist || []).filter(c => c.id !== delCheck.dataset.deleteCheck);
        saveState();
        render();
      }
    });

    document.body.addEventListener('change', e => {
      const chk = e.target.closest('[data-toggle-check]');
      if (chk) {
        const trip = getTrip();
        const item = (trip?.checklist || []).find(c => c.id === chk.dataset.toggleCheck);
        if (item) {
          item.done = chk.checked;
          saveState();
          render();
        }
      }
    });
  }

  // ---------------- Boot ----------------
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    render();
  });
})();
