import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const SLOT_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', '#f2a600'];

function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(n || 0);
}

function renderLabel({ label, percent }) {
  return `${label} ${(percent * 100).toFixed(0)}%`;
}

export default function DeviceDonut({ rows, metric = 'pageviews' }) {
  if (!rows?.length) return <div className="empty-state">No data for this range yet.</div>;

  const total = rows.reduce((sum, r) => sum + (r[metric] || 0), 0);
  const data = rows.map((r) => ({ ...r, percent: total ? r[metric] / total : 0 }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey={metric}
          nameKey="label"
          innerRadius={60}
          outerRadius={95}
          paddingAngle={2}
          label={renderLabel}
          labelLine={false}
        >
          {data.map((entry, i) => (
            <Cell key={entry.label} fill={SLOT_COLORS[i % SLOT_COLORS.length]} stroke="var(--surface-1)" strokeWidth={2} />
          ))}
        </Pie>
        <Tooltip formatter={(value) => formatNumber(value)} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
