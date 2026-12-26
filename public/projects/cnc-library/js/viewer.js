import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { minRect, bounds } from './geom.js';
import { pieceList, SHEET } from './nest.js';
import { faceMaterial, edgeMaterial, softMaterial, setOnload } from './materials.js';

const V3 = THREE.Vector3, toWorld = new THREE.Matrix4().set(-.001, 0, 0, 0, 0, 0, .001, 0, 0, .001, 0, 0, 0, 0, 0, 1);   // mm Z-up -> m Y-up
/** Solid of one cut piece: faces (group 0) and cut edges (group 1). Local axes: part a, b and w across the sheet. */
export function pieceGeometry(q) {
  const { g, t } = q, pos = [], nor = [], uv = [], idx = [], push = (x, y, z, a, b, c, u, v) => { pos.push(x, y, z); nor.push(a, b, c); uv.push(u, v); return pos.length / 3 - 1; };
  const R = g.map((r, i) => { const p = []; for (let k = 0; k < r.length; k += 2) if (k === 0 || Math.hypot(r[k] - r[k - 2], r[k + 1] - r[k - 1]) > .02) p.push(new THREE.Vector2(r[k], r[k + 1])); if (THREE.ShapeUtils.isClockWise(p) !== !!i) p.reverse(); return p; }).filter(p => p.length > 2);
  const a = q.ang ?? minRect(g[0]).ang, c = Math.cos(a), s = Math.sin(a), h = [...q.name].reduce((x, y) => (x * 31 + y.charCodeAt(0)) >>> 0, q.no || 1), o1 = (h % 997) / 997, o2 = (h % 613) / 613, UV = p => [(p.x * c + p.y * s) / 1000 + o1, (-p.x * s + p.y * c) / 1000 + o2];
  const er = q.edge && !q.bent ? Math.min(q.edgeR || 6, t * .45) : 0, chamfer = q.edge === 'chamfer', steps = er ? (chamfer ? 1 : 5) : 0;
  const inset = (P, d) => P.map((p, i) => { const A = P[(i + P.length - 1) % P.length], B = P[(i + 1) % P.length], e1 = p.clone().sub(A).normalize(), e2 = B.clone().sub(p).normalize(), n = new THREE.Vector2(-e1.y - e2.y, e1.x + e2.x); const L = n.length() || 1; n.divideScalar(L); const k = Math.max(.35, n.x * -e1.y + n.y * e1.x); return p.clone().addScaledVector(n, d / k); });
  const top = er ? [inset(R[0], er), ...R.slice(1)] : R, tri = THREE.ShapeUtils.triangulateShape(top[0], top.slice(1)), flat = top.flat();
  for (const [w, sg] of [[t / 2, 1], [-t / 2, -1]]) { const b = pos.length / 3; for (const p of flat) push(p.x, p.y, w, 0, 0, sg, ...UV(p)); for (const f of tri) sg > 0 ? idx.push(b + f[0], b + f[1], b + f[2]) : idx.push(b + f[2], b + f[1], b + f[0]); }
  const nFace = idx.length;
  R.forEach((P, ri) => {
    const n = P.length, en = P.map((p, i) => { const B = P[(i + 1) % n], d = B.clone().sub(p).normalize(); return new THREE.Vector2(d.y, -d.x); }); let run = 0;
    const prof = ri === 0 && er ? [...Array(steps + 1)].map((_, k) => { const q = k / steps * Math.PI / 2; return chamfer ? [er * (1 - k), t / 2 - er * k, .7, .7] : [er * (1 - Math.sin(q)), t / 2 - er * (1 - Math.cos(q)), Math.sin(q), Math.cos(q)]; }) : [[0, t / 2, 1, 0]];
    const pr = [...prof, ...prof.map(x => [x[0], -x[1], x[2], -x[3]]).reverse()], lay = pr.map(x => x[0] ? inset(P, x[0]) : P);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, L = P[i].distanceTo(P[j]), nA = en[i].dot(en[(i + n - 1) % n]) > .82 ? en[i].clone().add(en[(i + n - 1) % n]).normalize() : en[i], nB = en[i].dot(en[j]) > .82 ? en[i].clone().add(en[j]).normalize() : en[i];
      for (let k = 0; k + 1 < pr.length; k++) { const [, z0, h0, v0] = pr[k], [, z1, h1, v1] = pr[k + 1], A0 = lay[k][i], B0 = lay[k][j], A1 = lay[k + 1][i], B1 = lay[k + 1][j], u0 = run / 500, u1 = (run + L) / 500, b = push(A0.x, A0.y, z0, nA.x * h0, nA.y * h0, v0, u0, z0 / t + .5); push(B0.x, B0.y, z0, nB.x * h0, nB.y * h0, v0, u1, z0 / t + .5); push(B1.x, B1.y, z1, nB.x * h1, nB.y * h1, v1, u1, z1 / t + .5); push(A1.x, A1.y, z1, nA.x * h1, nA.y * h1, v1, u0, z1 / t + .5); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
      run += L;
    }
  });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.addGroup(0, nFace, 0); G.addGroup(nFace, idx.length - nFace, 1); return G;
}
function rawGeometry(m, k = 10) { const G = new THREE.BufferGeometry(), p = new Float32Array(m.p.length); for (let i = 0; i < p.length; i++) p[i] = m.p[i] / k; G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setIndex(m.i); const N = G.toNonIndexed(); N.computeVertexNormals(); const u = new Float32Array(N.attributes.position.count * 2), P = N.attributes.position, Q = N.attributes.normal; for (let i = 0; i < P.count; i++) { const ax = Math.abs(Q.getX(i)) > .7; u[2 * i] = (ax ? P.getY(i) : P.getX(i)) / 1000; u[2 * i + 1] = P.getZ(i) / 1000; } N.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return N; }

