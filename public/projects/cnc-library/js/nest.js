// True-shape nesting on 2440 x 1220 sheets. Every part becomes a bitmap (8 mm cells, always a little bigger than the part), so parts
// go into each other's hollows and into big cut-outs. One stack of sheets for each thickness + finish of stock.
import { area, bounds, xf, minRect, pieceArea } from './geom.js';
export const SHEET = [2440, 1220], MARGIN = 10, CELL = 8;
const NX = Math.ceil((SHEET[0] - 2 * MARGIN) / CELL), NY = Math.ceil((SHEET[1] - 2 * MARGIN) / CELL), WD = Math.ceil(NY / 32) + 1;

function raster(g, grow) {      // columns of bits, origin at the piece's bounds minus `pad` cells
  const [x0, y0, x1, y1] = bounds(g[0]), pad = Math.ceil((grow + CELL * .71) / CELL), w = Math.ceil((x1 - x0) / CELL) + 2 * pad, h = Math.ceil((y1 - y0) / CELL) + 2 * pad, m = Array.from({ length: w }, () => new Uint8Array(h)), ox = x0 - pad * CELL, oy = y0 - pad * CELL;
  for (let i = 0; i < w; i++) { const X = ox + (i + .5) * CELL, ys = []; for (const r of g) for (let a = 0, n = r.length, b = n - 2; a < n; b = a, a += 2) if ((r[a] > X) !== (r[b] > X)) ys.push(r[a + 1] + (r[b + 1] - r[a + 1]) * (X - r[a]) / (r[b] - r[a])); ys.sort((p, q) => p - q);
    for (let k = 0; k + 1 < ys.length; k += 2) for (let j = Math.max(0, Math.floor((ys[k] - oy) / CELL)); j <= Math.min(h - 1, Math.floor((ys[k + 1] - oy) / CELL)); j++) m[i][j] = 1; }
  const R = grow + CELL * .71, rc = Math.ceil(R / CELL), seen = new Set();
  for (const r of g) for (let a = 0, n = r.length, b = n - 2; a < n; b = a, a += 2) { const L = Math.hypot(r[a] - r[b], r[a + 1] - r[b + 1]), k = Math.max(1, Math.ceil(L / (CELL / 2)));
    for (let t = 0; t <= k; t++) { const X = r[b] + (r[a] - r[b]) * t / k, Y = r[b + 1] + (r[a + 1] - r[b + 1]) * t / k, ci = Math.floor((X - ox) / CELL), cj = Math.floor((Y - oy) / CELL), key = Math.round((X - ox) / 2) * 1e5 + Math.round((Y - oy) / 2); if (seen.has(key)) continue; seen.add(key);
      for (let i = ci - rc; i <= ci + rc; i++) for (let j = cj - rc; j <= cj + rc; j++) if (i >= 0 && j >= 0 && i < w && j < h && Math.hypot(ox + (i + .5) * CELL - X, oy + (j + .5) * CELL - Y) <= R) m[i][j] = 1; } }
  return { m, w, h, pad };
}
const words = (col, off) => { const o = new Int32Array(WD); for (let j = 0; j < col.length; j++) if (col[j]) { const y = j + off; if (y >= 0 && y < NY) o[y >> 5] |= 1 << (y & 31); } return o; };

