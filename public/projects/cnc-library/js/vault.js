// Exact cut data. On this laptop (or when the switch is "open") it is plain JSON. On the public page it is encrypted and opens with the owner's key.
let C = null, key = null; const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const init = async cat => { C = cat; if (cat.mode === 'open') return; try { const k = localStorage.getItem('cnclib-key'); if (k) await unlock(k, false); } catch { } };
export const isOpen = () => C.mode === 'open' || !!key;
async function open(buf) { const u = new Uint8Array(buf); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12)); }
export async function unlock(pw, remember) {
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.trim()), 'PBKDF2', false, ['deriveKey']), k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(C.enc.salt), iterations: C.enc.it }, m, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  key = k; try { await open(b64(C.enc.test)); } catch { key = null; return false; } if (remember) try { localStorage.setItem('cnclib-key', pw.trim()); } catch { } return true;
}
export async function text(name, h) {
  if (C.mode === 'open') { const r = await fetch(`data/x/${name}.json?${h}`); if (!r.ok) throw Error('No cut data for this piece'); return r.text(); }
  if (!key) throw Error('locked'); const r = await fetch(`data/c/${name}.bin?${h}`); if (!r.ok) throw Error('No cut data for this piece'); return new Response(new Blob([await open(await r.arrayBuffer())]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
export const json = async (n, h) => JSON.parse(await text(n, h));
