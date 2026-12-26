export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** Number of designs: one that exists in many sizes counts once. */
export const designs = L => new Set(L.map(p => p.kin || p.id)).size;
export const bitName = b => b === 3.175 ? '3.175 mm (1/8")' : b === 6.35 ? '6.35 mm (1/4")' : b + ' mm';
export const dim = s => Math.max(...s) >= 3000 ? s.map(x => (x / 1000).toFixed(1)).join(' x ') + ' m' : s.map(x => Math.round(x / 10)).join(' x ') + ' cm';
export function save(name, data, type = 'application/octet-stream') { const b = data instanceof Blob ? data : new Blob([data], { type }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
