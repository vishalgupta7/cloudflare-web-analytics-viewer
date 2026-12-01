import { useEffect, useState } from 'react';
import { api } from '../api.js';
import RangePicker, { PRESETS } from './RangePicker.jsx';
import GranularityPicker from './GranularityPicker.jsx';
import MetricToggle from './MetricToggle.jsx';
import StatTiles from './StatTiles.jsx';
import TimeSeriesChart from './TimeSeriesChart.jsx';
import MultiLineChart from './MultiLineChart.jsx';
import BreakdownTable from './BreakdownTable.jsx';
import DeviceDonut from './DeviceDonut.jsx';
import WorldMap from './WorldMap.jsx';

const REPORTS = [
  { key: 'audience', label: 'Audience overview' },
  { key: 'geography', label: 'Geography' },
  { key: 'sources', label: 'Traffic sources' },
  { key: 'pages', label: 'Pages report' },
];

const METRIC_LABEL = { pageviews: 'Pageviews', visits: 'Visits' };

function rangeForPreset(preset) {
  const to = new Date();
  const from = new Date(to.getTime() - preset.days * 86400000);
  return { from: from.toISOString(), to: to.toISOString() };
}

export default function Reports() {
  const [reportKey, setReportKey] = useState('audience');
  const [activeKey, setActiveKey] = useState('180d');
  const [customRange, setCustomRange] = useState(null);
  const [granularity, setGranularity] = useState('day');
  const [metric, setMetric] = useState('pageviews');

  const preset = PRESETS.find((p) => p.key === activeKey);
  const { from, to } = activeKey === 'custom' ? customRange : rangeForPreset(preset);
  const range = { from, to };

  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState([]);
  const [geoTotals, setGeoTotals] = useState([]);
  const [countries, setCountries] = useState([]);
  const [countryTrend, setCountryTrend] = useState({ labels: [], points: [] });
  const [devices, setDevices] = useState([]);
  const [referrers, setReferrers] = useState([]);
  const [referrerTrend, setReferrerTrend] = useState({ labels: [], points: [] });
  const [pages, setPages] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    setError(null);

    if (reportKey === 'audience') {
      Promise.all([api.summary(range), api.timeseries(range, granularity)])
        .then(([s, t]) => {
          setSummary(s);
          setSeries(t);
        })
        .catch((err) => setError(err.message));
    } else if (reportKey === 'geography') {
      Promise.all([
        api.geoTotals(range),
        api.breakdown('countries', range, 20, metric),
        api.breakdown('devices', range, 6, metric),
        api.dimensionTimeseries('countries', range, granularity, 5, metric),
      ])
        .then(([totals, c, d, trend]) => {
          setGeoTotals(totals);
          setCountries(c);
          setDevices(d);
          setCountryTrend(trend);
        })
        .catch((err) => setError(err.message));
    } else if (reportKey === 'sources') {
      Promise.all([
        api.breakdown('referrers', range, 20, metric),
        api.dimensionTimeseries('referrers', range, granularity, 5, metric),
      ])
        .then(([r, trend]) => {
          setReferrers(r);
          setReferrerTrend(trend);
        })
        .catch((err) => setError(err.message));
    } else if (reportKey === 'pages') {
      api.breakdown('pages', range, 50, metric).then(setPages).catch((err) => setError(err.message));
    }
  }, [reportKey, from, to, granularity, metric]);

  const showMetricToggle = reportKey !== 'audience';

  return (
    <div>
      <div className="report-nav">
        {REPORTS.map((r) => (
          <button key={r.key} className={reportKey === r.key ? 'active' : ''} onClick={() => setReportKey(r.key)}>
            {r.label}
          </button>
        ))}
      </div>

      <RangePicker
        activeKey={activeKey}
        customRange={customRange}
        onChange={(p) => setActiveKey(p.key)}
        onCustomApply={(r) => {
          setCustomRange(r);
          setActiveKey('custom');
        }}
      />

      {showMetricToggle && <MetricToggle value={metric} onChange={setMetric} />}

      {error && <div className="card">Error loading data: {error}</div>}

      {reportKey === 'audience' && (
        <>
          <StatTiles summary={summary} />
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Pageviews &amp; visits over time</h2>
              <GranularityPicker value={granularity} onChange={setGranularity} />
            </div>
            <TimeSeriesChart data={series} interval={granularity} />
            <p className="unavailable-note">
              Session duration and new-vs-returning users aren't tracked by Cloudflare Web Analytics, so they're not shown here.
            </p>
          </div>
        </>
      )}

      {reportKey === 'geography' && (
        <>
          <div className="report-grid">
            <div className="card">
              <h2>{METRIC_LABEL[metric]} by country</h2>
              <WorldMap rows={geoTotals} metric={metric} />
            </div>
            <div className="card">
              <h2>Device type</h2>
              <DeviceDonut rows={devices} metric={metric} />
            </div>
          </div>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Top 5 countries over time</h2>
              <GranularityPicker value={granularity} onChange={setGranularity} />
            </div>
            <MultiLineChart {...countryTrend} interval={granularity} metric={metric} />
          </div>
          <BreakdownTable title="Top countries" rows={countries} metric={metric} />
        </>
      )}

      {reportKey === 'sources' && (
        <>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>Top referrers over time</h2>
              <GranularityPicker value={granularity} onChange={setGranularity} />
            </div>
            <MultiLineChart {...referrerTrend} interval={granularity} metric={metric} />
          </div>
          <BreakdownTable title="Top referrers" rows={referrers} metric={metric} />
        </>
      )}

      {reportKey === 'pages' && <BreakdownTable title="Top pages" rows={pages} metric={metric} />}
    </div>
  );
}
