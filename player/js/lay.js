// small layout helpers shared by all sets
export const ring = (n, r, from = 0, span = 360) => [...Array(n)].map((_, i) => { const a = (from + i * span / (span >= 360 ? n : Math.max(1, n - 1))) * Math.PI / 180; return [Math.sin(a) * r, 0, Math.cos(a) * r]; });
export const row = (n, gap = 1.6, z = 0, y = 0) => [...Array(n)].map((_, i) => [(i - (n - 1) / 2) * gap, y, z]);
export const grid = (n, cols, gx = 1.6, gz = 1.6, z0 = 0) => [...Array(n)].map((_, i) => { const r = Math.floor(i / cols), rows = Math.ceil(n / cols), c = r === rows - 1 ? n - r * cols : cols; return [((i % cols) - (c - 1) / 2) * gx, 0, z0 + (r - (rows - 1) / 2) * gz]; });
export const zig = (n, gap, z0, dz) => [...Array(n)].map((_, i) => [(i - (n - 1) / 2) * gap, 0, z0 + (i % 2 ? dz : 0)]);
import * as P from './props.js'; const { K, grp, at } = P;
// a cut-away building: spec = { key: { p:[x,z], c:colour, w, d, wall, dress(put) } }
export function rooms(s, spec, W, Dp, part = '') { s.base(W, Dp); const R = {};
  for (const k in spec) { const q = spec[k], w = q.w || 3.7, d = q.d || 3.2, r = q.wall === 0 ? grp(P.box(w, .1, d, q.c, '', .04)) : P.room(w, d, q.c, { h: q.h || .95, wall: q.wc || K.w }); if (q.t !== '') r.add(at(P.sign(q.t || k, q.tw || .72, .72, { clear: 1, wt: 800, max: .95 }), w / 2 - .5 - (q.tw ? q.tw / 2 - .36 : 0), .112, d / 2 - .48, 0, -Math.PI / 2)); R[k] = s.add(r, q.p[0], 0, q.p[1], { on: 1, stay: 1, n: q.n || '', i: q.i || '' }); }
  R.put = (k, o, dx, dz, a = {}) => s.add(o, spec[k].p[0] + dx, .1 + (a.y || 0), spec[k].p[1] + dz, { on: 1, stay: 1, ...a });
  R.see = (k, az = 28, el = 36, pad = 1.1, x) => { const L = [k].flat().flatMap(j => { const q = spec[j], w = (q.w || 3.7) / 2, d = (q.d || 3.2) / 2; return [[q.p[0] - w, 0, q.p[1] - d], [q.p[0] + w, 0, q.p[1] + d], [q.p[0], 1.5, q.p[1] - d * .7]]; }); s.cam([...L, ...(x || [])], az, el, pad); };
  for (const k in spec) if (!part.includes(k) && spec[k].dress) spec[k].dress((o, dx, dz, a) => R.put(k, o, dx, dz, a)); return R; }
export const on = (o, c = K.w, r = .62) => grp(P.pod(c, r, .2), at(o, 0, .2, 0));
export const years = (s, L, r = 3.5, sp = 124, cs = [K.pea, K.lil, K.blue, K.sea, K.yel, K.pink]) => L.map(([y, n, i], k) => { const p = ring(L.length, r, -sp / 2, sp)[k]; return s.add(P.calendar(y, cs[k % 6]), ...p, { n, i: i || '', s: 1.25, ry: Math.atan2(p[0], p[2]) * .5 }); });
