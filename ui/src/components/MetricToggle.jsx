const OPTIONS = [
  { key: 'pageviews', label: 'Pageviews' },
  { key: 'visits', label: 'Visits (users)' },
];

export default function MetricToggle({ value, onChange }) {
  return (
    <div className="granularity-row">
      {OPTIONS.map((o) => (
        <button key={o.key} className={value === o.key ? 'active' : ''} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
