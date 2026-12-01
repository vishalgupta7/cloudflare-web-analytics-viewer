import 'dotenv/config';
import { db, migrate, getSyncState, setSyncState } from './db.js';
import { CloudflareAnalyticsClient } from './cloudflareClient.js';

const WINDOW_HOURS = 24;
const MIN_WINDOW_MINUTES = 15;
const REQUEST_SPACING_MS = 400; // stay well under Cloudflare's ~300 req / 5 min cap
const SAFETY_LAG_MINUTES = 5; // Cloudflare's own ingestion lag

const upsertStmt = db.prepare(`
  INSERT INTO pageview_groups
    (bucket_minute, request_host, request_path, country_name, device_type, referer_host, browser_name, os_name,
     browser_version, os_version, browser_engine, navigation_type, is_bot, pageviews, visits)
  VALUES (@bucket_minute, @request_host, @request_path, @country_name, @device_type, @referer_host, @browser_name, @os_name,
     @browser_version, @os_version, @browser_engine, @navigation_type, @is_bot, @pageviews, @visits)
  ON CONFLICT (bucket_minute, request_host, request_path, country_name, device_type, referer_host, is_bot,
     browser_name, os_name, browser_version, os_version, browser_engine, navigation_type)
  DO UPDATE SET pageviews = excluded.pageviews, visits = excluded.visits
`);

const insertMany = db.transaction((rows) => {
  for (const row of rows) upsertStmt.run(row);
});

function toRow(group) {
  const d = group.dimensions;
  return {
    bucket_minute: d.datetimeMinute,
    request_host: d.requestHost || '',
    request_path: d.requestPath || '',
    country_name: d.countryName || '',
    device_type: d.deviceType || '',
    referer_host: d.refererHost || '',
    browser_name: d.userAgentBrowser ?? null,
    os_name: d.userAgentOS ?? null,
    browser_version: d.browserVersion ?? null,
    os_version: d.osVersion ?? null,
    browser_engine: d.browserEngine ?? null,
    navigation_type: d.navigationType ?? null,
    is_bot: d.bot ? 1 : 0,
    pageviews: group.count || 0,
    visits: group.sum?.visits || 0,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch one [since, until) window, recursively bisecting if Cloudflare's
 * per-query row cap (5000 groups) looks like it truncated the result.
 */
async function fetchWindowSafe(client, sinceISO, untilISO, depth = 0) {
  const groups = await client.fetchWindow(sinceISO, untilISO);
  await sleep(REQUEST_SPACING_MS);

  const since = new Date(sinceISO);
  const until = new Date(untilISO);
  const minutes = (until - since) / 60000;

  if (groups.length >= 5000 && minutes > MIN_WINDOW_MINUTES && depth < 10) {
    const mid = new Date(since.getTime() + (until - since) / 2);
    const first = await fetchWindowSafe(client, sinceISO, mid.toISOString(), depth + 1);
    const second = await fetchWindowSafe(client, mid.toISOString(), untilISO, depth + 1);
    return [...first, ...second];
  }
  return groups;
}

export async function runSync() {
  migrate();

  const token = process.env.CF_API_TOKEN;
  const accountId = process.env.CF_ACCOUNT_ID;
  const siteTag = process.env.CF_SITE_TAG;
  if (!token || !accountId || !siteTag) {
    throw new Error('Missing CF_API_TOKEN, CF_ACCOUNT_ID or CF_SITE_TAG in environment');
  }

  const client = new CloudflareAnalyticsClient({ token, accountId, siteTag });

  const backfillDays = Number(process.env.BACKFILL_DAYS || 180);
  const now = new Date(Date.now() - SAFETY_LAG_MINUTES * 60000);

  const checkpoint = getSyncState('last_synced_until');
  const start = checkpoint ? new Date(checkpoint) : new Date(now.getTime() - backfillDays * 86400000);

  if (start >= now) {
    return { status: 'noop', reason: 'already up to date', rows: 0 };
  }

  const runInfo = db.prepare(
    'INSERT INTO sync_runs (started_at, window_from, window_to, status) VALUES (?, ?, ?, ?)'
  ).run(new Date().toISOString(), start.toISOString(), now.toISOString(), 'running');
  const runId = runInfo.lastInsertRowid;

  let totalRows = 0;
  let cursor = new Date(start);

  try {
    while (cursor < now) {
      const windowEnd = new Date(Math.min(cursor.getTime() + WINDOW_HOURS * 3600000, now.getTime()));
      const groups = await fetchWindowSafe(client, cursor.toISOString(), windowEnd.toISOString());

      if (groups.length) {
        insertMany(groups.map(toRow));
        totalRows += groups.length;
      }

      cursor = windowEnd;
      setSyncState('last_synced_until', cursor.toISOString());
    }

    db.prepare('UPDATE sync_runs SET finished_at = ?, rows_upserted = ?, status = ? WHERE id = ?')
      .run(new Date().toISOString(), totalRows, 'success', runId);

    return { status: 'success', rows: totalRows, from: start.toISOString(), to: now.toISOString() };
  } catch (err) {
    db.prepare('UPDATE sync_runs SET finished_at = ?, rows_upserted = ?, status = ?, error = ? WHERE id = ?')
      .run(new Date().toISOString(), totalRows, 'error', String(err.message || err), runId);
    throw err;
  }
}

const isMain = process.argv[1] && process.argv[1].endsWith('sync.js');
if (isMain) {
  runSync()
    .then((result) => {
      console.log('[sync] done', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[sync] failed', err);
      process.exit(1);
    });
}
