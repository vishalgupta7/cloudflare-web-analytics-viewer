import express from 'express';
import { db } from '../db.js';
import { triggerSync } from '../cron.js';

export const router = express.Router();

const DIMENSION_COLUMNS = {
  countries: { column: 'country_name', fallback: 'Unknown' },
  devices: { column: 'device_type', fallback: 'Unknown' },
  pages: { column: 'request_path', fallback: '/' },
  referrers: { column: 'referer_host', fallback: 'Direct' },
  browsers: { column: 'browser_name', fallback: 'Unknown' },
  os: { column: 'os_name', fallback: 'Unknown' },
  hosts: { column: 'request_host', fallback: 'Unknown' },
  browserVersions: {
    column: "NULLIF(TRIM(COALESCE(browser_name, '') || ' ' || COALESCE(browser_version, '')), '')",
    fallback: 'Unknown',
  },
  osVersions: {
    column: "NULLIF(TRIM(COALESCE(os_name, '') || ' ' || COALESCE(os_version, '')), '')",
    fallback: 'Unknown',
  },
  browserEngines: { column: 'browser_engine', fallback: 'Unknown' },
  navigationTypes: { column: 'navigation_type', fallback: 'Unknown' },
};

function parseRange(req) {
  const to = req.query.to ? new Date(req.query.to) : new Date();
  const from = req.query.from ? new Date(req.query.from) : new Date(to.getTime() - 7 * 86400000);
  return { fromISO: from.toISOString(), toISO: to.toISOString() };
}

function botClause(req) {
  return req.query.includeBots === 'true' ? '1=1' : 'is_bot = 0';
}

const BUCKET_EXPR = {
  hour: "substr(bucket_minute, 1, 13)",
  day: "substr(bucket_minute, 1, 10)",
  week: "date(bucket_minute, 'weekday 0', '-6 days')",
  month: "substr(bucket_minute, 1, 7)",
};

function bucketExpr(req) {
  return BUCKET_EXPR[req.query.interval] || BUCKET_EXPR.day;
}

function metricColumn(req) {
  return req.query.metric === 'visits' ? 'visits' : 'pageviews';
}

function summaryTotals(fromISO, toISO, bots) {
  return db.prepare(`
    SELECT
      COALESCE(SUM(pageviews), 0) AS pageviews,
      COALESCE(SUM(visits), 0) AS visits,
      COUNT(DISTINCT CASE WHEN country_name != '' THEN country_name END) AS countries,
      COUNT(DISTINCT CASE WHEN request_path != '' THEN request_path END) AS pages
    FROM pageview_groups
    WHERE bucket_minute > ? AND bucket_minute <= ? AND ${bots}
  `).get(fromISO, toISO);
}

router.get('/summary', (req, res) => {
  const { fromISO, toISO } = parseRange(req);
  const bots = botClause(req);
  const current = summaryTotals(fromISO, toISO, bots);

  // Previous period: the same duration immediately before `from`, so the
  // comparison is always apples-to-apples regardless of which preset or
  // custom range is selected.
  const durationMs = Math.max(new Date(toISO).getTime() - new Date(fromISO).getTime(), 0);
  const prevToISO = fromISO;
  const prevFromISO = new Date(new Date(fromISO).getTime() - durationMs).toISOString();
  const previous = summaryTotals(prevFromISO, prevToISO, bots);

  res.json({ from: fromISO, to: toISO, ...current, previous: { from: prevFromISO, to: prevToISO, ...previous } });
});

router.get('/timeseries', (req, res) => {
  const { fromISO, toISO } = parseRange(req);

  const rows = db.prepare(`
    SELECT
      ${bucketExpr(req)} AS bucket,
      COALESCE(SUM(pageviews), 0) AS pageviews,
      COALESCE(SUM(visits), 0) AS visits
    FROM pageview_groups
    WHERE bucket_minute > ? AND bucket_minute <= ? AND ${botClause(req)}
    GROUP BY bucket
    ORDER BY bucket ASC
  `).all(fromISO, toISO);

  res.json(rows);
});

