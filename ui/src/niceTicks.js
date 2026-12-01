// Recharts' own "nice tick" generator produces overlapping/out-of-order
// labels for some domains (confirmed on both single- and multi-series
// charts here) -- compute our own monotonic tick set instead of trusting it.
export function niceTicks(max, count = 5) {
  if (!max || max <= 0) return [0, 1];
  const roughStep = max / (count - 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;
  const niceNormalized = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const step = niceNormalized * magnitude;
  const niceMax = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= niceMax + step / 2; v += step) ticks.push(Math.round(v));
  return ticks;
}
