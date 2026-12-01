import cron from 'node-cron';
import { runSync } from './sync.js';

let syncInFlight = false;

export async function triggerSync() {
  if (syncInFlight) return { status: 'already-running' };
  syncInFlight = true;
  try {
    return await runSync();
  } finally {
    syncInFlight = false;
  }
}

export function startScheduledSync() {
  const expression = process.env.SYNC_CRON || '0 * * * *';
  console.log(`[cron] scheduling sync with expression "${expression}"`);

  cron.schedule(expression, () => {
    triggerSync()
      .then((result) => console.log('[cron] sync result', result))
      .catch((err) => console.error('[cron] sync failed', err));
  });

  // Kick off an initial sync shortly after boot so the DB isn't empty
  // while waiting for the first scheduled tick.
  setTimeout(() => {
    triggerSync()
      .then((result) => console.log('[cron] initial sync result', result))
      .catch((err) => console.error('[cron] initial sync failed', err));
  }, 5000);
}
