import { useState } from 'react';

function timeAgo(iso) {
  if (!iso) return 'never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function SyncBadge({ status, onRefresh }) {
  const [syncing, setSyncing] = useState(false);
  const lastRun = status?.lastRun;

  async function handleTrigger() {
    setSyncing(true);
    try {
      await fetch('/api/sync/trigger', { method: 'POST' });
      await onRefresh();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="sync-badge">
      <span>
        {status?.totalRows ? `${new Intl.NumberFormat('en-US').format(status.totalRows)} rows stored` : 'no data yet'}
        {' · '}
        last sync {lastRun ? `${lastRun.status} ${timeAgo(lastRun.finished_at || lastRun.started_at)}` : timeAgo(null)}
      </span>
      <button onClick={handleTrigger} disabled={syncing}>
        {syncing ? 'Syncing…' : 'Sync now'}
      </button>
    </div>
  );
}
