import { useEffect, useRef, useState } from 'react';

// Sequential blue, light -> dark (reference palette, steps 100-700).
const STEPS = [
  '#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1',
  '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e',
];

let svgTextPromise = null;
let namesPromise = null;

function loadSvg() {
  if (!svgTextPromise) svgTextPromise = fetch('/world-map.svg').then((r) => r.text());
  return svgTextPromise;
}

function loadNames() {
  if (!namesPromise) namesPromise = fetch('/country-names.json').then((r) => r.json());
  return namesPromise;
}

function colorFor(value, max) {
  if (!value || !max) return null;
  const t = Math.log1p(value) / Math.log1p(max);
  const idx = Math.min(STEPS.length - 1, Math.max(0, Math.round(t * (STEPS.length - 1))));
  return STEPS[idx];
}

export default function WorldMap({ rows, metric = 'pageviews' }) {
  const containerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [names, setNames] = useState({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadSvg(), loadNames()]).then(([svg, nameMap]) => {
      if (cancelled || !containerRef.current) return;
      containerRef.current.innerHTML = svg;
      setNames(nameMap);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || !containerRef.current) return;
    const root = containerRef.current;

    const world = root.querySelector('#World');
    if (world) world.style.fill = 'var(--surface-1)';
    const ocean = root.querySelector('#Ocean');
    if (ocean) ocean.style.fill = 'var(--page-plane)';

    const byCode = new Map((rows || []).map((r) => [r.code, r]));
    const max = Math.max(...(rows || []).map((r) => r[metric] || 0), 1);

    root.querySelectorAll('g[id]').forEach((group) => {
      const code = group.id;
      if (code === 'World' || code === 'Ocean') return;
      const entry = byCode.get(code);
      const color = entry ? colorFor(entry[metric], max) : null;
      const fill = color || 'var(--gridline)';
      group.querySelectorAll('path').forEach((p) => {
        p.style.fill = fill;
      });

      const name = names[code] || code;
      let title = group.querySelector('title');
      if (!title) {
        title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        group.prepend(title);
      }
      title.textContent = entry
        ? `${name}: ${new Intl.NumberFormat('en-US').format(entry[metric])} ${metric}`
        : `${name}: no data`;
    });
  }, [ready, rows, names, metric]);

  const max = Math.max(...(rows || []).map((r) => r[metric] || 0), 1);

  return (
    <div>
      <div ref={containerRef} className="world-map" />
      <div className="map-legend">
        <span>0</span>
        <div className="map-legend-ramp">
          {STEPS.map((hex) => (
            <span key={hex} style={{ background: hex }} />
          ))}
        </div>
        <span>{new Intl.NumberFormat('en-US').format(max)} {metric}</span>
      </div>
    </div>
  );
}