router.get('/breakdown/:dimension', (req, res) => {
  const dim = DIMENSION_COLUMNS[req.params.dimension];
  if (!dim) return res.status(404).json({ error: 'unknown dimension' });

  const { fromISO, toISO } = parseRange(req);
  const limit = Math.min(Number(req.query.limit) || 10, 100);
  const metric = metricColumn(req);

  const rows = db.prepare(`
    SELECT
      CASE WHEN ${dim.column} IS NULL OR ${dim.column} = '' THEN ? ELSE ${dim.column} END AS label,
      COALESCE(SUM(pageviews), 0) AS pageviews,
      COALESCE(SUM(visits), 0) AS visits
    FROM pageview_groups
    WHERE bucket_minute > ? AND bucket_minute <= ? AND ${botClause(req)}
    GROUP BY label
    ORDER BY ${metric} DESC
    LIMIT ?
  `).all(dim.fallback, fromISO, toISO, limit);

  res.json(rows);
});

router.get('/breakdown/:dimension/timeseries', (req, res) => {
  const dim = DIMENSION_COLUMNS[req.params.dimension];
  if (!dim) return res.status(404).json({ error: 'unknown dimension' });

  const { fromISO, toISO } = parseRange(req);
  const seriesLimit = Math.min(Number(req.query.limit) || 5, 10);
  const bucket = bucketExpr(req);
  const metric = metricColumn(req);
  const labelExpr = `CASE WHEN ${dim.column} IS NULL OR ${dim.column} = '' THEN '${dim.fallback}' ELSE ${dim.column} END`;

  const top = db.prepare(`
    SELECT ${labelExpr} AS label, COALESCE(SUM(${metric}), 0) AS value
    FROM pageview_groups
    WHERE bucket_minute > ? AND bucket_minute <= ? AND ${botClause(req)}
    GROUP BY label
    ORDER BY value DESC
    LIMIT ?
  `).all(fromISO, toISO, seriesLimit);

  const labels = top.map((r) => r.label);
  if (!labels.length) return res.json({ labels: [], points: [] });

  const placeholders = labels.map(() => '?').join(',');
  const points = db.prepare(`
    SELECT ${bucket} AS bucket, ${labelExpr} AS label, COALESCE(SUM(pageviews), 0) AS pageviews, COALESCE(SUM(visits), 0) AS visits
    FROM pageview_groups
    WHERE bucket_minute > ? AND bucket_minute <= ? AND ${botClause(req)} AND ${labelExpr} IN (${placeholders})
    GROUP BY bucket, label
    ORDER BY bucket ASC
  `).all(fromISO, toISO, ...labels);

  res.json({ labels, points });
});

router.get('/geo/totals', (req, res) => {
  const { fromISO, toISO } = parseRange(req);
  const rows = db.prepare(`
    SELECT country_name AS code, COALESCE(SUM(pageviews), 0) AS pageviews, COALESCE(SUM(visits), 0) AS visits
    FROM pageview_groups
    WHERE bucket_minute > ? AND bucket_minute <= ? AND country_name != '' AND ${botClause(req)}
    GROUP BY code
    ORDER BY pageviews DESC
  `).all(fromISO, toISO);

  res.json(rows);
});

router.get('/sync/status', (req, res) => {
  const lastRun = db.prepare('SELECT * FROM sync_runs ORDER BY id DESC LIMIT 1').get();
  const checkpoint = db.prepare("SELECT value FROM sync_state WHERE key = 'last_synced_until'").get();
  const hasBrowserData = db.prepare('SELECT 1 FROM pageview_groups WHERE browser_name IS NOT NULL LIMIT 1').get();
  const totalRows = db.prepare('SELECT COUNT(*) AS n FROM pageview_groups').get();

  res.json({
    lastRun: lastRun || null,
    checkpoint: checkpoint?.value || null,
    browserOsAvailable: Boolean(hasBrowserData),
    totalRows: totalRows.n,
  });
});

router.post('/sync/trigger', async (req, res) => {
  try {
    const result = await triggerSync();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: String(err.message || err) });
  }
});
