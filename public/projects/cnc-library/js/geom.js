// Small 2D helpers on flat rings [x0,y0,x1,y1,...]. No dependencies: used in the browser and in Node.
export const area = r => { let a = 0; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a / 2; };
export const pieceArea = g => Math.abs(area(g[0])) - g.slice(1).reduce((s, r) => s + Math.abs(area(r)), 0);
export const bounds = r => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };
export const xf = (r, c, s, dx, dy) => { const o = new Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = r[i] * c - r[i + 1] * s + dx; o[i + 1] = r[i] * s + r[i + 1] * c + dy; } return o; };
export function hull(r) {
  const p = []; for (let i = 0; i < r.length; i += 2) p.push([r[i], r[i + 1]]); p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = q => { const h = []; for (const x of q) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
/** Smallest rectangle round a ring: {ang (rad): turning by -ang lays the long side along X, L, W}. */
export function minRect(r) {
  const h = hull(r); let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length]; let t = Math.atan2(b[1] - a[1], b[0] - a[0]); const c = Math.cos(-t), s = Math.sin(-t); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of h) { const X = x * c - y * s, Y = x * s + y * c; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
    let L = x1 - x0, W = y1 - y0; if (L < W - 1e-6) { [L, W] = [W, L]; t += Math.PI / 2; }
    if (!best || L * W < best.L * best.W - 0.5) best = { ang: t, L, W };
  }
  while (best.ang > Math.PI / 2 - 1e-9) best.ang -= Math.PI; while (best.ang < -Math.PI / 2 + 1e-9) best.ang += Math.PI; return best;
}
export function inside(g, x, y) { let k = false; for (const r of g) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) k = !k; return k; }
export function edgeDist(g, x, y) { let m = 1e18; for (const r of g) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const ax = r[j], ay = r[j + 1], dx = r[i] - ax, dy = r[i + 1] - ay, L = dx * dx + dy * dy; let t = L ? ((x - ax) * dx + (y - ay) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - ax - t * dx, ey = y - ay - t * dy, q = ex * ex + ey * ey; if (q < m) m = q; } return Math.sqrt(m); }
/** Point deep inside a piece (for its label) and the free radius there. */
export function pole(g) {
  const [a, b, c, d] = bounds(g[0]); let best = [0, 0, -1]; const N = 14;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = a + (c - a) * (i + .5) / N, y = b + (d - b) * (j + .5) / N; if (inside(g, x, y)) { const q = edgeDist(g, x, y); if (q > best[2]) best = [x, y, q]; } }
  if (best[2] < 0) { const r = g[0]; best = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 1]; }
  let s = Math.max(c - a, d - b) / N; for (let k = 0; k < 8; k++, s /= 1.7) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = best[0] + u * s, y = best[1] + v * s; if (inside(g, x, y)) { const q = edgeDist(g, x, y); if (q > best[2]) best = [x, y, q]; } }
  return best;
}
