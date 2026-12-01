function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(n || 0);
}

export default function BreakdownTable({ title, rows, metric = 'pageviews', unavailable }) {
  if (unavailable) {
    return (
      <div className="card">
        <h2>{title}</h2>
        <p className="unavailable-note">
          Not available from Cloudflare's Web Analytics API for this site yet.
        </p>
      </div>
    );
  }

  if (!rows?.length) {
    return (
      <div className="card">
        <h2>{title}</h2>
        <div className="empty-state">No data for this range yet.</div>
      </div>
    );
  }

  const max = Math.max(...rows.map((r) => r[metric] || 0), 1);

  return (
    <div className="card">
      <h2>{title}</h2>
      <table className="breakdown-table">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="label-cell" title={r.label}>{r.label}</td>
              <td className="bar-cell">
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${Math.max((r[metric] / max) * 100, 2)}%` }} />
                </div>
              </td>
              <td className="count-cell">{formatNumber(r[metric])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
