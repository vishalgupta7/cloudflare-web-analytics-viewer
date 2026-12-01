import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { niceTicks } from '../niceTicks.js';

function formatBucket(bucket, interval) {
  if (!bucket) return '';
  if (interval === 'hour') return bucket.slice(11, 16) + ':00';
  return bucket.slice(5, 10); // MM-DD
}

function TooltipCard({ active, payload, label, interval }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tooltip">
      <div style={{ marginBottom: 4, color: 'var(--text-secondary)' }}>{formatBucket(label, interval)}</div>
      {payload.map((p) => (
        <div key={p.dataKey}>
          <span className="dot" style={{ background: p.color }} />
          {p.name}: {new Intl.NumberFormat('en-US').format(p.value)}
        </div>
      ))}
    </div>
  );
}

export default function TimeSeriesChart({ data, interval }) {
  const ticks = useMemo(() => {
    const max = Math.max(0, ...(data || []).flatMap((row) => [row.pageviews || 0, row.visits || 0]));
    return niceTicks(max);
  }, [data]);

  if (!data?.length) return <div className="empty-state">No data for this range yet.</div>;

  return (
    <ResponsiveContainer width="100%" height={260}>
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
        <Line type="monotone" dataKey="pageviews" name="Pageviews" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="visits" name="Visits" stroke="var(--series-2)" strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
