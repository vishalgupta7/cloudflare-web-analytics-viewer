async function get(path, params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`/api${path}${query ? `?${query}` : ''}`);
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json();
}

export const api = {
  summary: (range) => get('/summary', range),
  timeseries: (range, interval) => get('/timeseries', { ...range, interval }),
  breakdown: (dimension, range, limit = 10, metric = 'pageviews') =>
    get(`/breakdown/${dimension}`, { ...range, limit, metric }),
  dimensionTimeseries: (dimension, range, interval, limit = 5, metric = 'pageviews') =>
    get(`/breakdown/${dimension}/timeseries`, { ...range, interval, limit, metric }),
  geoTotals: (range) => get('/geo/totals', range),
  syncStatus: () => get('/sync/status'),
  triggerSync: () => fetch('/api/sync/trigger', { method: 'POST' }).then((r) => r.json()),
};
