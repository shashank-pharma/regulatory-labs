// "Your turn": runs short hands-on tasks on the same 3D stage as the films. The tasks themselves are in each subject's scenes/tasks.js.
import * as P from './props.js';
const { K } = P;

export function run(id, g, st, ui) {
  let k = 0, right = 0, tries = 0, A = [], busy = false, apply; const beats = [{ t: 0, e: 9e9, c: [[0, 1, g.q]] }], T = [];
  const later = (f, ms) => T.push(setTimeout(f, ms)), quit = () => { T.forEach(clearTimeout); st.pickAny = false; };
  const load = f => { st.load(id + '-play', f, beats); st.seek(0, true); st.pickAny = true; st.home(); };
  const done = (h, t) => { ui.result(h, t); };
  if (g.kind === 'sort') {
    let bins = [], cur = null; const n = g.bins.length;
    load(s => { s.base(Math.max(4.6, n * 1.45), 3.8); bins = g.bins.map(([t, c], i) => s.add(P.pod(c, 1.08, .34, ''), (i - (n - 1) / 2) * 2.7, 0, 1.6, { n: t, on: 1, tag: 1 })); A = g.items.map(([, o]) => s.add(o(), 0, 1.3, -1.2, { s: 1.4 })); const p = s.add(P.pod(K.w, 1.25, 1.3), 0, 0, -1.2, { on: 1 }); s.cam([...bins, [0, 3.2, -1.2], p], 0, 20, 1.06); });
    const next = () => { busy = false; if (k >= g.items.length) return done(`${right} of ${g.items.length} right`, right === g.items.length ? 'All correct, on the first try.' : 'Try it once more, or go on with the film.'); cur = A[k]; cur.o.rotation.y = 0; st.show(cur); ui.ask(g.items[k][0], `${k + 1} of ${g.items.length}`, g.bins.map(b => b[0]), choose); tries = 0; };
    const choose = i => { if (busy) return; const [, , a, why] = g.items[k]; bins[i].pulse = 1; if (i === a) { busy = true; if (!tries) right++; st.to(cur, { x: bins[i].p.x, y: .34, z: 1.6, s: .75 }, .8, 1.4); cur.size(.75); ui.feedback(true, why, () => { st.hide(cur); k++; next(); }); } else { tries++; cur.tw = null; cur.pulse = 1; ui.feedback(false, `“${g.bins[i][0]}” is not right here. Try another one.`); } };
    st.pick = a => { const i = bins.indexOf(a); if (i >= 0) choose(i); }; next();
  } else if (g.kind === 'order') {
    const S = g.steps, n = S.length, C = [K.sky, K.lil, K.pea, K.sea, K.yel, K.pink, K.g1], mix = S.map((_, i) => i); do mix.sort(() => Math.random() - .5); while (mix[0] === 0 || mix.every((v, i) => v === i)); let B = []; const goal = i => g.shape === 'v' ? [[-3.4, 2.7, -1], [-2.2, 1.45, -1], [-1, .2, -1], [1, .2, -1], [2.2, 1.45, -1], [3.4, 2.7, -1]][i] : g.shape === 'stairs' ? [(i - (n - 1) / 2) * 1.75, i * .42, -1.2] : [(i - (n - 1) / 2) * 1.75, .8 + (i % 2) * .7, -1.4];
    load(s => { s.base(6.8, 4.4); B = S.map((t, i) => { const q = mix.indexOf(i); return s.add(P.block(t, C[i % 7], 1.6, .8, .7), (q - (n - 1) / 2) * 1.8, 0, 2, { on: 1, n: t, q: 1 }); }); s.cam([...B, [-4.2, 3.4, -1.2], [4.2, 3.4, -1.2]], 0, 20, 1.04); });
    const tap = i => { if (busy || i < k) return; if (i === k) { const p = goal(i); st.to(B[i], { x: p[0], y: p[1], z: p[2] }, .8, .9); k++; ui.feedback(true, k < n ? `${S[i]} is right. What comes next?` : g.end); ui.used(i); if (k === n) later(() => done('In the right order', g.end), 1400); } else { B[i].pulse = 1; ui.feedback(false, `${S[i]} comes later.`); } };
    st.pick = a => { const i = B.indexOf(a); if (i >= 0) tap(i); }; ui.ask('', '', mix.map(i => S[i]), j => tap(mix[j]), mix);
  } else if (g.kind === 'spot') {
    const bad = g.items.filter(i => i[4]).length, F = new Set(); load(s => { s.base(6, 3.8); s.add(P.room(10.4, 5.4, g.room, { h: 1.7 }), 0, 0, 0, { on: 1 }); A = g.items.map(([t, o, x, z, , , y]) => s.add(o(), x, .1 + (y || 0), z, { on: 1, n: '', q: 1 })); s.cam([[-5.2, 0, -2.6], [5.2, 0, 2.7], [0, 2, -2.4]], 12, 32, 1.02); });
    const see = i => { const [t, , , , b, why] = g.items[i], a = A[i]; a.pulse = 1; if (b && !F.has(i)) { F.add(i); a.n = t; a.a.q = 0; a.lit = true; a.lt = ++st.ln; ui.count(F.size, bad); } ui.feedback(!!b, `${t}. ${why}`); if (F.size === bad) later(() => done(`All ${bad} problems found`, 'An inspector would write each of these down.'), 1800); };
    st.pick = a => { const i = A.indexOf(a); if (i >= 0) see(i); }; ui.ask('Turn the room, zoom in, and tap anything that looks wrong.', '', ['Show me one'], () => { const i = g.items.findIndex((x, j) => x[4] && !F.has(j)); if (i >= 0) see(i); }); ui.count(0, bad);
  } else { load(s => { apply = g.build(s); }); st.pick = () => { }; const L = g.multi || [['', g.min, g.max, g.val, g.step || 1, g.unit]]; ui.dial(L, (...v) => { const r = apply(...v); ui.read(r[0], r[1]); }); }
  return quit;
}
