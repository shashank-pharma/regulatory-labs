// Objects that stand on the stage while a point opens, until its first named object arrives.
// chapter: { point number: [object, name, text for its card] }
import * as P from 'player/props.js';
const { K, grp, at, sc } = P;
const word = (t, c, w = 3.2) => () => P.block(t, c, w, 1.3, .8, { max: .8 }), row = (g, ...o) => grp(...o.map((x, i) => at(x, (i - (o.length - 1) / 2) * g, 0, 0)));
export const HOLDS = {
  'u1-01': { 1: [word('cGMP', K.yel), 'current Good Manufacturing Practice'] },
  'u1-09': { 7: [() => P.book(K.blue, 'GAMP 5\n2022', 1.2, 1.5), 'Second edition'] },
  'u1-11': { 2: [() => P.book(K.pea, 'Rules', 1.2, 1.5), 'A set of rules gives the class'] },
  'u1-12': { 1: [() => P.clock(), 'The clock depends on the harm'], 4: [() => row(1.1, P.inspector(), P.clip({ t: 'Audit' })), 'Auditing a manufacturer'], 5: [() => row(1.1, P.person({ c: K.pea }), P.clip({ t: 'Clinical data' })), 'Clinical evidence'] },
  'u2-01': { 1: [word('GLP', K.yel, 2.6), 'Good Laboratory Practice'], 3: [word('Non-clinical', K.sky, 3.6), 'Before, or outside, human trials'], 5: [() => row(1.4, P.calendar('1970s', K.red), P.stand(P.paper({ t: 'Safety data', big: '???', bc: K.red }))), 'False and poor data'] },
  'u2-07': { 1: [() => row(1.3, P.binder(K.lil, 'Records', 1.2, .6), P.stand(P.paper({ t: 'Raw data', sig: 1 })), P.computer('', P.chart())), 'Written and electronic records'] },
  'u2-11': { 7: [() => grp(at(P.block('Study by study', K.g1, 2.6, .8, .6), -2.1, 0, 0), at(P.arrow(K.ink, .8), 0, .4, 0), at(P.block('Risk-based system', K.grn, 2.9, .8, .6), 2.2, 0, 0)), 'Where GLP is going'] },
  'u3-01': { 1: [word('GALP', K.yel), 'Good Automated Laboratory Practices'] },
  'u3-06': { 1: [() => row(1.5, P.computer('Record'), P.server('#4a55b5', 1.5)), 'Electronic records required by FDA rules'] },
  'u4-04': { 3: [() => P.carton('Drug\nsample', K.sea), 'Samples and resale'], 6: [() => P.warn(), 'If the rules are broken'] },
  'u4-07': { 0: [() => P.stand(P.paper({ t: 'Record', sig: 1 })), 'If it isn’t written, it didn’t happen'] },
  'u4-11': { 2: [() => row(1.1, P.vial('Vaccine', '#ffe9b0', K.yel), P.thermo(.3)), 'A shipping temperature in the rules'] },
  'u4-13': { 6: [() => grp(P.warehouseB(K.w, K.yel), at(P.cloud('#8b90a8', 1.1), 0, 2.1, .2), at(P.drop(K.blue, .4), -.5, 1.7, .6), at(P.drop(K.blue, .4), .5, 1.8, .6)), 'A disaster at the warehouse'] },
  'u5-01': { 4: [() => P.tablet(K.w, .9), 'Quality is built in'], 5: [() => P.book(K.lil, 'ICH\nQ10', 1.2, 1.5), 'Pharmaceutical quality system'] },
  'u5-02': { 1: [() => P.book(K.sky, 'ICH\nQ9', 1.2, 1.5), 'Quality risk management'], 2: [word('FMEA', K.yel), 'Failure mode and effects analysis'] },
  'u5-03': { 1: [() => row(1.6, P.book(K.sky, 'ISO\n9001', 1.2, 1.5), P.book(K.lil, 'ICH\nQ10', 1.2, 1.5)), 'Where its ideas are found'] },
  'u5-12': { 6: [() => grp(...['Purpose', 'Method', 'Protocol', 'Tests', 'Report'].map((t, i) => at(P.block(t, [K.sky, K.lil, K.yel, K.pink, K.pea][i], 1.5, .4 + i * .22, .9, { max: .34 }), (i - 2) * 1.56, 0, 0))), 'The path'] },
  'u5-15': { 1: [() => grp(at(P.box(1.9, 1.9, 1.9, '#e2f4ff', 'g', .05), 0, 0, 0), ...[...Array(26)].map((_, j) => at(P.sph(.05, K.g3, '', 8), Math.sin(j * 12.9) * .8, .15 + (j * .618 % 1) * 1.6, Math.cos(j * 7.7) * .8))), 'One cubic metre of air'] },
  'u5-17': { 1: [() => row(2.9, P.block('27 members', K.sky, 2.6, 1, .7), P.block('44 observers', K.lil, 2.6, 1, .7)), 'ICH in November 2026'] },
  'u5-19': { 1: [() => P.shield(K.sea, 'Safe', 1.3), 'For the whole device life'], 5: [() => P.cert('13485'), 'The certificate'] },
  'u5-20': { 2: [() => P.factory(K.w, K.pea), 'The earlier Schedule M-III'], 4: [() => P.cert('Licence'), 'The licence depends on the class'] },
};
