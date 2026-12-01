import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import Dashboard from './components/Dashboard.jsx';
import Reports from './components/Reports.jsx';
import SyncBadge from './components/SyncBadge.jsx';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [syncStatus, setSyncStatus] = useState(null);

  const refreshSyncStatus = useCallback(async () => {
    setSyncStatus(await api.syncStatus());
  }, []);

  useEffect(() => {
    refreshSyncStatus();
  }, [refreshSyncStatus]);

  const browserOsAvailable = syncStatus?.browserOsAvailable ?? true;

  return (
    <div className="app">
      <div className="app-header">
        <div style={{ display: 'flex', alignItems: 'baseline' }}>
          <h1>Web Analytics</h1>
          <nav className="top-nav" style={{ marginLeft: 20 }}>
            <button className={page === 'dashboard' ? 'active' : ''} onClick={() => setPage('dashboard')}>
              Dashboard
            </button>
            <button className={page === 'reports' ? 'active' : ''} onClick={() => setPage('reports')}>
              Reports
            </button>
          </nav>
        </div>
        {syncStatus && <SyncBadge status={syncStatus} onRefresh={refreshSyncStatus} />}
      </div>

      {page === 'dashboard' ? <Dashboard browserOsAvailable={browserOsAvailable} /> : <Reports />}
    </div>
  );
}
