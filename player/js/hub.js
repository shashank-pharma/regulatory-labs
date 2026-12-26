// Small worlds in a row, one for each unit shown. They sway a little at the start, then rest.
import { calm } from './engine.js';
export function worlds(s, W, still) { // W: [make, unit number]
  s.floor(9); const n = W.length, a = W.map(([f, u], i) => { const q = s.add(f(), (i - (n - 1) / 2) * 3.5, 0, 0, { on: 1, n: 'Unit ' + u, q: 1, s: 1.02 }); q.unit = u; return q; });
  if (!calm && !still) { let e = 0; s.loop((t, dt) => { e += dt; a.forEach((q, i) => { q.o.rotation.y = Math.sin(e * .7 + i * 1.3) * .38 * Math.max(0, 1 - e / 7); }); }); } return [];
}
