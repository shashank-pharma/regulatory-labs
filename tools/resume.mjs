// "Continue" must start at the saved second: 10 presses on the normal page, and 10 while the audio is slow to load.
import { chromium } from 'playwright'; import fs from 'fs';
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
async function press(slow) {
  const c = await b.newContext({ serviceWorkers: 'block' }), p = await c.newPage(); await p.addInitScript(() => localStorage.setItem('mra101t-3d', JSON.stringify({ pos: { 2: [4, 20] }, seen: {}, rate: 1, cc: true })));
  if (slow) await p.route('**/audio/u*.mp3', async r => { // no ready copy, and the file itself comes late
    if (r.request().resourceType() !== 'media') return r.abort(); await new Promise(f => setTimeout(f, 700)); const d = fs.readFileSync('content/sem1/mra101t/audio/' + r.request().url().split('/').pop()), a = +(r.request().headers().range?.match(/\d+/)?.[0] || 0);
    r.fulfill({ status: 206, headers: { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${d.length - 1}/${d.length}` }, body: d.subarray(a) }).catch(() => { }); });
  await p.goto((process.env.SITE || 'http://localhost:8123/') + '#mra101t'); await p.waitForFunction(() => globalThis.__film?.st, null, { timeout: 10000 }); await p.locator('.unit a[href*="unit2"]', { hasText: 'Continue' }).click(); await p.waitForFunction(() => __film.F.mode === 'film' && !__film.au.paused && __film.au.readyState > 2 && __film.au.currentTime > 0, null, { timeout: 20000 });
  await p.waitForTimeout(500); const r = await p.evaluate(() => [__film.F.k + 1, __film.F.T, __film.au.currentTime]); await c.close(); return r;
}
let bad = 0; // two pages at a time: Python's small server drops connections above that
for (const slow of [false, true]) { const r = []; for (let i = 0; i < 10; i += 2) r.push(...await Promise.all([press(slow), press(slow)])); const no = r.filter(([k, T, a]) => k !== 5 || T < 19.5 || T > 24 || Math.abs(T - a) > .5); bad += no.length; console.log(slow ? 'slow audio:' : 'normal:', r.length - no.length, 'of', r.length, 'near 20  ', r.map(x => x[1].toFixed(1)).join(' ')); }
await b.close(); process.exit(bad ? 1 : 0);
