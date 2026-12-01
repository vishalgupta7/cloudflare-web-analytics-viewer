import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { niceTicks } from '../niceTicks.js';

// Fixed categorical order (never cycled) -- matches the validated default palette.
const SERIES_COLORS = [
  'var(--series-1)', // blue
  'var(--series-2)', // orange
  'var(--series-3)', // aqua
  '#f2a600', // yellow
  '#ee7fac', // magenta
  '#008a17', // green
  '#6a4ce2', // violet
  '#ec4647', // red
];

function formatBucket(bucket, interval) {
  if (!bucket) return '';
  if (interval === 'hour') return bucket.slice(11, 16);
  if (interval === 'month') return bucket.slice(0, 7);
  return bucket.slice(5, 10);
}

function pivot(labels, points, metric) {
  const byBucket = new Map();
  for (const p of points || []) {
    if (!byBucket.has(p.bucket)) byBucket.set(p.bucket, { bucket: p.bucket });
    byBucket.get(p.bucket)[p.label] = p[metric];
  }
  return [...byBucket.values()].sort((a, b) => (a.bucket < b.bucket ? -1 : 1));
}

function TooltipCard({ active, payload, label, interval }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tooltip">
      <div style={{ marginBottom: 4, color: 'var(--text-secondary)' }}>{formatBucket(label, interval)}</div>
      {payload.map((p) => (
        <div key={p.dataKey}>
          <span className="dot" style={{ background: p.color }} />
          {p.name}: {new Intl.NumberFormat('en-US').format(p.value || 0)}
        </div>
      ))}
    </div>
  );
}

export default function MultiLineChart({ labels, points, interval, labelFormatter, metric = 'pageviews' }) {
  const data = useMemo(() => pivot(labels, points, metric), [labels, points, metric]);
  const ticks = useMemo(() => {
    const max = Math.max(0, ...data.flatMap((row) => labels.map((l) => row[l] || 0)));
    return niceTicks(max);
  }, [data, labels]);

  if (!labels?.length) return <div className="empty-state">No data for this range yet.</div>;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--gridline)" vertical={false} />
        <XAxis
          dataKey="bucket"
          tickFormatter={(b) => formatBucket(b, interval)}
          stroke="var(--baseline)"
          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
          minTickGap={24}
        />
        <YAxis
          stroke="var(--baseline)"
          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
          width={56}
          domain={[0, ticks[ticks.length - 1]]}
          ticks={ticks}
        />
        <Tooltip content={<TooltipCard interval={interval} />} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
        {labels.map((label, i) => (
          <Line
            key={label}
            type="monotone"
            dataKey={label}
            name={labelFormatter ? labelFormatter(label) : label}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