/** pieces: [{g: rings, t, ...}] -> {sheets: [{t, items: [{k, ang, dx, dy}], net, len}]}; turned part = rotate by ang (rad), then move. */
export function nest(pieces, { gap = 14, grain = false } = {}) {
  const out = [], byT = new Map(); pieces.forEach((p, k) => { const key = p.t + (p.s ? ' ' + p.s : ''); (byT.get(key) || byT.set(key, []).get(key)).push(k); });
  for (const key of [...byT.keys()].sort((a, b) => parseFloat(b) - parseFloat(a))) {
    const t = parseFloat(key), s0 = key.split(' ')[1] || '', ks = byT.get(key).map(k => ({ k, r: minRect(pieces[k].g[0]), a: Math.abs(area(pieces[k].g[0])) })).sort((p, q) => q.r.L * q.r.W - p.r.L * p.r.W), sheets = [], cache = new Map();
    for (const it of ks) {
      const g = pieces[it.k].g, sig = g.map(r => r.map((v, i) => Math.round((v - g[0][i & 1]) * 10)).join()).join('|');
      let V = cache.get(sig);
      if (!V) { V = []; for (const q of grain ? [0, 2] : [0, 1, 2, 3]) { const ang = -it.r.ang + q * Math.PI / 2, c = Math.cos(ang), s = Math.sin(ang), gg = g.map(r => xf(r, c, s, 0, 0)), b = bounds(gg[0]), W = b[2] - b[0], H = b[3] - b[1]; if (W > SHEET[0] - 2 * MARGIN + .5 || H > SHEET[1] - 2 * MARGIN + .5) continue; V.push({ ang, b, W, H, raw: raster(gg, 0), big: raster(gg, gap), shift: new Map() }); } cache.set(sig, V); }
      if (!V.length) { sheets.push({ t, occ: null, items: [{ k: it.k, ang: -it.r.ang, dx: 0, dy: 0, over: true }] }); continue; }
      let done = false;
      for (let si = 0; !done; si++) {
        if (si === sheets.length) sheets.push({ t, occ: Array.from({ length: NX }, () => new Int32Array(WD)), items: [] }); const S = sheets[si]; if (!S.occ) continue; let best = null;
        for (const v of V) {
          const mi = Math.floor((SHEET[0] - 2 * MARGIN - v.W + .5) / CELL), mj = Math.floor((SHEET[1] - 2 * MARGIN - v.H + .5) / CELL), R = v.raw;
          find: for (let i = 0; i <= mi; i++) { if (best && i + v.W / CELL >= best.score) break;
            for (let j = 0; j <= mj; j++) { let sh = v.shift.get(j); if (!sh) { sh = R.m.map(c => words(c, j - R.pad)); v.shift.set(j, sh); } let hit = false;
              for (let c = 0; c < R.w && !hit; c++) { const x = i + c - R.pad; if (x < 0 || x >= NX) continue; const o = S.occ[x], p = sh[c]; for (let w = 0; w < WD; w++) if (o[w] & p[w]) { hit = true; break; } }
              if (!hit) { best = { v, i, j, score: i + v.W / CELL }; break find; } } } }
        if (best) { const { v, i, j } = best, B = v.big, b = bounds(xf(g[0], Math.cos(v.ang), Math.sin(v.ang), 0, 0)); for (let c = 0; c < B.w; c++) { const x = i + c - B.pad; if (x < 0 || x >= NX) continue; const p = words(B.m[c], j - B.pad), o = S.occ[x]; for (let w = 0; w < WD; w++) o[w] |= p[w]; }
          S.items.push({ k: it.k, ang: v.ang, dx: MARGIN + i * CELL - b[0], dy: MARGIN + j * CELL - b[1], x1: MARGIN + i * CELL + v.W }); done = true; }
      }
    }
    for (const s of sheets) out.push({ t, ...(s0 ? { s: s0 } : {}), items: s.items, net: s.items.reduce((a, i) => a + pieceArea(pieces[i.k].g), 0), len: Math.max(...s.items.map(i => i.x1 || 0)) });
  }
  return { sheets: out };
}
/** Pieces list of a design: one entry for each separate cut piece. */
export function pieceList(parts) {
  const L = []; parts.forEach((p, pi) => { if (p.ghost) return; p.g.forEach((g, gi) => L.push({ g, t: p.t, b: p.b || 6.35, part: pi, gi, s: p.s || '', name: p.g.length > 1 ? `${p.n} ${gi + 1}` : p.n, c: p.c, edge: p.edge, edgeR: p.edgeR })); });
  L.forEach((q, i) => q.no = i + 1); return L;
}
export const placed = (g, it) => { const c = Math.cos(it.ang), s = Math.sin(it.ang); return g.map(r => xf(r, c, s, it.dx, it.dy)); };
