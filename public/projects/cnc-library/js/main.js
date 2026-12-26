import * as vault from './vault.js'; import { esc, plural, dim } from './util.js';
const $ = (s, e = document) => e.querySelector(s), lib = $('#lib'), pieceEl = $('#piece');
const F = { q: '', group: '', style: '', sheets: '', only: '' }, SC = { Bohemian: 'B', Japandi: 'J', Modern: 'M', 'Nordic lodge': 'N', 'Mid-century': 'W' };
let cat, scroll = 0, mod = null, picks = {};

function shown() {
  const w = F.q.toLowerCase().split(/\s+/).filter(Boolean), L = cat.pieces.filter(p => (!F.group || p.group === F.group) && (!F.style || p.style === F.style) && (!F.sheets || (F.sheets === '1' ? p.sheets <= 1 : F.sheets === '2' ? p.sheets === 2 : F.sheets === '3' ? p.sheets >= 3 && p.sheets <= 5 : p.sheets > 5)) && (!F.only || (F.only === 'decor' ? p.decor : F.only === 'thin' ? p.t.some(t => t < 18) : p.t.every(t => t === 18))) && w.every(x => (p.title + ' ' + p.group + ' ' + (p.style || '') + ' ' + p.id).toLowerCase().includes(x)));
  const out = [], seen = new Map(); for (const p of L) { if (p.fam && !F.style) { const f = seen.get(p.fam); if (f) { f.push(p); continue; } const a = [p]; seen.set(p.fam, a); out.push(a); } else out.push([p]); } return [out, L.length];
}
function card(a) {
  const p = a.find(x => x.id === picks[a[0].fam]) || a[0];
  return `<article class="card" data-fam="${p.fam || ''}"><a href="#/${p.id}"><span class="pic">${p.nopic ? '' : `<img loading="lazy" decoding="async" width="480" height="400" src="data/t/${p.id}.webp?${p.h}" alt="${esc(p.title)}">`}</span><h3>${esc(p.title)}</h3></a><p>${dim(p.size)}<br>${plural(p.sheets, 'sheet')}${p.style ? `, ${p.style}` : ''}${p.held ? ', private' : ''}</p>${a.length > 1 ? `<div class="styles" role="group" aria-label="Style">${a.map(x => `<button data-id="${x.id}" title="${x.style}" aria-label="${x.style}" aria-pressed="${x === p}">${SC[x.style]}</button>`).join('')}</div>` : ''}</article>`;
}
function grid() {
  const [L, n] = shown(), g = $('#grid'); $('#count').textContent = n === cat.pieces.length ? `${n} pieces` : `${n} of ${cat.pieces.length} pieces`;
  if (!L.length) { g.innerHTML = '<div class="none"><p>No piece fits these filters.</p><button class="btn alt" id="clear">Clear filters</button></div>'; return; }
  const by = new Map(); L.forEach(a => (by.get(a[0].group) || by.set(a[0].group, []).get(a[0].group)).push(a));
  g.innerHTML = [...by].map(([k, v]) => `<section><div class="sec"><h2>${esc(k)}</h2><span>${v.reduce((s, a) => s + a.length, 0)}</span></div><div class="grid">${v.map(card).join('')}</div></section>`).join('');
}
function library() {
  const opt = (v, t, c) => `<option value="${v}"${v === c ? ' selected' : ''}>${t}</option>`;
  lib.innerHTML = `<div class="bar" id="bar"><div class="find"><input type="search" id="q" placeholder="Search chairs, lamps, vanity ..." aria-label="Search the library" value="${esc(F.q)}"><select id="style" aria-label="Style">${opt('', 'Style', F.style) + cat.styles.map(s => opt(s, s, F.style)).join('')}</select><select id="sheets" aria-label="Number of sheets">${opt('', 'Sheets', F.sheets) + opt('1', '1 sheet', F.sheets) + opt('2', '2 sheets', F.sheets) + opt('3', '3 to 5 sheets', F.sheets) + opt('6', '6 or more sheets', F.sheets)}</select><select id="only" aria-label="Material">${opt('', cat.pieces.some(p => p.decor) ? 'More' : 'Thickness', F.only) + opt('18', 'Only 18 mm', F.only) + opt('thin', 'With thinner sheets', F.only)}${cat.pieces.some(p => p.decor) ? opt('decor', 'Patterns can change', F.only) : ''}</select><span class="count" id="count" aria-live="polite"></span></div><div class="chips" id="groups" role="group" aria-label="Group">${['', ...cat.groups].map(g => `<button class="chip" data-g="${esc(g)}" aria-pressed="${g === F.group}">${g || 'All'}</button>`).join('')}</div></div><div id="grid"></div>`;
  $('#q').oninput = e => { F.q = e.target.value; grid(); }; for (const k of ['style', 'sheets', 'only']) $('#' + k).onchange = e => { F[k] = e.target.value; grid(); };
  $('#groups').onclick = e => { const b = e.target.closest('button'); if (!b) return; F.group = b.dataset.g; for (const x of $('#groups').children) x.setAttribute('aria-pressed', x === b); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); grid(); const y = $('#grid').getBoundingClientRect().top + scrollY - $('#bar').offsetHeight; if (scrollY > y) scrollTo(0, y); };
  $('#grid').onclick = e => { if (e.target.id === 'clear') { for (const k in F) F[k] = ''; library(); return; } const b = e.target.closest('.styles button'); if (!b) return; const c = b.closest('.card'), fam = c.dataset.fam; picks[fam] = b.dataset.id; const a = shown()[0].find(x => x[0].fam === fam); c.outerHTML = card(a); };
  new IntersectionObserver(([x]) => $('#bar')?.classList.toggle('stuck', !x.isIntersecting), { rootMargin: '-1px 0px 0px' }).observe($('.top')); grid();
}
async function route() {
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, '').split('?')[0]), p = cat.pieces.find(x => x.id === id);
  if (!p) { document.body.classList.remove('piece-open'); mod?.close(); pieceEl.hidden = true; lib.hidden = false; document.title = 'CNC Library'; if (!lib.innerHTML) library(); scrollTo(0, scroll); return; }
  if (!lib.hidden) scroll = scrollY; document.body.classList.add('piece-open'); lib.hidden = true; pieceEl.hidden = false; document.title = p.title + ' - CNC Library'; scrollTo(0, 0); mod ||= await import('./piece.js'); mod.open(pieceEl, p, cat);
}
cat = await (await fetch('data/catalog.json', { cache: 'no-cache' })).json(); await vault.init(cat);
$('#tag').textContent = `${cat.pieces.length} pieces, each one cut from flat sheets on a CNC router.`; addEventListener('hashchange', route); document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); location.hash = a.getAttribute('href'); });   // the <base> tag would turn "#/x" into another page
route();
