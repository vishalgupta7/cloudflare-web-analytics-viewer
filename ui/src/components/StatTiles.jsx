function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(n || 0);
}

function delta(current, previous) {
  current = current || 0;
  previous = previous || 0;
  if (previous === 0 && current === 0) return null;
  if (previous === 0) return { direction: 'up', text: 'New' };
  const pct = ((current - previous) / previous) * 100;
  if (Math.round(pct) === 0) return { direction: 'flat', text: '0%' };
  const direction = pct > 0 ? 'up' : 'down';
  const text = `${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`;
  return { direction, text };
}

const ARROW = { up: '▲', down: '▼', flat: '–' };

export default function StatTiles({ summary }) {
  const prev = summary?.previous;
  const tiles = [
    { label: 'Pageviews', value: summary?.pageviews, prevValue: prev?.pageviews },
    { label: 'Visits', value: summary?.visits, prevValue: prev?.visits },
    { label: 'Countries', value: summary?.countries, prevValue: prev?.countries },
    { label: 'Pages', value: summary?.pages, prevValue: prev?.pages },
  ];

  return (
    <div className="stat-tiles">
      {tiles.map((t) => {
        const d = prev ? delta(t.value, t.prevValue) : null;
        return (
          <div className="stat-tile" key={t.label}>
            <div className="label">{t.label}</div>
            <div className="value">{formatNumber(t.value)}</div>
            {d && (
              <div
                className={`delta delta-${d.direction}`}
                title={`Previous period: ${formatNumber(t.prevValue)}`}
              >
                <span aria-hidden="true">{ARROW[d.direction]}</span> {d.text}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
