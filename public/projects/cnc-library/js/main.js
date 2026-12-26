import * as vault from './vault.js'; import { esc, plural, dim, designs } from './util.js';
const $ = (s, e = document) => e.querySelector(s), lib = $('#lib'), pieceEl = $('#piece');
const F = { q: '', group: '', style: '', sheets: '', only: '' }, SC = { Bohemian: 'B', Japandi: 'J', Modern: 'M', 'Nordic lodge': 'N', 'Mid-century': 'W' };
let cat, scroll = 0, mod = null, picks = {};

const keyOf = p => p.kin || (F.style ? '' : p.fam || '');      // pieces with the same key share one card
function shown() {
  const w = F.q.toLowerCase().split(/\s+/).filter(Boolean), L = cat.pieces.filter(p => (!F.group || p.group === F.group) && (!F.style || p.style === F.style) && (!F.sheets || (F.sheets === '1' ? p.sheets <= 1 : F.sheets === '2' ? p.sheets === 2 : F.sheets === '3' ? p.sheets >= 3 && p.sheets <= 5 : p.sheets > 5)) && (!F.only || (F.only === 'decor' ? p.decor : F.only === 'thin' ? p.t.some(t => t < 18) : p.t.every(t => t === 18))) && w.every(x => (p.title + ' ' + p.group + ' ' + (p.style || '') + ' ' + (p.by || '') + ' ' + p.id).toLowerCase().includes(x)));
  const out = [], seen = new Map(); for (const p of L) { const key = keyOf(p); if (key) { const f = seen.get(key); if (f) { f.push(p); continue; } const a = [p]; seen.set(key, a); out.push(a); } else out.push([p]); } return [out, designs(L)];
}
function card(a, n = 0) {
  const k = keyOf(a[0]), last = p => p && a.find(x => x.kw === p.kw && x.kw), p = a.find(x => x.id === picks[k]) || last(cat.pieces.find(x => x.id === picks[k])) || a[0], st = p.kin ? a.filter(x => x.kw === p.kw) : a, sz = p.kin ? a.filter(x => x.style === p.style) : [], name = p.kin || p.title;
  return `<article class="card" data-fam="${esc(k)}"><a href="#/${p.id}"><span class="pic">${p.nopic ? '' : `<img ${n < 10 ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'} width="480" height="400" src="data/t/${p.id}.webp?${p.h}" alt="${esc(p.title)}">`}</span><h3>${esc(name)}</h3></a><p>${dim(p.size)}<br>${plural(p.sheets, 'sheet')}${p.style ? `, ${p.style}` : ''}${p.held ? ', private' : ''}</p>${p.by ? `<p class="by">${esc(p.by)}</p>` : ''}${sz.length > 1 ? `<select class="size" aria-label="Size of ${esc(name)}">${sz.map(x => `<option value="${x.id}"${x === p ? ' selected' : ''}>${x.kw}</option>`).join('')}</select>` : ''}${st.length > 1 ? `<div class="styles" role="group" aria-label="Style">${st.map(x => `<button data-id="${x.id}" title="${x.style}" aria-label="${x.style}" aria-pressed="${x === p}">${SC[x.style]}</button>`).join('')}</div>` : ''}</article>`;
}
function pick(c, key, id) { picks[key] = id; c.outerHTML = card(shown()[0].find(x => keyOf(x[0]) === key)); }
function grid() {
  const [L, n] = shown(), g = $('#grid'); $('#count').textContent = n === designs(cat.pieces) ? `${n} pieces` : `${n} of ${designs(cat.pieces)} pieces`;
  if (!L.length) { g.innerHTML = '<div class="none"><p>No piece fits these filters.</p><button class="btn alt" id="clear">Clear filters</button></div>'; return; }
  const by = new Map(); L.forEach(a => (by.get(a[0].group) || by.set(a[0].group, []).get(a[0].group)).push(a));
  let i = 0; g.innerHTML = [...by].map(([k, v]) => `<section><div class="sec"><h2>${esc(k)}</h2><span>${designs(v.flat())}</span></div><div class="grid">${v.map(a => card(a, i++)).join('')}</div></section>`).join('');
}
function library() {
  const opt = (v, t, c) => `<option value="${v}"${v === c ? ' selected' : ''}>${t}</option>`;
  lib.innerHTML = `<div class="bar" id="bar"><div class="find"><input type="search" id="q" placeholder="Search chairs, lamps, vanity ..." aria-label="Search the library" value="${esc(F.q)}"><select id="style" aria-label="Style">${opt('', 'Style', F.style) + cat.styles.map(s => opt(s, s, F.style)).join('')}</select><select id="sheets" aria-label="Number of sheets">${opt('', 'Sheets', F.sheets) + opt('1', '1 sheet', F.sheets) + opt('2', '2 sheets', F.sheets) + opt('3', '3 to 5 sheets', F.sheets) + opt('6', '6 or more sheets', F.sheets)}</select><select id="only" aria-label="Material">${opt('', cat.pieces.some(p => p.decor) ? 'More' : 'Thickness', F.only) + opt('18', 'Only 18 mm', F.only) + opt('thin', 'With thinner sheets', F.only)}${cat.pieces.some(p => p.decor) ? opt('decor', 'Patterns can change', F.only) : ''}</select><span class="count" id="count" aria-live="polite"></span></div><div class="chips" id="groups" role="group" aria-label="Group">${['', ...cat.groups].map(g => `<button class="chip" data-g="${esc(g)}" aria-pressed="${g === F.group}">${g || 'All'}</button>`).join('')}</div></div><div id="grid"></div>`;
  $('#q').oninput = e => { F.q = e.target.value; grid(); }; for (const k of ['style', 'sheets', 'only']) $('#' + k).onchange = e => { F[k] = e.target.value; grid(); };
  $('#groups').onclick = e => { const b = e.target.closest('button'); if (!b) return; F.group = b.dataset.g; for (const x of $('#groups').children) x.setAttribute('aria-pressed', x === b); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); grid(); const y = $('#grid').getBoundingClientRect().top + scrollY - $('#bar').offsetHeight; if (scrollY > y) scrollTo(0, y); };
  $('#grid').onclick = e => { if (e.target.id === 'clear') { for (const k in F) F[k] = ''; library(); return; } const b = e.target.closest('.styles button'); if (!b) return; const c = b.closest('.card'), fam = c.dataset.fam; pick(c, fam, b.dataset.id); };
  $('#grid').onchange = e => { const c = e.target.closest('.card'); if (c && e.target.matches('.size')) { pick(c, c.dataset.fam, e.target.value); [...document.querySelectorAll('.card')].find(x => x.dataset.fam === c.dataset.fam)?.querySelector('.size')?.focus(); } };
  new IntersectionObserver(([x]) => $('#bar')?.classList.toggle('stuck', !x.isIntersecting), { rootMargin: '-1px 0px 0px' }).observe($('.top')); grid();
}
async function route() {
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, '').split('?')[0]), p = cat.pieces.find(x => x.id === id);
  if (!p) { document.body.classList.remove('piece-open'); mod?.close(); pieceEl.hidden = true; lib.hidden = false; document.title = 'CNC Library'; if (!lib.innerHTML) library(); scrollTo(0, scroll); return; }
  if (!lib.hidden) scroll = scrollY; document.body.classList.add('piece-open'); lib.hidden = true; pieceEl.hidden = false; document.title = p.title + ' - CNC Library'; scrollTo(0, 0); mod ||= await import('./piece.js'); mod.open(pieceEl, p, cat);
}
cat = await (await fetch('data/catalog.json', { cache: 'no-cache' })).json(); await vault.init(cat);
$('#tag').textContent = `${designs(cat.pieces)} pieces, each one cut from flat sheets on a CNC router.`; addEventListener('hashchange', route); document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); location.hash = a.getAttribute('href'); });   // the <base> tag would turn "#/x" into another page
route();
