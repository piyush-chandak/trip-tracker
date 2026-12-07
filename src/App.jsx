import React, { useCallback, useEffect, useState } from 'react';
import { Code2, Heart } from 'lucide-react';
import Header from './components/Header';
import TripsListView from './components/TripsListView';
import TripDetailView from './components/TripDetailView';
import TripModal from './components/TripModal';
import { createSampleTrips, defaultState, loadState, saveState } from './utils/storage';
import { normalizeTrip, todayStr, uid } from './utils/tripMath';

export default function App() {
  const [appState, setAppState] = useState(() => loadState());
  const [activeTripId, setActiveTripId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState(null);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback(msg => {
    const id = uid('toast');
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 2400);
  }, []);

  // Persist to localStorage & sync theme attribute
  useEffect(() => {
    saveState(appState);
    document.documentElement.setAttribute('data-theme', appState.settings.theme || 'light');
  }, [appState]);

  const activeTrip = appState.trips.find(t => t.id === activeTripId) || null;
  const editingTrip = editingTripId ? appState.trips.find(t => t.id === editingTripId) || null : null;

  const handleUpdateTrip = updatedTrip => {
    setAppState(prev => ({
      ...prev,
      trips: prev.trips.map(t => (t.id === updatedTrip.id ? updatedTrip : t))
    }));
  };

  const handleSaveTripModal = tripObj => {
    setAppState(prev => {
      const exists = prev.trips.some(t => t.id === tripObj.id);
      const nextTrips = exists
        ? prev.trips.map(t => (t.id === tripObj.id ? tripObj : t))
        : [...prev.trips, tripObj];
      return { ...prev, trips: nextTrips };
    });
    if (!editingTripId) {
      setActiveTripId(tripObj.id);
      showToast('Trip created!');
    } else {
      showToast('Trip updated');
    }
    setModalOpen(false);
    setEditingTripId(null);
  };

  const handleDeleteTrip = trip => {
    if (!window.confirm(`Delete "${trip.name}" and all its entries?`)) return;
    setAppState(prev => ({
      ...prev,
      trips: prev.trips.filter(t => t.id !== trip.id)
    }));
    setActiveTripId(null);
    showToast('Trip deleted');
  };

  const handleDuplicateTrip = tripId => {
    const src = appState.trips.find(t => t.id === tripId);
    if (!src) return;
    const idMap = {};
    const newMembers = (src.members || []).map(m => {
      const nid = uid('mem');
      idMap[m.id] = nid;
      return { id: nid, name: m.name };
    });
    const copy = normalizeTrip({
      ...src,
      id: uid('trip'),
      name: `${src.name} (Copy)`,
      startDate: todayStr(),
      endDate: '',
      startOdo: null,
      endOdo: null,
      startFuel: null,
      endFuel: null,
      adjustLeftoverFuel: false,
      status: 'active',
      members: newMembers,
      fuelKeeperId: idMap[src.fuelKeeperId] || newMembers[0]?.id,
      entries: [],
      stops: (src.stops || []).map(s => ({ ...s, id: uid('s'), visited: false })),
      checklist: (src.checklist || []).map(c => ({ ...c, id: uid('c'), done: false }))
    });
    setAppState(prev => ({ ...prev, trips: [copy, ...prev.trips] }));
    setActiveTripId(copy.id);
    showToast('Trip duplicated (route stops, members & checklist copied)');
  };

  const handleLoadSample = () => {
    if (appState.trips.length && !window.confirm('Replace existing trips with sample trips?')) return;
    setAppState(prev => ({ ...prev, trips: createSampleTrips() }));
    setActiveTripId(null);
    showToast('Loaded 2 sample road trips with leftover fuel & members!');
  };

  const handleClearAll = () => {
    if (!window.confirm('Delete all saved trips? This cannot be undone.')) return;
    setAppState(prev => ({ ...prev, trips: [] }));
    setActiveTripId(null);
    showToast('All trips cleared');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `triptrack-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported as JSON');
  };

  const handleImportBackup = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.trips)) throw new Error('Invalid format');
        setAppState({
          settings: { ...defaultState().settings, ...(parsed.settings || {}) },
          trips: parsed.trips.map(normalizeTrip)
        });
        setActiveTripId(null);
        showToast('Trips backup restored!');
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <>
      <Header
        currency={appState.settings.currency}
        theme={appState.settings.theme}
        onGoHome={() => setActiveTripId(null)}
        onNewTrip={() => {
          setEditingTripId(null);
          setModalOpen(true);
        }}
        onToggleTheme={() =>
          setAppState(prev => ({
            ...prev,
            settings: { ...prev.settings, theme: prev.settings.theme === 'dark' ? 'light' : 'dark' }
          }))
        }
        onChangeCurrency={currency =>
          setAppState(prev => ({ ...prev, settings: { ...prev.settings, currency } }))
        }
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onLoadSample={handleLoadSample}
        onClearAll={handleClearAll}
      />

      <main>
        {activeTrip ? (
          <TripDetailView
            trip={activeTrip}
            allTrips={appState.trips}
            currency={appState.settings.currency}
            onBack={() => setActiveTripId(null)}
            onEditTrip={() => {
              setEditingTripId(activeTrip.id);
              setModalOpen(true);
            }}
            onDeleteTrip={() => handleDeleteTrip(activeTrip)}
            onUpdateTrip={handleUpdateTrip}
            onToast={showToast}
          />
        ) : (
          <TripsListView
            trips={appState.trips}
            currency={appState.settings.currency}
            onOpenTrip={id => {
              setActiveTripId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNewTrip={() => {
              setEditingTripId(null);
              setModalOpen(true);
            }}
            onLoadSample={handleLoadSample}
            onDuplicateTrip={handleDuplicateTrip}
          />
        )}
      </main>

      <TripModal
        open={modalOpen}
        editingTrip={editingTrip}
        currency={appState.settings.currency}
        onClose={() => {
          setModalOpen(false);
          setEditingTripId(null);
        }}
        onSave={handleSaveTripModal}
      />

      <footer className="no-print">
        <div className="footer-inner">
          <div className="footer-brand">
            <span className="footer-logo">
              <img src="./logo.svg" alt="TripTrack" className="footer-logo-img" width="22" height="22" />
              TripTrack
            </span>
            <span className="footer-sep">•</span>
            <span className="footer-tagline">Stored privately in your browser</span>
          </div>
          <div className="footer-credit">
            <a
              className="bmc-btn"
              href="https://www.buymeacoffee.com/piyushchandak"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buy me a coffee"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6.2 8.5h9.6l-.8 9.1a2 2 0 0 1-2 1.9H9a2 2 0 0 1-2-1.9l-.8-9.1Z"
                  fill="#FFDD00"
                  stroke="#111827"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M15.8 10.5h1.6a1.8 1.8 0 0 1 0 3.6h-1.8"
                  stroke="#FFDD00"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <path
                  d="M5.5 8.5h11M9.2 5.2c0 .9-.7 1.3-.7 2.1M12 4.8c0 .9-.7 1.3-.7 2.1M14.8 5.2c0 .9-.7 1.3-.7 2.1"
                  stroke="#ffffff"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <span className="bmc-btn-text">Buy me a coffee</span>
            </a>
            <span className="credit-pill">
              <Code2 size={13} className="credit-code-icon" aria-hidden="true" />
              Crafted with <Heart size={13} className="heart" fill="currentColor" aria-hidden="true" /> by
              <a
                href="https://piyush-chandak.github.io"
                target="_blank"
                rel="noopener noreferrer"
                className="developer"
              >
                Piyush
              </a>
            </span>
          </div>
        </div>
      </footer>

      <div className="toast-container" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className="toast">
            {t.msg}
          </div>
        ))}
      </div>
    </>
  );
}
