import { ROAD_TRIP_ESSENTIALS, normalizeTrip, todayStr, uid } from './tripMath.js';

export const STORAGE_KEY = 'trip_tracker_v1';

export function defaultState() {
  return {
    settings: {
      currency: '₹',
      theme: 'light'
    },
    trips: []
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      settings: { ...defaultState().settings, ...(parsed.settings || {}) },
      trips: Array.isArray(parsed.trips) ? parsed.trips.map(normalizeTrip) : []
    };
  } catch (err) {
    console.error('Failed to load state:', err);
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function createSampleTrips() {
  const daysAgo = n => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };

  const gMe = uid('mem');
  const gRahul = uid('mem');
  const gAmit = uid('mem');
  const gNeha = uid('mem');

  const lMe = uid('mem');
  const lRahul = uid('mem');

  return [
    {
      id: uid('trip'),
      name: 'Goa Highway Road Trip',
      from: 'Pune',
      to: 'North Goa',
      tripType: 'Road Trip',
      fuelType: 'Petrol',
      vehicle: 'Hyundai Creta SX',
      tankCapacity: 50,
      startFuel: 12,
      endFuel: 10.5,
      adjustLeftoverFuel: true,
      fuelKeeperId: gMe,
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
      tankCapacity: 50,
      startFuel: 10,
      endFuel: 9.5,
      adjustLeftoverFuel: false,
      fuelKeeperId: lMe,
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
}
