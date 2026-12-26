// The stage: renderer, camera director, actors (animated objects), name tags and picking.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { K, emptyTrash, cyl, ext, at, grp } from './props.js';

const PI = Math.PI, D = PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tmp = new THREE.Vector3(), bb = new THREE.Box3();

const flat = a => !a ? [] : !Array.isArray(a) ? [a] : a.length === 3 && a.every(n => typeof n === 'number') ? [a] : a.flatMap(flat);

export class Actor {
  constructor(st, o, x, y, z, a) {
    this.st = st; this.o = o; this.n = a.n || ''; this.i = a.i || ''; this.a = a;
    this.p0 = { x, y, z, ry: a.ry || 0, s: a.on ? (a.s || 1) : 0 }; this.full = a.s || 1;
    this.g = new THREE.Group(); this.g.add(o); this.g.userData.actor = this; this.ticks = [];
    o.traverse(m => m.userData.tick && this.ticks.push(m.userData.tick));
    bb.setFromObject(o); this.min = bb.min.clone(); this.max = bb.max.clone(); this.reset();
  }
  reset() { this.p = { ...this.p0 }; this.c = { ...this.p0 }; this.vs = 0; this.tw = null; this.lit = false; this.pulse = 0; this.put(); }
  put() { const { g, c } = this; g.position.set(c.x, c.y, c.z); g.rotation.y = c.ry; const s = Math.max(.0001, c.s); g.scale.setScalar(s); g.visible = s > .004; }
  to(q, d = .9, arc = 0) { const f = { ...this.c }; Object.assign(this.p, q); if (this.st.instant) { this.c = { ...this.p }; this.tw = null; this.vs = 0; this.put(); } else this.tw = { f, t: 0, d, arc }; return this; }
  size(s) { this.p.s = s; if (this.st.instant) { this.c.s = s; this.vs = 0; this.put(); } return this; }
  update(dt, t) {
    const { c, p } = this;
    if (this.tw) { const w = this.tw; w.t += dt; const u = clamp(w.t / w.d, 0, 1), e = ease(u); for (const k of ['x', 'y', 'z', 'ry']) c[k] = w.f[k] + (p[k] - w.f[k]) * e; if (w.arc) c.y += w.arc * 4 * u * (1 - u); if (u >= 1) this.tw = null; }
    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 1.6);
    const goal = p.s * (1 + Math.sin(this.pulse * PI) * .12); let r = Math.min(dt, .1);
    while (r > 0) { const h = Math.min(r, .012); this.vs += ((goal - c.s) * 190 - this.vs * (p.s === 0 || calm ? 27 : 17)) * h; c.s += this.vs * h; r -= h; }
    if (p.s === 0 && c.s < .02) { c.s = 0; this.vs = 0; }
    this.put(); if (this.g.visible) for (const f of this.ticks) f(t, dt);
  }
  corners() { const { min: a, max: b, p } = this, s = p.s || this.full, cs = Math.cos(p.ry), sn = Math.sin(p.ry), out = []; for (const x of [a.x, b.x]) for (const y of [a.y, b.y]) for (const z of [a.z, b.z]) out.push([p.x + (x * cs + z * sn) * s, p.y + y * s, p.z + (-x * sn + z * cs) * s]); return out; }
}