export class Viewer {
  constructor(el, { still = false } = {}) {
    this.el = el; const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: still }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.8; el.appendChild(r.domElement);
    const S = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, .01, 200); this.ctl = new OrbitControls(this.cam, r.domElement); this.ctl.enableDamping = true; this.ctl.dampingFactor = .12; this.ctl.maxPolarAngle = Math.PI * .97; this.ctl.addEventListener('change', () => this.draw());
    this.ctl.addEventListener('start', () => { this.touched = true; });
    this.env(); this.sun = new THREE.DirectionalLight('#fff3e0', 1.9); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .004; this.sun.shadow.radius = 7; S.add(this.sun, this.sun.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .2 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; S.add(this.floor);
    this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.root.matrix.copy(toWorld); S.add(this.root); this.sheets = new THREE.Group(); this.root.add(this.sheets); this.t = 0; this.bare = true; setOnload(() => this.draw());
    new ResizeObserver(() => this.size()).observe(el); this.size(); this.pick();
  }
  env() { const e = new THREE.Scene(); e.background = new THREE.Color('#8f9490'); const add = (w, h, x, y, z, k, c = '#fff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; add(6, 6, 0, 6, 1, 2.6, '#fff8ee'); add(3, 7, -7, 2, 2, 3.2, '#eaf2ff'); add(2, 6, 6, 2, 5, 2.4, '#fff0dd'); add(8, 2, 0, 1.5, -8, 1.4); add(14, 14, 0, -5, 0, .5, '#cbbfae'); const p = new THREE.PMREMGenerator(this.r); this.scene.environment = p.fromScene(e, .03).texture; this.scene.environmentIntensity = .85; p.dispose(); }
  size() { const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.data) this.frame(); this.draw(); }
  /** data: {parts, soft, nest}; finish(part) -> finish id */
  load(data, finish, keep = false) {
    this.clear(); this.data = data; this.finish = finish; this.items = []; const box = new THREE.Box3(), P = pieceList(data.parts);
    for (const q of P) { const d = data.parts[q.part]; q.bent = d.bent; q.edge = d.edge; q.edgeR = d.edgeR; const m = new THREE.Mesh(d.bent ? rawGeometry(d.bent) : pieceGeometry(q), []); m.castShadow = m.receiveShadow = true; m.userData = { part: q.part, q }; m.matrixAutoUpdate = false;
      const U = new V3(...d.u), W = new V3(...d.v), N = U.clone().cross(W), M = d.bent ? new THREE.Matrix4() : new THREE.Matrix4().makeBasis(U, W, N).setPosition(...d.o); m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new V3()).applyMatrix4(M); box.union(m.geometry.boundingBox.clone().applyMatrix4(M)); this.items.push({ m, M, c, N, q, flat: null }); this.root.add(m); }
    data.parts.forEach(d => { if (!d.ghost) return; d.g.forEach(g => { const m = new THREE.Mesh(pieceGeometry({ g, t: d.t, name: d.n }), softMaterial(d.c)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; const U = new V3(...d.u), W = new V3(...d.v), M = new THREE.Matrix4().makeBasis(U, W, U.clone().cross(W)).setPosition(...d.o); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(M); box.union(b); this.items.push({ m, M, c: b.getCenter(new V3()), N: new V3(), soft: true }); this.root.add(m); }); });
    for (const s of data.soft || []) { const m = new THREE.Mesh(rawGeometry(s), softMaterial(s.c)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone(); box.union(b); this.items.push({ m, M: new THREE.Matrix4(), c: b.getCenter(new V3()), N: new V3(), soft: true, name: s.n }); this.root.add(m); }
    this.box = box; const C = this.C = box.getCenter(new V3()), sz = this.sz = box.getSize(new V3()), dia = sz.length();
    const near = new Map(); for (const i of this.items) { const d = i.c.clone().sub(C), k = d.dot(i.N), dir = d.clone().multiplyScalar(.95).addScaledVector(i.N, Math.sign(k || 1) * Math.min(dia * .06, 120)); const key = [d.x, d.y, d.z].map(v => Math.round(v / 12)).join(); const n = near.get(key) || 0; near.set(key, n + 1); if (n) dir.addScaledVector(i.N, n * 90); i.ex = dir; }
    this.box2 = new THREE.Box3(); for (const i of this.items) { const b = i.m.geometry.boundingBox.clone().applyMatrix4(i.M).translate(i.ex); this.box2.union(b); }
    this.layout(data.nest); this.paint(); this.pose(this.t); if (!keep) { this.touched = false; this.home(); } else this.frame(); this.light(); this.draw();
  }
  layout(nest) {
    this.sheets.clear(); if (!nest) return; const n = nest.sheets.length, cols = n > 3 ? Math.ceil(Math.sqrt(n / 1.6)) : 1, gx = SHEET[0] + 260, gy = SHEET[1] + 200, rows = Math.ceil(n / cols), z = this.box.min.z, turn = new THREE.Matrix4().makeTranslation(2 * this.C.x, 2 * this.C.y, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)); this.box3 = new THREE.Box3();
    const by = new Map(this.items.filter(i => i.q).map(i => [i.q.no - 1, i])), mat = new THREE.MeshStandardMaterial({ color: '#c9cfcb', roughness: .9 });
    nest.sheets.forEach((s, si) => { const ox = this.C.x + ((si % cols) - cols / 2) * gx + 130, oy = this.C.y + (rows / 2 - 1 - Math.floor(si / cols)) * gy + 100, m = new THREE.Mesh(new THREE.BoxGeometry(SHEET[0], SHEET[1], 4), mat); m.position.set(ox + SHEET[0] / 2, oy + SHEET[1] / 2, z + 2).applyMatrix4(turn); m.receiveShadow = true; this.sheets.add(m); this.box3.union(new THREE.Box3(new V3(ox, oy, z), new V3(ox + SHEET[0], oy + SHEET[1], z + 40)).applyMatrix4(turn));
      for (const it of s.items) { const i = by.get(it.k); if (!i) continue; i.flat = new THREE.Matrix4().makeRotationZ(it.ang).setPosition(ox + it.dx, oy + it.dy, z + 4 + i.q.t / 2 + .5).premultiply(turn); } });
  }
  paint() { for (const i of this.items) if (i.q) { const f = this.finish(i.q.part); i.m.material = i.q.bent ? faceMaterial(f) : [faceMaterial(f), edgeMaterial(f, i.q.t, this.bare)]; } this.draw(); }
  pose(t) {
    this.t = t; const e = Math.min(1, t), f = Math.max(0, t - 1), p = new V3(), q = new THREE.Quaternion(), s = new V3(1, 1, 1), p2 = new V3(), q2 = new THREE.Quaternion(), sc = new V3(), n = this.items.length;
    this.items.forEach((i, k) => { i.M.decompose(p, q, sc); p.addScaledVector(i.ex, e); if (i.flat && f && !i.q.bent) { const d = n > 1 ? .45 * k / (n - 1) : 0; let x = Math.min(1, Math.max(0, (f - d) / .55)); x = x * x * (3 - 2 * x); i.flat.decompose(p2, q2, sc); p.lerp(p2, x); p.z += Math.sin(x * Math.PI) * 180; q.slerp(q2, x); } else if (i.q?.bent) i.m.visible = f < .5; i.m.matrix.compose(p, q, s); i.m.matrixWorldNeedsUpdate = true; if (i.soft) i.m.visible = f < .12; });
    this.sheets.visible = f > .02; this.sheets.children.forEach(m => { m.material.transparent = f < 1; m.material.opacity = f; }); if (!this.touched || this.follow) this.frame(); this.light(); this.draw();
  }
  view() { const t = this.t, mix = (a, b, k) => new THREE.Box3(a.min.clone().lerp(b.min, k), a.max.clone().lerp(b.max, k)); return t <= 1 ? mix(this.box, this.box2, t) : this.box3 ? mix(this.box2, this.box3, t - 1) : this.box2; }
  dir() { const d = this.data.view, a = d === 'wall' ? [.25, .14, 1] : d === 'front' ? [.6, .38, 1] : [.82, .46, 1.05], f = Math.max(0, this.t - 1); return new V3(...a).lerp(new V3(.02, 1.5, .62), f * f).normalize(); }
  home() { this.touched = false; this.frame(true); }
  frame(reset) {
    const b = this.view().clone().applyMatrix4(toWorld), c = b.getCenter(new V3()), d = this.touched && !reset ? this.cam.position.clone().sub(this.ctl.target).normalize() : this.dir(), r = new V3(0, 1, 0).cross(d).normalize(), u = d.clone().cross(r), th = Math.tan(this.cam.fov * Math.PI / 360), ta = th * this.cam.aspect, m = this.margin || .86, tx = ta * m, ty = th * m, p = new V3(), M = new THREE.Matrix4(); let X1 = -1e9, X0 = 1e9, Y1 = -1e9, Y0 = 1e9;
    const add = q => { q.sub(c); const x = q.dot(r), y = q.dot(u), z = q.dot(d); X1 = Math.max(X1, x + tx * z); X0 = Math.min(X0, x - tx * z); Y1 = Math.max(Y1, y + ty * z); Y0 = Math.min(Y0, y - ty * z); };
    const box = (g, mat) => { M.multiplyMatrices(toWorld, mat); for (let k = 0; k < 8; k++) add(p.set(k & 1 ? g.max.x : g.min.x, k & 2 ? g.max.y : g.min.y, k & 4 ? g.max.z : g.min.z).applyMatrix4(M)); };
    for (const i of this.items) if (i.m.visible) box(i.m.geometry.boundingBox, i.m.matrix); if (this.t > 1 && this.box3) { const k = this.t - 1, q = this.box.clone(); q.min.lerp(this.box3.min, k); q.max.lerp(this.box3.max, k); box(q, new THREE.Matrix4()); }
    const D = Math.max((X1 - X0) / 2 / tx, (Y1 - Y0) / 2 / ty, .1); c.addScaledVector(r, (X1 + X0) / 2).addScaledVector(u, (Y1 + Y0) / 2);
    this.cam.position.copy(c).addScaledVector(d, D); this.cam.near = D / 100; this.cam.far = D * 20; this.cam.updateProjectionMatrix(); this.ctl.target.copy(c); this.ctl.update();
  }
  light() { const b = this.view().clone().applyMatrix4(toWorld), c = b.getCenter(new V3()), r = b.getSize(new V3()).length() / 2; this.sun.position.copy(c).add(new V3(-.5, 1.9, .85).normalize().multiplyScalar(r * 3)); this.sun.target.position.copy(c); const s = this.sun.shadow.camera; s.left = s.bottom = -r * 1.25; s.right = s.top = r * 1.25; s.near = r * .5; s.far = r * 7; s.updateProjectionMatrix(); const wall = this.data?.view === 'wall' && this.t < 1.02; this.floor.visible = !wall && !(this.data?.hang && this.t < 1.02); this.floor.position.y = this.box.min.z / 1000 - (this.t > 0 && this.t <= 1 ? (this.box.min.z - this.view().min.z) / 1000 : 0) - .001; }
  to(t, ms = 900) { const a = this.t, t0 = performance.now(), d = Math.abs(t - a) * ms; cancelAnimationFrame(this.an); if (matchMedia('(prefers-reduced-motion: reduce)').matches || d < 5) { this.pose(t); this.onpose?.(t); return; } const step = n => { let k = Math.min(1, (n - t0) / d); k = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; this.pose(a + (t - a) * k); this.onpose?.(this.t); if (k < 1) this.an = requestAnimationFrame(step); }; this.an = requestAnimationFrame(step); }
  select(part) { this.sel = part; if (!this.hl) { this.hl = new THREE.Group(); this.root.add(this.hl); } this.hl.clear(); if (part != null) for (const i of this.items) if (i.q?.part === part) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(i.m.geometry, 30), new THREE.LineBasicMaterial({ color: '#e4431b' })); l.matrixAutoUpdate = false; l.matrix = i.m.matrix; this.hl.add(l); } this.draw(); }
  pick() { const c = this.r.domElement, rc = new THREE.Raycaster(); let d = null; c.addEventListener('pointerdown', e => { d = [e.clientX, e.clientY]; cancelAnimationFrame(this.an); }); c.addEventListener('pointerup', e => { if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5 || !this.items) return; const b = c.getBoundingClientRect(); rc.setFromCamera(new THREE.Vector2((e.clientX - b.x) / b.width * 2 - 1, 1 - (e.clientY - b.y) / b.height * 2), this.cam); const h = rc.intersectObjects(this.items.filter(i => i.q && i.m.visible).map(i => i.m), false)[0]; this.onpick?.(h ? h.object.userData.part : null); }); }
  draw() { if (this.q) return; this.q = requestAnimationFrame(() => { this.q = 0; const more = this.ctl.update(); this.r.render(this.scene, this.cam); }); }
  now() { this.ctl.update(); this.r.render(this.scene, this.cam); return this.r.domElement; }
  clear() { for (const i of this.items || []) { this.root.remove(i.m); i.m.geometry.dispose(); } this.items = []; this.hl?.clear(); this.sel = null; }
  dispose() { this.clear(); this.r.dispose(); this.el.innerHTML = ''; }
}
