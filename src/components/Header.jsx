import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  EllipsisVertical,
  Moon,
  Plus,
  Sun,
  Trash2,
  Upload,
  WandSparkles
} from 'lucide-react';

export default function Header({
  currency,
  theme,
  onGoHome,
  onNewTrip,
  onToggleTheme,
  onChangeCurrency,
  onExportBackup,
  onImportBackup,
  onLoadSample,
  onClearAll
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleDocClick = e => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = e => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('click', handleDocClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('click', handleDocClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <header className="no-print">
      <div className="header-inner">
        <div
          className="brand-wrap"
          role="button"
          tabIndex={0}
          title="Go to Trips list"
          onClick={onGoHome}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') onGoHome();
          }}
        >
          <div className="app-logo" aria-hidden="true">
            <img src="./logo.svg" alt="" width="40" height="40" />
          </div>
          <div className="brand-text">
            <h1>TripTrack</h1>
            <p className="header-sub">Road trip mileage, leftover fuel, route stops &amp; Splitwise expenses.</p>
          </div>
        </div>

        <div className="header-actions">
          <button className="header-btn header-btn-accent" type="button" onClick={onNewTrip}>
            <Plus size={15} strokeWidth={2.5} />
            <span>New Trip</span>
          </button>

          <button
            className="header-btn icon-btn"
            type="button"
            title="Toggle dark mode"
            aria-label="Toggle dark mode"
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <div className="menu-wrap" ref={menuRef}>
            <button
              className="header-btn icon-btn"
              type="button"
              title="Settings & Backup"
              aria-label="Settings and Backup"
              aria-expanded={menuOpen}
              onClick={e => {
                e.stopPropagation();
                setMenuOpen(v => !v);
              }}
            >
              <EllipsisVertical size={16} />
            </button>

            {menuOpen && (
              <div className="header-dropdown">
                <div className="dropdown-field">
                  <label htmlFor="currencySelect">Currency</label>
                  <select
                    id="currencySelect"
                    value={currency}
                    onChange={e => onChangeCurrency(e.target.value)}
                  >
                    <option value="₹">INR (₹)</option>
                    <option value="$">USD ($)</option>
                    <option value="€">EUR (€)</option>
                    <option value="£">GBP (£)</option>
                  </select>
                </div>
                <div className="dropdown-sep" />
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportBackup();
                  }}
                >
                  <Download size={14} /> Export Backup (JSON)
                </button>
                <label className="dropdown-item" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> Import Backup (JSON)
                  <input
                    type="file"
                    accept=".json"
                    hidden
                    onChange={e => {
                      setMenuOpen(false);
                      onImportBackup(e);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onLoadSample();
                  }}
                >
                  <WandSparkles size={14} /> Load Sample Trips
                </button>
                <div className="dropdown-sep" />
                <button
                  type="button"
                  className="dropdown-item danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onClearAll();
                  }}
                >
                  <Trash2 size={14} /> Reset All Data
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
