import { useEffect, useState } from 'react';
import { api } from '../api.js';
import RangePicker, { PRESETS } from './RangePicker.jsx';
import MetricToggle from './MetricToggle.jsx';
import StatTiles from './StatTiles.jsx';
import TimeSeriesChart from './TimeSeriesChart.jsx';
import BreakdownTable from './BreakdownTable.jsx';

function rangeForPreset(preset) {
  const to = new Date();
  const from = new Date(to.getTime() - preset.days * 86400000);
  return { from: from.toISOString(), to: to.toISOString(), interval: preset.interval };
}

export default function Dashboard({ browserOsAvailable }) {
  const [activeKey, setActiveKey] = useState('7d');
  const [customRange, setCustomRange] = useState(null);
  const [metric, setMetric] = useState('pageviews');

  const preset = PRESETS.find((p) => p.key === activeKey);
  const { from, to, interval } = activeKey === 'custom' ? customRange : rangeForPreset(preset);

  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState([]);
  const [breakdowns, setBreakdowns] = useState({});
  const [error, setError] = useState(null);

  useEffect(() => {
    const range = { from, to };
    setError(null);

    Promise.all([
      api.summary(range),
      api.timeseries(range, interval),
      api.breakdown('countries', range, 10, metric),
      api.breakdown('pages', range, 10, metric),
      api.breakdown('devices', range, 6, metric),
      api.breakdown('referrers', range, 10, metric),
      api.breakdown('hosts', range, 8, metric),
      api.breakdown('browsers', range, 8, metric),
      api.breakdown('os', range, 8, metric),
      api.breakdown('browserVersions', range, 8, metric),
      api.breakdown('osVersions', range, 8, metric),
      api.breakdown('browserEngines', range, 6, metric),
      api.breakdown('navigationTypes', range, 6, metric),
    ])
      .then(([summary, timeseries, countries, pages, devices, referrers, hosts, browsers, os, browserVersions, osVersions, browserEngines, navigationTypes]) => {
        setSummary(summary);
        setSeries(timeseries);
        setBreakdowns({ countries, pages, devices, referrers, hosts, browsers, os, browserVersions, osVersions, browserEngines, navigationTypes });
      })
      .catch((err) => setError(err.message));
  }, [from, to, interval, metric]);

  return (
    <div>
      {error && <div className="card">Error loading data: {error}</div>}

      <RangePicker
        activeKey={activeKey}
        customRange={customRange}
        onChange={(p) => setActiveKey(p.key)}
        onCustomApply={(range) => {
          setCustomRange(range);
          setActiveKey('custom');
        }}
      />

      <MetricToggle value={metric} onChange={setMetric} />

      <StatTiles summary={summary} />

      <div className="card">
        <h2>Pageviews &amp; visits</h2>
        <TimeSeriesChart data={series} interval={interval} />
      </div>

      <div className="breakdown-grid">
        <BreakdownTable title="Top countries" rows={breakdowns.countries} metric={metric} />
        <BreakdownTable title="Top pages" rows={breakdowns.pages} metric={metric} />
        <BreakdownTable title="Devices" rows={breakdowns.devices} metric={metric} />
        <BreakdownTable title="Top referrers" rows={breakdowns.referrers} metric={metric} />
        <BreakdownTable title="Hosts" rows={breakdowns.hosts} metric={metric} />
        <BreakdownTable title="Browsers" rows={breakdowns.browsers} metric={metric} unavailable={!browserOsAvailable} />
        <BreakdownTable title="Operating systems" rows={breakdowns.os} metric={metric} unavailable={!browserOsAvailable} />
        <BreakdownTable title="Browser versions" rows={breakdowns.browserVersions} metric={metric} unavailable={!browserOsAvailable} />
        <BreakdownTable title="OS versions" rows={breakdowns.osVersions} metric={metric} unavailable={!browserOsAvailable} />
        <BreakdownTable title="Browser engines" rows={breakdowns.browserEngines} metric={metric} unavailable={!browserOsAvailable} />
        <BreakdownTable title="Navigation types" rows={breakdowns.navigationTypes} metric={metric} unavailable={!browserOsAvailable} />
      </div>
    </div>
  );
}