export class Stage {
  constructor(canvas, tagBox) {
    this.cv = canvas; this.box = tagBox; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!globalThis.__shot });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam3 = new THREE.PerspectiveCamera(27, 1, .5, 160);
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .38; pm.dispose();
    this.hemi = new THREE.HemisphereLight('#ffffff', '#b9bfe0', .8); const k = this.key = new THREE.DirectionalLight('#fff4e4', 2.55); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -.0006; k.shadow.normalBias = .03; k.shadow.radius = 5;
    this.spot = new THREE.SpotLight('#ffffff', 0, 0, .3, 1, 0); this.scene.add(this.hemi, k, k.target, this.spot, this.spot.target);
    this.gnd = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShadowMaterial({ opacity: .17 })); this.gnd.rotation.x = -PI / 2; this.gnd.receiveShadow = true; this.scene.add(this.gnd);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.actors = []; this.cues = []; this.loops = []; this.keep0 = new Map(); this.warnings = []; this.ln = 0; this.t = 0; this.spin = 0; this.openers = {}; this.per = 95; // room one name tag needs, in px
    this.v = { l: 0, t: 0, r: 0, b: 0 }; this.C = { x: 0, y: .6, z: 0, d: 18, az: -.4, el: .4 }; this.c = { ...this.C }; this.u = { az: 0, el: 0, z: 1 }; this.idle = 9; this.req = null; this.playing = false; this.free = false;
    this.ray = new THREE.Raycaster(); this.ptr = new Map(); this.dpr = Math.min(devicePixelRatio || 1, 2); this.slow = 0; this.bind(); this.resize();
  }
  /* ----- set building ----- */
  clear() { this.world.clear(); this.actors.forEach(a => a.tag?.remove()); this.actors = []; this.cues = []; this.loops = []; this.keep0.clear(); this.hover = this.sel = null; emptyTrash(); this.r.renderLists.dispose(); }
  base(w = 5, d = 0, c) { // giant tablet: round, or a caplet when a depth is given
    c = c || this.theme?.base || K.w; const h = .55; this.bw = w; this.bd = d || w;
    const m = d ? at(ext(() => { const s = new THREE.Shape(), r = Math.min(w, d); const a = w - r, b = d - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); s.closePath(); return s; }, h - .24, c, 'l', .12), 0, -h / 2, 0, 0, -PI / 2) : at(cyl(w, h, c, 'l', { b: .17, n: 96 }), 0, -h, 0);
    m.castShadow = m.receiveShadow = true; this.plinth = m; this.world.add(m); this.gnd.position.y = -h - .3;
    const R = Math.max(w, d) + 2.5, q = this.key.shadow.camera; q.left = -R; q.right = R; q.top = R; q.bottom = -R; q.near = 1; q.far = R * 6; q.updateProjectionMatrix(); this.key.position.set(-R * .75, R * 1.75, R * 1.05); this.key.shadow.needsUpdate = true; return m;
  }
  add(o, x = 0, y = 0, z = 0, a = {}) { const q = new Actor(this, o, x, y, z, a); this.actors.push(q); this.world.add(q.g); return q; }
  loop(f) { this.loops.push(f); }
  floor(R) { this.bare = true; this.bw = R; this.bd = R * .6; this.gnd.position.y = -.02; const r = R + 3, q = this.key.shadow.camera; q.left = -r; q.right = r; q.top = r; q.bottom = -r; q.near = 1; q.far = r * 6; q.updateProjectionMatrix(); this.key.position.set(-r * .75, r * 1.75, r * 1.05); }
  only(...a) { a = a.flat(9); const k = new Set(a); this.actors.forEach(q => { if (!k.has(q) && !q.a.stay) q.size(0); }); return this.show(a); }
  many(list, pos, o = {}) { return list.map((x, i) => { const [n, obj, e] = Array.isArray(x) ? x : ['', x]; return this.add(obj, ...pos[i], { n, ...o, ...e }); }); }
  /* ----- things a beat can do ----- */
  show(...a) { a.flat(9).forEach(q => { if (q) { q.size(q.full); } }); return this; }
  hide(...a) { a.flat(9).forEach(q => q && q.size(0)); return this; }
  lit(...a) { a.flat(9).forEach(q => { if (!q) return; q.lt = ++this.ln; if (this.now && (!q.heard || (q.heard[2] && !this.now[2]))) q.heard = this.now; if (!q.p.s) q.size(q.full); q.lit = true; if (!this.instant) q.pulse = 1; this.last = q; }); return this; }
  dim() { this.actors.forEach(q => q.lit = false); return this; }
  to(a, q, d, arc) { [a].flat(9).forEach(m => m.to(q, d, arc)); return this; }
  set(a, k, v) { const o = a.o || a, id = o.uuid + k; if (!this.keep0.has(id)) this.keep0.set(id, [o, k, o.userData[k]]); o.userData[k] = v; return this; }
  cam(what, az = -25, el = 24, pad = 1.12) { this.req = { what, az, el, pad }; this.fit(); return this; }
  // run fn (or light an actor) when a word is spoken
  say(...p) { for (let i = 0; i < p.length; i += 2) { const t = this.when(p[i]); this.cues.push({ t, h: this.sent, f: this.act(p[i + 1]) }); } return this; }
  in(sec, x) { this.cues.push({ t: this.beat.t + sec, f: this.act(x) }); return this; }
  act(x) { return typeof x === 'function' ? x : () => this.lit(x); }
  seq(list, from = 0, to = .85) { const { t, e } = this.beat, L = list.length; list.forEach((x, i) => this.cues.push({ t: t + (e - t) * (from + (to - from) * i / L), f: this.act(x) })); return this; }
  when(w) { const b = this.beat, W = String(w).toLowerCase(); const find = from => { let n = 0; for (const [s, e, x] of b.c) { const l = x.toLowerCase(), k = l.indexOf(W, Math.max(0, from - n)); if (k >= 0 && n + k >= from) { this.pos = n + k + 1; this.sent = [s, x]; return s + (e - s) * k / l.length - .1; } n += l.length; } return null; };
    let t = find(this.pos || 0); if (t === null) t = find(0); if (t === null) { this.warnings.push(`${this.id} beat ${this.bi}: "${w}" not spoken`); t = b.t + .3; } return Math.max(b.t, t); }
  /* ----- timeline ----- */
  load(id, build, beats) { this.clear(); this.id = id; this.bare = false; this.plinth = null; this.onUpdate = null; this.beats = beats; this.bi = -1; const f = build(this) || []; if (!this.plinth && !this.bare) this.base(); this.fns = f; this.holds = {}; for (const [i, [make, n, info]] of Object.entries(this.openers[id] || {})) this.holds[i] = this.add(make(), 0, 0, 0, { s: 1.4, n, i: info }); this.spin = calm ? 0 : 1; this.actors.forEach(a => a.update(0, this.t)); this.sel = null; this.free = false; }
  runBeat(i) { const was = this.actors.filter(a => a.p.s > 0).map(a => [a, a.p.s]), req = this.req; this.bi = i; this.beat = this.beats[i]; this.pos = 0; this.dim(); this.last = null; const f = this.fns[i]; this.now = this.beat.c[0] ? [this.beat.c[0][0], this.beat.c[0][2], 1] : null; if (f) f(); this.now = null; this.cues.sort((a, b) => a.t - b.t); this.bridge(this.holds[i], was, req); }
  // no empty stage: until the first cue of a point, keep its opening object or the scene before it
  bridge(h, was, req) {
    const c = this.cues[0], b = this.beat, next = this.req; if (!c || this.actors.some(a => a.p.s > 0)) return; if (!h && !was.length) { c.t = Math.min(c.t, b.t + .35); return; } if (c.t - b.t < .7) return;
    if (h) { this.now = b.c[0] && [b.c[0][0], b.c[0][2]]; this.lit(h); this.now = null; this.req = { what: [h], az: -14, el: 14, pad: h.max.x - h.min.x > 3.6 ? 1.35 : 2.1 }; } else { was.forEach(([a, s]) => a.size(s)); this.req = req; } this.fit();
    this.cues.unshift({ t: Math.max(b.t + .3, c.t - .25), f: () => { if (h) { h.size(0); h.lit = false; } else was.forEach(([a]) => a.size(0)); this.req = next; this.fit(); } });
  }
  fire(c) { this.now = c.h || null; c.f(); this.now = null; }
  play(T) { // advance to film time T (seconds inside the chapter)
    while (this.bi + 1 < this.beats.length && T >= this.beats[this.bi + 1].t - .02) { while (this.cues.length) this.fire(this.cues.shift()); this.runBeat(this.bi + 1); }
    while (this.cues.length && this.cues[0].t <= T) this.fire(this.cues.shift());
  }
  seek(T, hard) { this.instant = true; this.cues = []; this.actors.forEach(a => a.reset()); this.keep0.forEach(([o, k, v]) => o.userData[k] = v); this.bi = -1; const n = this.beats.length; let k = 0; while (k + 1 < n && T >= this.beats[k + 1].t - .02) k++;
    for (let i = 0; i <= k; i++) { if (i === k && !hard) this.instant = false; if (i < k) { this.runBeat(i); while (this.cues.length) this.fire(this.cues.shift()); } else { this.runBeat(i); this.instant = true; while (this.cues.length && this.cues[0].t <= T - .4) this.fire(this.cues.shift()); this.instant = false; while (this.cues.length && this.cues[0].t <= T) this.fire(this.cues.shift()); } }
    this.instant = false; if (hard) { this.c = { ...this.C }; } }
  leave() { this.actors.forEach(a => { a.p.s = 0; a.lit = false; }); }
  /* ----- camera ----- */
  fit() {
    const q = this.req; if (!q) return; const W = this.W, H = this.H, v = this.v, w = Math.max(60, W - v.l - v.r), h = Math.max(60, H - v.t - v.b);
    let pts = q.what === null || q.what === undefined ? [[-this.bw, 0, -this.bd], [this.bw, 0, -this.bd], [-this.bw, 0, this.bd], [this.bw, 0, this.bd], [0, 1.9, 0]].map(p => [p[0] * .92, p[1], p[2] * .8]) : flat(q.what).flatMap(a => a.corners ? a.corners() : [a]);
    if (!pts.length) return; const az = q.az * D, el = q.el * D, f = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), u = new THREE.Vector3().crossVectors(f, r);
    const tv = Math.tan(this.cam3.fov * D / 2) * h / H / q.pad, th = Math.tan(this.cam3.fov * D / 2) * w / H / q.pad; const P = pts.map(p => tmp.set(...p).clone()), c = new THREE.Vector3(); P.forEach(p => c.add(p)); c.divideScalar(P.length); let d = 10;
    for (let it = 0; it < 5; it++) { let a = 1e9, b = -1e9, e = 1e9, g = -1e9; d = 0; P.forEach(p => { const x = p.clone().sub(c), X = x.dot(r), Y = x.dot(u), Z = x.dot(f); a = Math.min(a, X); b = Math.max(b, X); e = Math.min(e, Y); g = Math.max(g, Y); d = Math.max(d, Math.abs(X) / th + Z, Math.abs(Y) / tv + Z); }); c.addScaledVector(r, (a + b) / 2 * .8).addScaledVector(u, (e + g) / 2 * .8); }
    d = Math.max(d, 4.2); Object.assign(this.C, { x: c.x, y: c.y, z: c.z, d, az, el }); if (this.first === undefined || calm) { this.first = 1; this.c = { ...this.C }; }
  }
  inset(l, t, r, b) { this.v = { l, t, r, b }; this.fit(); }
  resize() { const b = this.cv.parentElement; this.W = Math.max(1, b.clientWidth); this.H = Math.max(1, b.clientHeight); this.r.setPixelRatio(this.dpr); this.r.setSize(this.W, this.H, false); this.cam3.aspect = this.W / this.H; this.fit(); }
  look(dt) {
    const { c, C, u, v } = this, k = 1 - Math.exp(-dt * 2.3); let da = C.az - c.az; c.az += da * k; for (const q of ['x', 'y', 'z', 'd', 'el']) c[q] += (C[q] - c[q]) * k;
    this.idle += dt; if (this.playing && this.idle > 5 && !this.free) { const j = Math.exp(-dt * .9); u.az *= j; u.el *= j; u.z = 1 + (u.z - 1) * j; }
    const sway = calm ? 0 : Math.sin(this.t * .22) * .035, az = c.az + u.az + sway, el = clamp(c.el + u.el, .04, 1.45), d = c.d * u.z;
    this.cam3.position.set(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d); this.cam3.lookAt(c.x, c.y, c.z);
    const dx = (v.r - v.l) / 2, dy = (v.b - v.t) / 2; this.cam3.setViewOffset(this.W, this.H, dx, dy, this.W, this.H);
  }
  /* ----- frame ----- */
  frame(dt) {
    dt = Math.min(dt, .1); this.t += dt; if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt / 1.1); this.world.rotation.y = -(ease(this.spin)) * 1.1; } else this.world.rotation.y = 0;
    for (const a of this.actors) a.update(dt, this.t); for (const f of this.loops) f(this.t, dt); this.look(dt);
    const L = this.sel || this.last, on = L && L.g.visible ? 1 : 0; this.spot.intensity += (on * 1.5 - this.spot.intensity) * Math.min(1, dt * 3); if (on) { L.g.getWorldPosition(tmp); tmp.y += L.max.y * L.c.s * .4; this.spot.target.position.lerp(tmp, Math.min(1, dt * 4)); this.spot.position.copy(this.spot.target.position).add({ x: -2.5, y: 9, z: 5 }); this.spot.angle = clamp((L.max.x - L.min.x + 1.2) * L.c.s / 14, .1, .5); }
    this.r.render(this.scene, this.cam3); this.tags();
  }
  tags() {
    const out = []; for (const a of this.actors) { const want = a.n && a.g.visible && a.c.s > .3 * a.full && ((a.lit && !a.a.q) || a === this.hover || a === this.sel || a.a.tag); if (!want) { if (a.tag) a.tag.style.display = 'none'; continue; }
      if (!a.tag) { const e = a.tag = document.createElement('div'); e.className = 'tag'; const s = document.createElement('span'); s.textContent = a.n; e.append(s); this.box.append(e); a.tw_ = 0; }
      { const dz = a.max.z - a.min.z, flatish = a.max.y - a.min.y < dz * .4 && dz > 1.4; tmp.set((a.min.x + a.max.x) / 2, a.max.y + (a.a.lift || 0), flatish ? a.min.z : (a.min.z + a.max.z) / 2); } a.g.localToWorld(tmp).project(this.cam3); if (tmp.z > 1) { a.tag.style.display = 'none'; continue; }
      const x = (tmp.x + 1) / 2 * this.W, y = (1 - tmp.y) / 2 * this.H; a.tag.style.display = ''; if (!a.w) { a.w = a.tag.offsetWidth || 80; a.h = a.tag.offsetHeight || 26; } a.tag.classList.toggle('on', a === this.sel || a === this.hover); out.push({ a, x: clamp(x, this.v.l + a.w / 2 + 4, this.W - this.v.r - a.w / 2 - 4), y: Math.max(this.v.t + a.h + 4, y - 8) }); }
    const cap = Math.max(3, Math.round((this.W - this.v.l - this.v.r) / this.per)); if (out.length > cap) { const old = [...out].sort((p, q) => (q.a === this.sel || q.a === this.hover ? 1e9 : q.a.lt || 0) - (p.a === this.sel || p.a === this.hover ? 1e9 : p.a.lt || 0)).slice(cap); old.forEach(p => { p.a.tag.style.display = 'none'; out.splice(out.indexOf(p), 1); }); }
    out.sort((p, q) => q.y - p.y); out.forEach((p, i) => { for (let n = 0; n < 6; n++) { const hit = out.slice(0, i).find(q => Math.abs(q.x - p.x) < (q.a.w + p.a.w) / 2 + 4 && Math.abs(q.y - p.y) < p.a.h + 3); if (!hit) break; p.y = hit.y - p.a.h - 4; } if (p.y - p.a.h < this.v.t && p.a !== this.sel && p.a !== this.hover) p.a.tag.style.display = 'none'; /* pushed up over the title */ p.a.tag.style.transform = `translate(${(p.x - p.a.w / 2).toFixed(1)}px,${(p.y - p.a.h).toFixed(1)}px)`; });
  }
  /* ----- hands ----- */
  hit(x, y) { const b = this.cv.getBoundingClientRect(); this.ray.setFromCamera({ x: (x - b.left) / b.width * 2 - 1, y: -(y - b.top) / b.height * 2 + 1 }, this.cam3); const h = this.ray.intersectObjects(this.actors.filter(a => a.g.visible).map(a => a.g), true); for (const q of h) { let o = q.object; while (o && !o.userData.actor) o = o.parent; const a = o?.userData.actor; if (a && (this.pickAny || a.n)) return a; } return null; }
  bind() {
    const c = this.cv; let last = 0; c.addEventListener('pointerdown', e => { this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.down = { x: e.clientX, y: e.clientY, t: performance.now(), m: 0 }; if (!this.lock) try { c.setPointerCapture(e.pointerId); } catch { } this.idle = 0; });
    c.addEventListener('pointermove', e => { const p = this.ptr.get(e.pointerId); if (!p) { const n = performance.now(); if (e.pointerType === 'mouse' && n - last > 70) { last = n; const h = this.hit(e.clientX, e.clientY); if (h !== this.hover) { this.hover = h; c.style.cursor = h ? 'pointer' : this.lock ? 'default' : 'grab'; this.over?.(h); } } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; if (this.ptr.size === 2) { const o = [...this.ptr.entries()].find(q => q[0] !== e.pointerId)[1], a = Math.hypot(p.x - o.x, p.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (a > 10) this.zoom(a / b); } else if (!this.lock) { this.u.az -= dx * .0065; this.u.el = clamp(this.u.el + dy * .005, -1.4, 1.4); } p.x = e.clientX; p.y = e.clientY; if (this.down) this.down.m += Math.abs(dx) + Math.abs(dy); this.idle = 0; this.moved?.(); });
    const up = e => { this.ptr.delete(e.pointerId); const d = this.down; if (d && e.type === 'pointerup' && d.m < 9 && performance.now() - d.t < 600) { const a = this.hit(e.clientX, e.clientY); this.pick?.(a); } if (!this.ptr.size) this.down = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { this.hover = null; this.over?.(null); });
    c.addEventListener('wheel', e => { if (this.lock) return; e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -80, 80) * .0022)); this.idle = 0; this.moved?.(); }, { passive: false });
  }
  zoom(f) { this.u.z = clamp(this.u.z * f, .32, 2.2); this.idle = 0; }
  home() { this.u = { az: 0, el: 0, z: 1 }; }
}
