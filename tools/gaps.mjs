// Runs every chapter on a fast clock and lists the stretches with an empty stage, wrong cue words and errors.
// node tools/gaps.mjs [units, or all] [shortest gap in seconds] [subject]
import { chromium } from 'playwright';
const [, , which = 'all', gap = 2.5, subject = 'mra101t'] = process.argv, min = +gap;
const b = await chromium.launch({ channel:'chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--mute-audio'] }); const p = await b.newPage({ viewport:{ width:500, height:400 } }); p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.addInitScript(() => { globalThis.requestAnimationFrame = f => 0; }); await p.goto((process.env.SITE || 'http://localhost:8123/') + '#' + subject); await p.waitForFunction(() => globalThis.__film?.st, null, { timeout:60000, polling:200 });
const units = which === 'all' ? await p.evaluate(() => __film.X.units.map(q => q.u)) : which.split(',').map(Number);
for (const u of units) { const r = await p.evaluate(async ([u, min]) => { const st = __film.st, S = (await import(__film.X.file('scenes/u' + u + '.js'))).default, D = await (await fetch(__film.X.file('data/u' + u + '.json'))).json(), out = []; st.theme = { base: '#fff' };
  for (const c of D) { try { st.warnings = []; st.load(c.id, S[c.id], c.beats); let a = null; const end = T => { if (a !== null && T - a >= min) out.push(`${c.id}  ${a.toFixed(1)} to ${T.toFixed(1)}  "${c.beats.flatMap(b => b.c).find(s => s[1] > a)?.[2].slice(0, 70)}"`); a = null; }; for (let T = 0; T < c.d - .5; T += .25) { st.play(T); const n = st.actors.filter(q => q.p.s > 0).length; if (!n) { if (a === null) a = T; } else end(T); } end(c.d - .5); if (st.warnings.length) out.push(c.id + ' WARN ' + st.warnings.join(' | ')); } catch (e) { out.push(c.id + ' ERROR ' + e.message); } } return out; }, [u, min]); console.log('Unit', u, r.length ? '\n  ' + r.join('\n  ') : 'no gaps'); }
await b.close();
