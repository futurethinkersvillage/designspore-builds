// Cut files from the same part list as the 3D model: DXF (R12 polylines, mm), SVG (mm, LightBurn / MillMage colours), CSV cut list.
import { placed, SHEET, pieceList } from './nest.js';
import { pole, minRect, pieceArea, bounds } from './geom.js';
export const LAYERS = { OUTSIDE: { dxf: 7, svg: '#000000', what: 'profile cut, bit outside the line' }, INSIDE: { dxf: 5, svg: '#0000FF', what: 'holes, slots and mortises, bit inside the line' }, ROUNDOVER: { dxf: 3, svg: '#00E000', what: 'edge profile: follow the edge with the named edge bit, after the cut' }, LABELS: { dxf: 1, svg: '#FF0000', what: 'part numbers: pen or V-bit 0.3 mm deep, or switch off' }, SHEET: { dxf: 8, svg: '#F36926', what: 'sheet outline, do not cut' } };
// single-line letters on a 4 x 6 grid
const F = { 0: '1050 5446 4105 1610 1501', 1: '1530 3036 1050', 2: '0516 1636 3645 4544 4400 0040', 3: '0516 1636 3645 4544 4433 3313 3342 4241 4130 3010 1001', 4: '3036 3602 0242', 5: '4606 0603 0333 3342 4241 4130 3010 1001', 6: '3616 1605 0501 0110 1030 3041 4142 4233 3303', 7: '0646 4610', 8: '1333 3344 4445 4536 3616 1605 0504 0413 1302 0201 0110 1030 3041 4142 4233', 9: '4313 1304 0405 0516 1636 3645 4541 4130 3010', A: '0004 0426 2644 4440 0242', B: '0006 0636 3645 4544 4433 3303 3342 4241 4130 3000', C: '4536 3616 1605 0501 0110 1030 3041', D: '0006 0626 2644 4442 4220 2000', E: '4606 0600 0040 0333', F: '4606 0600 0333', G: '4536 3616 1605 0501 0110 1040 4043 4323', H: '0006 4046 0343', I: '2026', J: '3631 3120 2010 1001', K: '0006 4602 1340', L: '0600 0040', M: '0006 0623 2346 4640', N: '0006 0640 4046', O: '1605 0501 0110 1030 3041 4145 4536 3616', P: '0006 0636 3645 4544 4433 3303', Q: '1605 0501 0110 1030 3041 4145 4536 3616 2240', R: '0006 0636 3645 4544 4433 3303 2340', S: '4536 3616 1605 0504 0413 1333 3342 4241 4130 3010 1001', T: '0646 2620', U: '0601 0110 1030 3041 4146', V: '0620 2046', W: '0610 1023 2330 3046', X: '0046 0640', Y: '0623 2346 2320', Z: '0646 4600 0040', '-': '0343', '.': '2021' };
F[0] = '1605 0501 0110 1030 3041 4145 4536 3616';
/** Text as line strokes, centred on (x, y), h high. */
export function strokes(s, x, y, h) { const k = h / 6, w = 5.5 * k, x0 = x - (s.length * w - 1.5 * k) / 2, out = []; [...s.toUpperCase()].forEach((ch, i) => { for (const q of (F[ch] || '').split(' ').filter(Boolean)) out.push([x0 + i * w + +q[0] * k, y + (+q[1] - 3) * k, x0 + i * w + +q[2] * k, y + (+q[3] - 3) * k]); }); return out; }
export function labelFor(q, g) { const [x, y, r] = pole(g), s = String(q.no), h = Math.min(28, r * 1.1); return h < 5 ? [] : strokes(s, x, y, h); }

