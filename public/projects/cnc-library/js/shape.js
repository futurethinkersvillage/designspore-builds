// One place that applies the choices (pattern, edge profile, sheet thickness, bit) to a part list. The 3D model, the pictures and the cut files all come from its result.
//   sel = { deco: {group: motif}, edge: 'r3' | 'r6' | 'c3' | '', bit: 6.35, t: {'18.0': 17.6} }
//   V = data/v/<id>.json (patterns), F = <id>.f (moves for thickness and bit, read from the generators)
export const MOTIFS = { plain: 'Plain', diamond: 'Diamond', fret: 'Fretwork', kumiko: 'Kumiko', wave: 'Wave', arch: 'Arch', topo: 'Topo', sun: 'Sunrise', cane: 'Cane', heart: 'Hearts', slat: 'Slats' };
export const EDGES = { '': 'Square', r3: 'Round 3 mm', r6: 'Round 6 mm', c3: 'Chamfer 3 mm' };
const doubled = (n, dup) => { const I = []; let k = -1; const D = new Set(dup); for (let i = 0; i < n + dup.length; i++) { if (!D.has(i)) k++; I.push(k); } return I; };
function run(d, runs, f) { for (const r of runs) { const [k, c] = r; for (let i = 0; i < c; i++) { const j = r.length === 4 ? 2 : 2 + 2 * i; d[2 * (k + i)] += r[j] * f; d[2 * (k + i) + 1] += r[j + 1] * f; } } }
/** Takes out steps of less than 0.05 mm that go back on a straight edge. */
function straight(r) { let n = r.length / 2; for (let i = 0; i < n && n > 4; i++) { const a = 2 * ((i + n - 1) % n), b = 2 * i, c = 2 * ((i + 1) % n), ux = r[b] - r[a], uy = r[b + 1] - r[a + 1], vx = r[c] - r[b], vy = r[c + 1] - r[b + 1], u = Math.hypot(ux, uy), v = Math.hypot(vx, vy); if (Math.min(u, v) < .05 && ux * vx + uy * vy < 0 && Math.abs(ux * vy - uy * vx) < .02 * u * v) { r.splice(b, 2); n--; i = Math.max(-1, i - 2); } } return r; }
/** Outline moved by [[entry, mm], ...]; entry = [piece, ring, runs, doubled points]. */
function moveRing(r, L) {
  const n = r.length / 2, dup = L.find(([e]) => e[3]), I = dup ? doubled(n, dup[0][3]) : null, d = new Float64Array(2 * n); for (const [e, f] of L) if (!e[3]) run(d, e[2], f); if (!I) return straight(r.map((v, i) => Math.round((v + d[i]) * 1000) / 1000));
  const o = new Float64Array(2 * I.length); I.forEach((k, i) => { o[2 * i] = r[2 * k] + d[2 * k]; o[2 * i + 1] = r[2 * k + 1] + d[2 * k + 1]; }); run(o, dup[0][2], dup[1]); const out = [];
  for (let i = 0; i < o.length; i += 2) { const m = out.length; if (!m || Math.hypot(o[i] - out[m - 2], o[i + 1] - out[m - 1]) > .002) out.push(Math.round(o[i] * 1000) / 1000, Math.round(o[i + 1] * 1000) / 1000); } return straight(out);
}
export const cutRings = (V, k) => { const a = V.cuts[k], o = []; for (let i = 0; i < a.length; i += 3) o.push(V.shapes[a[i]].map((v, j) => Math.round((v + a[i + 1 + (j & 1)]) * 10) / 10)); return o; };
export const custom = s => !!(s.edge || (s.bit && s.bit !== 6.35) || Object.keys(s.t || {}).length || Object.values(s.deco || {}).some(Boolean));
export function compose(parts, V, F, s) {
  let P = parts.map(p => ({ ...p })); const bit = s.bit || 6.35, T = Object.entries(s.t || {}).filter(([k, v]) => Math.abs(v - k) > 1e-6);
  if (bit !== 6.35 || T.length) {
    const G = bit !== 6.35 ? F.geo[bit.toFixed(1)] : null; if (bit !== 6.35 && !G) throw Error(`This piece was not tested with a ${bit} mm bit`);
    for (const [t, v] of T) if (!F.t[t] || v < F.t[t][0] - 1e-6 || v > F.t[t][1] + 1e-6) throw Error(`${v} mm is outside the tested range`);
    P.forEach((p, i) => { if (G) { if (G.g[i]) p.g = G.g[i]; if (!p.ghost) p.b = G.b[i] || bit; }
      const L = T.map(([t, v]) => { const f = v - t, get = M => { const x = M?.[t]; return x && (x.length === 1 ? x[0] : x[f < 0 ? 0 : 1])?.[i]; }; return [G && G.g[i] ? get(G.move) : get(F.move), f]; }).filter(x => x[0]);
      if (L.length) { p.o = p.o.map((x, k) => x + L.reduce((a, [m, f]) => a + m[0][k] * f, 0)); p.g = p.g.map((g, gi) => g.map((r, ri) => { const E = L.flatMap(([m, f]) => m[1].filter(e => e[0] === gi && e[1] === ri).map(e => [e, f])); return E.length ? moveRing(r, E) : r; })); }
      const nt = T.find(([t]) => Math.abs(+t - p.t) < .001); if (nt) p.t = +nt[1]; });
  }
  for (const g of V?.groups || []) { const m = s.deco?.[g.key]; if (!m || !g.opts[m]) continue; g.idx.forEach((i, j) => { const r = P[i].g[0]; P[i].g = [[r[0], ...g.keep[j].map(k => r[k + 1]), ...cutRings(V, g.opts[m][j])]]; }); }
  if (s.edge && V) for (const i of V.edge) { P[i].edge = s.edge[0] === 'c' ? 'chamfer' : 'round'; P[i].edgeR = P[i].t < 15 ? 3 : +s.edge.slice(1); }
  return P;
}
