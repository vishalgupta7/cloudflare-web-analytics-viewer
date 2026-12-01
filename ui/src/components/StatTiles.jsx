function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(n || 0);
}

export default function StatTiles({ summary }) {
  const tiles = [
    { label: 'Pageviews', value: summary?.pageviews },
    { label: 'Visits', value: summary?.visits },
    { label: 'Countries', value: summary?.countries },
    { label: 'Pages', value: summary?.pages },
  ];

  return (
    <div className="stat-tiles">
      {tiles.map((t) => (
        <div className="stat-tile" key={t.label}>
          <div className="label">{t.label}</div>
          <div className="value">{formatNumber(t.value)}</div>
        </div>
      ))}
    </div>
  );
}
