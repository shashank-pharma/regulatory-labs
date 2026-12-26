// One small world for each unit, shown on the start page.
import * as P from 'player/props.js';
const { K, grp, at, sc } = P;
const disc = (c, ...o) => grp(at(P.cyl(1.5, .34, c, 'l', { b: .12, n: 72 }), 0, 0, 0), ...o.map(q => { q.position.y += .34; return q; }));
export const WORLDS = [
  () => disc('#62C4EE', at(sc(P.factory(K.w, '#2E86C9'), .9), -.1, 0, -.35), at(P.tablet(K.w, .34), .85, 0, .8), at(P.tablet(K.yel, .26), .25, 0, 1.02), at(P.capsule(K.red, K.w, .5), -.75, .12, .85)),
  () => disc('#B9A6F6', at(P.microscope(), -.62, 0, .1), at(sc(P.clip({ t: 'SOP' }), .85), .1, 0, -.75), at(P.flask(K.pink, 1), .78, 0, -.15), at(sc(P.rat(), .9), .35, 0, .85, .5)),
  () => disc('#23296B', at(P.server('#4A55B5', 1.7), -.5, 0, -.35), at(P.server('#4A55B5', 1.35), .42, 0, -.4), at(P.lock(K.yel), .55, 0, .7), at(P.finger(), -.55, 0, .8)),
  () => disc('#FF9E7A', at(sc(P.warehouseB(K.w, '#D9542B'), .78), -.35, 0, -.55), at(P.road(2.7, .8), 0, 0, .7), at(sc(P.truck(K.w, 0, 'Pharma'), .55), .15, .05, .7)),
  () => disc('#3EC3B2', at(P.computer('', P.chart()), -.2, 0, -.5), at(sc(P.gauge(.62), .62), -.85, 0, .7), at(P.gear('#0E7F72', .36), .35, 0, .85), at(sc(P.press(), .62), .95, 0, .1)),
];
