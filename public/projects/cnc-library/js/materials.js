import * as THREE from 'three';
// Sheet stock and finishes. Woods are real CC0 veneer scans (Poly Haven); stains sit on birch so the grain stays; paints keep a faint grain.
export const WOODS = { birch: 'Birch', oak: 'Oak', walnut: 'Walnut', cherry: 'Cherry', bamboo: 'Bamboo', teak: 'Teak', okoume: 'Okoume', blackoak: 'Black oak' };
export const STAINS = { honey: ['Honey', '#c98a45'], chestnut: ['Chestnut', '#8a5636'], espresso: ['Espresso', '#54392a'], ebony: ['Ebony', '#35302d'], driftwood: ['Driftwood', '#a39a8c'], moss: ['Moss', '#7c8a5c'], lake: ['Lake', '#5d8791'], berry: ['Berry', '#93535a'] };
export const PAINTS = { white: ['White', '#f2f0e8'], cream: ['Cream', '#ebe0cc'], linen: ['Linen', '#e6dbc7'], sand: ['Sand', '#d1ba94'], blush: ['Blush', '#d69e8f'], terracotta: ['Terracotta', '#b86645'], clay: ['Clay', '#9e5c47'], rust: ['Rust', '#a34f30'], ochre: ['Ochre', '#cc994d'], mustard: ['Mustard', '#d6a840'], sage: ['Sage', '#8c997a'], green: ['Green', '#4d7338'], forest: ['Forest', '#334d3d'], teal: ['Teal', '#367875'], indigo: ['Indigo', '#334266'], charcoal: ['Charcoal', '#2b2b2b'], black: ['Black', '#141414'] };
export const COMBOS = [['Birch + charcoal', 'wood:birch', 'paint:charcoal'], ['Walnut + cream', 'wood:walnut', 'paint:cream'], ['Oak + forest', 'wood:oak', 'paint:forest'], ['Birch + teal', 'wood:birch', 'paint:teal'], ['Ebony + ochre', 'stain:ebony', 'paint:ochre'], ['Cherry + indigo', 'wood:cherry', 'paint:indigo'], ['Bamboo + sage', 'wood:bamboo', 'paint:sage'], ['White + oak', 'paint:white', 'wood:oak']];
const FROM = { birch: 'wood:birch', walnut: 'wood:walnut', oak_light: 'wood:oak', natural: 'wood:bamboo', oat: 'paint:linen' };
export const defaultFinish = c => FROM[c] || (PAINTS[c] ? 'paint:' + c : c === 'brass' || c === 'steel' || c === 'mirror' ? 'paint:sand' : /^#/.test(c) ? 'paint:' + c : 'wood:birch');
export const finishName = f => { const [k, v] = f.split(':'); return k === 'clear' ? 'Clear acrylic, tinted' : k === 'wood' ? WOODS[v] + ' plywood' : k === 'stain' ? STAINS[v][0] + ' stain on birch' : (PAINTS[v]?.[0] || v) + ' paint'; };
export const swatch = f => { const [k, v] = f.split(':'); return k === 'wood' ? `center/160px url(tex/${v}.webp)` : k === 'stain' ? `linear-gradient(${STAINS[v][1]}cc,${STAINS[v][1]}cc),center/160px url(tex/birch.webp)` : PAINTS[v]?.[1] || v; };
export const flatColor = f => { const [k, v] = f.split(':'); return k === 'wood' ? { birch: '#e3ca9e', oak: '#ca9863', walnut: '#664834', cherry: '#d08f5f', bamboo: '#d2ad80', teak: '#a3754b', okoume: '#ba8b6a', blackoak: '#3a332f' }[v] : k === 'stain' ? STAINS[v][1] : PAINTS[v]?.[1] || v; };

const SOFT = { linen: ['#e6dbc7', .95], rope: ['#ccb385', .95], white: ['#f2f0eb', .6], steel: ['#8c8f94', .35, .9], brass: ['#c79952', .32, .9], mirror: ['#f5f7f7', .04, 1], soil: ['#2e2117', .98], green: ['#4d7338', .8], oat: ['#d8cdb8', .95] };
const cache = new Map(); let onload = () => {}; export const setOnload = f => { onload = f; };
let pending = 0; export const texturesPending = () => pending;
const loader = new THREE.TextureLoader();
function tex(name, srgb) { const k = 't:' + name; if (!cache.has(k)) { pending++; const t = loader.load(`tex/${name}.webp`, () => { pending--; onload(); }, undefined, () => { pending--; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); } return cache.get(k); }

export function faceMaterial(f) {
  if (cache.has(f)) return cache.get(f); const [k, v] = f.split(':'); let m;
  if (k === 'wood') m = new THREE.MeshPhysicalMaterial({ map: tex(v, true), normalMap: tex(v + '_n'), roughnessMap: tex(v + '_r'), roughness: .95, normalScale: new THREE.Vector2(.9, .9), clearcoat: .12, clearcoatRoughness: .5 });
  else if (k === 'stain') { const c = new THREE.Color(STAINS[v][1]), b = new THREE.Color('#e3ca9e'); m = new THREE.MeshPhysicalMaterial({ map: tex('oak', true), color: new THREE.Color(Math.min(1.4, c.r / .59), Math.min(1.4, c.g / .31), Math.min(1.4, c.b / .125)), normalMap: tex('oak_n'), roughnessMap: tex('oak_r'), roughness: .9, clearcoat: .15, clearcoatRoughness: .45 }); }
  else if (k === 'clear') m = new THREE.MeshPhysicalMaterial({ color: v, roughness: .12, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, clearcoat: .6 });
  else m = new THREE.MeshPhysicalMaterial({ color: PAINTS[v]?.[1] || v, roughness: .62, normalMap: tex('oak_n'), normalScale: new THREE.Vector2(.22, .22), roughnessMap: null, clearcoat: .05, clearcoatRoughness: .6 });
  cache.set(f, m); return m;
}
function plyCanvas(t) {
  const n = t <= 3.5 ? 3 : t <= 6.5 ? 5 : t <= 9.5 ? 7 : t <= 13 ? 9 : t <= 19 ? 13 : 17, W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const y0 = i * H / n, h = H / n, end = i % 2; x.fillStyle = end ? '#b98f5e' : '#e2c596'; x.fillRect(0, y0, W, h + 1); for (let k = 0; k < (end ? 900 : 60); k++) { x.fillStyle = `rgba(${end ? '80,50,25' : '150,110,65'},${R() * .3})`; end ? x.fillRect(R() * W, y0 + R() * h, 1.2, 1.2) : x.fillRect(R() * W, y0 + R() * h, 30 + R() * 90, .8); } x.fillStyle = 'rgba(70,42,20,.55)'; x.fillRect(0, y0 - .6, W, 1.2); }
  return c;
}
export function edgeMaterial(f, t, bare) {
  const [k, v] = f.split(':'), painted = k === 'clear' || k === 'paint' && !bare; if (painted) return faceMaterial(f); const dark = k === 'wood' && (v === 'walnut' || v === 'blackoak') ? '#b9977c' : k === 'stain' && !bare ? STAINS[v][1] : '#ffffff', key = `e:${t}:${dark}`;
  if (!cache.has(key)) { const tk = 'ec:' + t; if (!cache.has(tk)) { const q = new THREE.CanvasTexture(plyCanvas(t)); q.wrapS = THREE.RepeatWrapping; q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 8; cache.set(tk, q); } cache.set(key, new THREE.MeshStandardMaterial({ map: cache.get(tk), color: dark, roughness: .72 })); }
  return cache.get(key);
}
export function softMaterial(c) { const k = 's:' + c; if (!cache.has(k)) { const [h, r, m] = SOFT[c] || [PAINTS[c]?.[1] || (/^#/.test(c) ? c : flatColor(defaultFinish(c))), .9]; cache.set(k, new THREE.MeshStandardMaterial({ color: h, roughness: r, metalness: m || 0 })); } return cache.get(k); }
