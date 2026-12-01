import { useState } from 'react';

export const PRESETS = [
  { key: '1d', label: 'Today', days: 1, interval: 'hour' },
  { key: '7d', label: '7 days', days: 7, interval: 'day' },
  { key: '30d', label: '30 days', days: 30, interval: 'day' },
  { key: '90d', label: '90 days', days: 90, interval: 'day' },
  { key: '180d', label: '6 months', days: 180, interval: 'day' },
];

function toDateInputValue(date) {
  return date.toISOString().slice(0, 10);
}

export default function RangePicker({ activeKey, customRange, onChange, onCustomApply }) {
  const [open, setOpen] = useState(false);
  const [fromDate, setFromDate] = useState(() =>
    toDateInputValue(customRange ? new Date(customRange.from) : new Date(Date.now() - 7 * 86400000))
  );
  const [toDate, setToDate] = useState(() =>
    toDateInputValue(customRange ? new Date(customRange.to) : new Date())
  );

  function handleCustomClick() {
    setOpen((o) => !o);
  }

  function handleApply(e) {
    e.preventDefault();
    if (!fromDate || !toDate) return;
    const from = new Date(`${fromDate}T00:00:00.000Z`);
    // end of the selected "to" day, inclusive
    const to = new Date(`${toDate}T23:59:59.999Z`);
    if (from >= to) return;

    const spanDays = (to - from) / 86400000;
    const interval = spanDays <= 2 ? 'hour' : 'day';
    onCustomApply({ from: from.toISOString(), to: to.toISOString(), interval });
    setOpen(false);
  }

  return (
    <div>
      <div className="range-row">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            className={activeKey === p.key ? 'active' : ''}
            onClick={() => onChange(p)}
          >
            {p.label}
          </button>
        ))}
        <button className={activeKey === 'custom' ? 'active' : ''} onClick={handleCustomClick}>
          {activeKey === 'custom' && customRange
            ? `${customRange.from.slice(0, 10)} – ${customRange.to.slice(0, 10)}`
            : 'Custom…'}
        </button>
      </div>

      {open && (
        <form className="custom-range-row" onSubmit={handleApply}>
          <label>
            From
            <input type="date" value={fromDate} max={toDate} onChange={(e) => setFromDate(e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={toDate} min={fromDate} max={toDateInputValue(new Date())} onChange={(e) => setToDate(e.target.value)} />
          </label>
          <button type="submit">Apply</button>
        </form>
      )}
    </div>
  );
}
