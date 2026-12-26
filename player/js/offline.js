// "Save for offline" on the subject page, and the note that a new version is ready. sw.js gives out what is saved here.
// A file is stored under its fingerprint. Only when every file of a version is there does "list" point to it, so half a download is never played and an update never mixes with old files.
import { $, el, btn } from './dom.js';
const STORE = 'mra-films', at = x => new URL('saved/' + x, document.baseURI).href, can = !!(navigator.serviceWorker && globalThis.caches && globalThis.crypto?.subtle); // these need https or localhost
const print = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
const list = async (q = '') => { const r = await fetch('files.json' + q, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
const mb = n => n < 1e6 ? Math.max(.1, n / 1e6).toFixed(1) : String(Math.round(n / 1e6)), size = L => L.reduce((s, [, [, n]]) => s + n, 0);
const wait = ms => new Promise(r => setTimeout(r, ms));

let X, reading, mine, live, rec, have = new Set(), all = 0, got = 0, stop = null, trouble = '', sure = false, tick = () => { }; // mine: the version of this page. live: the one online. rec: the complete saved one
const need = l => Object.entries({ ...l.app, ...l.subjects[X.id] }), left = l => need(l).filter(([, [h]]) => !have.has(h));

export async function start(x, r) { // x: the subject. r: is a film open now?
  X = x; reading = r; if (!can) return; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(console.warn);
  mine = await list().catch(() => null); if (!mine) return; await look(); $('#offline').addEventListener('keydown', e => { if (e.key === 'Escape' && sure) { sure = false; draw(); } }); addEventListener('online', look); addEventListener('pageshow', look); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
}
export async function look() { // what is saved, and is there something newer?
  if (!mine || stop) return; live = await list('?now').catch(() => live) || mine; if (stop) return;
  const c = await caches.has(STORE) && await caches.open(STORE); rec = c ? await (await c.match(at('list')))?.json() : null; have = new Set(c ? (await c.keys()).map(k => k.url.split('/').pop()) : []);
  if (rec && left(rec.list).length) rec = null; all = size(need(live)); got = all - size(left(live)); draw();
}
export const moved = async () => !!mine && await list('?now').then(l => l.v !== mine.v, () => false); // is another version online than the one of this page?

async function load(l) {
  const c = await caches.open(STORE), todo = left(l), q = stop.signal; all = size(need(l)); got = all - size(todo); tick();
  const get = async u => { const go = () => fetch(u, { cache: 'no-store', signal: q }); const r = await go().catch(async e => { if (q.aborted) throw e; await wait(1000); return go(); }); if (!r.ok) throw new Error(r.status === 404 ? 'changed' : r.status); return [await r.arrayBuffer(), r]; };
  const line = async () => { for (let f; (f = todo.shift());) { const [p, [h, n]] = f, [b, r] = await get(`${p}?v=${h}`); if (await print(b) !== h) throw new Error('changed'); q.throwIfAborted(); await c.put(at(h), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '' } })); have.add(h); got += n; tick(); } };
  await Promise.all([line(), line(), line()]);
}
async function save() { // starts, or goes on where it stopped
  if (stop) return; stop = new AbortController(); trouble = ''; sure = false; navigator.storage?.persist?.().catch(() => { }); draw(); // persist: asks the browser not to clear it when space is short
  try {
    let l = await list('?now'); try { await load(l); } catch (e) { if (e.message !== 'changed') throw e; l = await list('?now'); await load(l); } // the site changed while saving: go on with the newer list
    const c = await caches.open(STORE); await c.put(at('list'), Response.json({ id: X.id, list: l })); const ok = new Set(need(l).map(([, [h]]) => at(h)).concat(at('list'))); for (const k of await c.keys()) if (!ok.has(k.url)) await c.delete(k); // shortcut: one saved subject at a time, keep a list for each when a second subject is added
  } catch (e) { trouble = e.name === 'AbortError' ? 'stop' : e.name === 'QuotaExceededError' ? 'full' : e.message === 'changed' ? 'changed' : 'net'; }
  stop.abort(); stop = null; await look(); return !trouble;
}
async function remove() { sure = false; trouble = ''; await caches.delete(STORE); await look(); }
async function update() { if (rec && !await save()) return; if (mine.v !== live.v && !reading()) location.reload(); } // never while a film is open: the note is still there afterwards

/* ---------- what the person sees ---------- */
function put(box, title, text, buttons, bar) { // keeps the keyboard in the box when its buttons change
  const was = box.contains(document.activeElement), d = el('div', 'off-t'), r = el('div', 'off-b'); d.append(el('b', '', title), el('span', '', text)); if (bar) d.append(bar); r.append(...buttons); box.replaceChildren(d, r); box.hidden = false; box.classList.toggle('sure', sure); if (was) (sure ? r.lastChild : r.firstChild)?.focus({ preventScroll: true }); // sure: a second quick press must not remove anything
}
let said = ''; const say = t => { if (t !== said) $('#off-say').textContent = said = t; };
function draw() {
  const box = $('#offline'), top = $('#newer'), newer = mine.v !== live.v || (rec && rec.list.v !== live.v), of = `${mb(got)} of ${mb(all)} MB`, again = btn('btn ink', 'Continue saving', save), drop = t => btn('btn line', t, () => { sure = true; draw(); });
  const why = { net: ['', 'Check your connection'], full: ['Not enough space on this device', `Free ${mb(all - got)} MB`], changed: ['Some files could not be checked', 'Wait a few minutes'] }[trouble]; tick = () => { };
  if (stop) {
    const p = el('progress'), t = () => `${rec ? 'Updating' : 'Saving'}: ${mb(got)} of ${mb(all)} MB`; p.setAttribute('aria-label', 'Saved so far'); put(box, t(), 'Keep the app open. You can watch a film meanwhile.', [btn('btn ink', rec ? 'Stop updating' : 'Stop saving', () => stop?.abort())], p);
    tick = () => { p.max = all; p.value = got; box.querySelector('b').textContent = t(); if (rec) top.querySelector('b').textContent = t(); }; tick(); say(rec ? 'Updating the saved films' : 'Saving the films');
  } else if (sure) put(box, `Remove the saved films of ${X.name}?`, `This frees ${mb(rec ? size(need(rec.list)) : got)} MB. Your progress stays. You can save them again later.`, [btn('btn ink', 'Remove saved films', remove), btn('btn line', 'Keep saved films', () => { sure = false; draw(); })]);
  else if (rec) put(box, `Saved on this device (${mb(size(need(rec.list)))} MB)`, 'All films and voices work without internet. Videos from faculty still need it.', [drop('Remove saved films')]);
  else if (why) put(box, trouble === 'net' ? `The connection broke at ${of}` : why[0], `The saved part is kept. ${why[1]}, then continue.`, got ? [again, drop('Remove saved part')] : [again]);
  else if (got > 0) put(box, `${of} saved`, 'The films do not work without internet yet.', [again, drop('Remove saved part')]);
  else put(box, 'Watch without internet', 'Keep all films and voices of this subject on this device.', [btn('btn ink', `Save for offline (${mb(all)} MB)`, save)]);
  if (!stop) say(box.querySelector('b').textContent);

  if (!newer) { top.hidden = true; return; } const more = rec ? size(left(live)) : 0;
  if (stop) put(top, 'Updating', 'The old version works until the new one is complete.', []); else put(top, why && rec ? 'The update is not finished' : 'A new version is ready', why && rec ? `The old version still works. ${why[1]}, then try again.` : more ? `Updating your saved films needs ${mb(more)} MB.` : 'The page opens again. Your progress stays.', [btn('btn ink', 'Update now', update)]);
}