const n3 = v => (Math.round(v * 1000) / 1000).toString(), n2 = v => (Math.round(v * 100) / 100).toString();
const dxfPoly = (r, layer, closed = true) => { const a = ['0', 'POLYLINE', '8', layer, '66', '1', '10', '0', '20', '0', '30', '0', '70', closed ? '1' : '0']; for (let i = 0; i < r.length; i += 2) a.push('0', 'VERTEX', '8', layer, '10', n3(r[i]), '20', n3(r[i + 1]), '30', '0'); a.push('0', 'SEQEND', '8', layer); return a.join('\n'); };
export function sheetGeometry(L, s) { return s.items.map(it => { const q = L[it.k], g = placed(q.g, it); return { q, g, it, label: labelFor(q, g), round: q.edge ? [g[0]] : [] }; }); }
export function dxf(L, s, { labels = true } = {}) {
  const b = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '9', '$MEASUREMENT', '70', '1', '9', '$EXTMIN', '10', '0', '20', '0', '30', '0', '9', '$EXTMAX', '10', SHEET[0], '20', SHEET[1], '30', '0', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0', '0', 'ENDTAB', '0', 'TABLE', '2', 'LAYER', '70', Object.keys(LAYERS).length];
  for (const [k, v] of Object.entries(LAYERS)) b.push('0', 'LAYER', '2', k, '70', '0', '62', v.dxf, '6', 'CONTINUOUS'); b.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  const e = [dxfPoly([0, 0, SHEET[0], 0, SHEET[0], SHEET[1], 0, SHEET[1]], 'SHEET')];
  for (const { g, label, round } of sheetGeometry(L, s)) { g.forEach((r, i) => e.push(dxfPoly(r, i ? 'INSIDE' : 'OUTSIDE'))); round.forEach(r => e.push(dxfPoly(r, 'ROUNDOVER'))); if (labels) label.forEach(l => e.push(dxfPoly(l, 'LABELS', false))); }
  return b.concat(e, ['0', 'ENDSEC', '0', 'EOF', '']).join('\n');
}
const path = (r, z = true) => { let d = 'M'; for (let i = 0; i < r.length; i += 2) d += (i ? 'L' : '') + n2(r[i]) + ' ' + n2(SHEET[1] - r[i + 1]); return d + (z ? 'Z' : ''); };
export function svg(L, s, { labels = true } = {}) {
  const G = sheetGeometry(L, s), P = (k, d) => `<g id="${k}" fill="none" stroke="${LAYERS[k].svg}" stroke-width="0.25">${d}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET[0]}mm" height="${SHEET[1]}mm" viewBox="0 0 ${SHEET[0]} ${SHEET[1]}">` + P('SHEET', `<path d="${path([0, 0, SHEET[0], 0, SHEET[0], SHEET[1], 0, SHEET[1]])}"/>`) + P('OUTSIDE', G.map(o => `<path d="${path(o.g[0])}"/>`).join('')) + P('INSIDE', G.map(o => o.g.slice(1).map(r => `<path d="${path(r)}"/>`).join('')).join('')) + (G.some(o => o.round.length) ? P('ROUNDOVER', G.map(o => o.round.map(r => `<path d="${path(r)}"/>`).join('')).join('')) : '') + (labels ? P('LABELS', G.map(o => o.label.map(l => `<path d="${path(l, false)}"/>`).join('')).join('')) : '') + '</svg>';
}
/** Readable picture of a sheet for the page (filled parts, numbers). */
export function preview(L, s, color = () => '#dcbf92') {
  const G = sheetGeometry(L, s);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${SHEET[0] + 12} ${SHEET[1] + 12}" role="img"><rect class="sheet" width="${SHEET[0]}" height="${SHEET[1]}"/>` + G.map(o => `<g data-part="${o.q.part}"><title>${o.q.no}. ${o.q.name}</title><path class="cut" fill="${color(o.q)}" fill-rule="evenodd" d="${o.g.map(r => path(r)).join('')}"/>${(([x, y, r]) => `<text class="lab" x="${n2(x)}" y="${n2(SHEET[1] - y)}" font-size="${n2(Math.min(76, Math.max(26, r * 1.5)))}">${o.q.no}</text>`)(pole(o.g))}</g>`).join('') + '</svg>';
}
export function rows(parts, finish = q => q.c) { return pieceList(parts).map(q => { const m = minRect(q.g[0]); return { no: q.no, part: q.name, thickness: q.t, length: Math.round(m.L), width: Math.round(m.W), bit: q.b, finish: finish(q), edge: q.edge ? `${q.edge} ${q.edgeR} mm, both faces` : '', area_m2: +(pieceArea(q.g) / 1e6).toFixed(4) }; }); }
export function csv(list, extra = []) { const k = Object.keys(list[0] || { part: '' }), q = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v; return [k.join(','), ...list.map(r => k.map(c => q(r[c])).join(',')), ...extra].join('\r\n'); }

// Minimal ZIP writer (stored or deflated by the browser), so a whole cut pack is one download.
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function zip(files) {
  const te = new TextEncoder(), parts = [], dir = []; let off = 0;
  for (const [name, data] of files) { const raw = typeof data === 'string' ? te.encode(data) : new Uint8Array(data), nm = te.encode(name); let z = raw, m = 0; if (raw.length > 400) { z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); m = 8; }
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, m, true); h.setUint16(12, 0x5b99, true); h.setUint32(14, crc(raw), true); h.setUint32(18, z.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, nm.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(10, m, true); c.setUint16(14, 0x5b99, true); c.setUint32(16, crc(raw), true); c.setUint32(20, z.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    parts.push(h.buffer, nm, z); dir.push(c.buffer, nm); off += 30 + nm.length + z.length; }
  const ds = dir.reduce((a, b) => a + (b.byteLength ?? b.length), 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ds, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
