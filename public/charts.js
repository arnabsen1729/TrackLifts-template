// Small single-series charts. pts: [{ label, v, tip }], v may be null for a gap.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const nice = v => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= v); };

export function chart(pts, { bars, goal, title, fmt = v => v }) {
  const W = 340, H = 170, L = 52, R = 12, T = 14, B = 24, vals = pts.filter(p => p.v !== null).map(p => p.v);
  let lo = bars ? 0 : Math.min(...vals), hi = Math.max(...vals, goal || 0);
  const step = nice((hi - lo) / 2 || Math.abs(hi) / 10 || 1);
  lo = bars ? 0 : Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi += step;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B), slot = (W - L - R) / pts.length, x = i => L + slot * (i + .5);
  let s = '';
  for (let v = lo; v <= hi + step / 9; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmt(+v.toFixed(2)))}</text>`;
  const live = pts.map((p, i) => ({ ...p, i })).filter(p => p.v !== null);
  if (bars) { const w = Math.min(32, slot - 4);
    for (const p of live) if (p.v > 0) { const t = y(p.v), r = Math.min(4, y(0) - t); s += `<path d="M${x(p.i) - w / 2} ${y(0)}V${t + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z" fill="${p === live.at(-1) ? 'var(--lime)' : 'var(--past)'}" stroke="${p === live.at(-1) ? 'var(--lime-edge)' : 'none'}" stroke-width="2"/>`; }
  } else s += `<polyline fill="none" stroke="var(--past)" stroke-width="4" points="${live.map(p => x(p.i) + ',' + y(p.v)).join(' ')}"/>` + live.map(p => { const r = p === live.at(-1) ? 7 : 4; return `<rect x="${x(p.i) - r}" y="${y(p.v) - r}" width="${2 * r}" height="${2 * r}" fill="${p === live.at(-1) ? 'var(--lime)' : 'var(--past)'}" stroke="${p === live.at(-1) ? 'var(--lime-edge)' : 'none'}" stroke-width="2"/>`; }).join('');
  if (goal) s += `<line x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--ink)" stroke-dasharray="5 4"/>`;
  const every = Math.ceil(pts.length / 5);
  pts.forEach((p, i) => { if ((pts.length - 1 - i) % every === 0) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === pts.length - 1 && pts.length > 1 ? 'end' : 'middle'}" ${i === pts.length - 1 && pts.length > 1 ? `dx="${Math.min(slot / 2, 14)}"` : ''}>${esc(p.label)}</text>`; });
  live.forEach(p => { s += `<rect x="${x(p.i) - slot / 2}" y="0" width="${slot}" height="${H}" fill="transparent" data-tip="${esc(p.tip)}"/>`; });
  const last = live.at(-1);
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}. Latest: ${esc(last.tip)}">${s}</svg><p class="tip">${esc(last.tip)}</p>
    <details><summary>Show as a table</summary><table class="data">${live.slice().reverse().map(p => `<tr><td>${esc(p.tip)}</td></tr>`).join('')}</table></details></div>`;
}
