export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const dim = s => Math.max(...s) >= 3000 ? s.map(x => (x / 1000).toFixed(1)).join(' x ') + ' m' : s.map(x => Math.round(x / 10)).join(' x ') + ' cm';
export function save(name, data, type = 'application/octet-stream') { const b = data instanceof Blob ? data : new Blob([data], { type }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
