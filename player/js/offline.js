// "Save for offline" on the subject page, and the note that a new version is ready. sw.js gives out what is saved here.
// A file is stored under its fingerprint. Only when every file of a version is there does "list" point to it, so half a download is never played and an update never mixes with old files.
import { $, el, btn } from './dom.js';
const STORE = 'mra-films', at = x => new URL('saved/' + x, document.baseURI).href, can = !!(navigator.serviceWorker && globalThis.caches && globalThis.crypto?.subtle); // these need https or localhost
const print = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
const LIMIT = 20000, TRIES = 3; // ms without any new data before a request is stopped; how often a file is tried
async function read(u, q, on) { // on: called with the size of every piece. The time starts again with each piece, so a slow connection that still brings data is never stopped
  q?.throwIfAborted(); const c = new AbortController(), no = () => c.abort(); let t; const alive = () => { clearTimeout(t); t = setTimeout(no, LIMIT); }; q?.addEventListener('abort', no); alive();
  try {
    const r = await fetch(u, { cache: 'no-store', signal: c.signal }); if (!r.ok) throw new Error(r.status === 404 ? 'changed' : r.status); alive();
    const L = [], s = r.body.getReader(); for (let p; !(p = await s.read()).done;) { alive(); L.push(p.value); on?.(p.value.length); } return new Blob(L, { type: r.headers.get('content-type') || '' });
  } finally { clearTimeout(t); q?.removeEventListener('abort', no); }
}
const list = async (n = '', q) => JSON.parse(await (await read('files.json' + n, q)).text());
const mb = n => n < 1e6 ? Math.max(.1, n / 1e6).toFixed(1) : String(Math.round(n / 1e6)), size = L => L.reduce((s, [, [, n]]) => s + n, 0);
const wait = (ms, q) => new Promise((ok, no) => { setTimeout(ok, ms); q.addEventListener('abort', () => no(q.reason), { once: true }); });

let X, reading, mine, live, rec, have = new Set(), all = 0, got = 0, fly = 0, beat = 0, stop = null, trouble = '', sure = false, later = false, tick = () => { }; // mine: the version of this page. live: the one online. rec: the complete saved one. fly: bytes of files that are not complete yet. beat: when the last piece came
const need = l => Object.entries({ ...l.app, ...l.subjects[X.id] }), left = l => need(l).filter(([, [h]]) => !have.has(h));

export async function start(x, r) { // x: the subject. r: is a film open now?
  X = x; reading = r; if (!can) return; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(console.warn);
  mine = await list().catch(() => null); if (!mine) return; $('#offline').addEventListener('keydown', e => { if (e.key === 'Escape' && sure) { sure = false; draw(); } }); addEventListener('online', () => trouble === 'net' ? save() : look()); addEventListener('pageshow', look); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  new ResizeObserver(() => { document.documentElement.style.scrollPaddingTop = $('#newer').offsetHeight + 'px'; }).observe($('#newer')); // so that a jump or the Tab key never puts something behind the note
  await look();
}
export async function look() { // what is saved, and is there something newer? First what this device knows, because the answer from the internet can take long
  if (!mine || stop) return; live ||= mine; await seen(); const l = await list('?now').catch(() => null); if (l) live = l; await seen();
}
async function seen() {
  const c = await caches.has(STORE) && await caches.open(STORE), r = c ? await (await c.match(at('list')))?.json() : null, h = new Set(c ? (await c.keys()).map(k => k.url.split('/').pop()) : []); if (stop) return;
  have = h; rec = r && !left(r.list).length ? r : null; all = size(need(live)); got = all - size(left(live)); draw();
}
export const moved = async () => !!mine && await list('?now').then(l => l.v !== mine.v, () => false); // is another version online than the one of this page?

async function load(l) {
  const c = await caches.open(STORE), todo = left(l), q = stop.signal; all = size(need(l)); got = all - size(todo); fly = 0; tick();
  const get = async u => {
    for (let i = 1; ; i++) {
      let part = 0; try { return await read(u, q, n => { part += n; fly += n; beat = Date.now(); tick(); }); } catch (e) { fly -= part; if (q.aborted || e.message === 'changed') throw e; if (i === TRIES) throw new Error('net'); }
      await wait(i * 2000, q);
    }
  };
  const line = async () => { for (let f; (f = todo.shift());) { const [p, [h, n]] = f, b = await get(`${p}?v=${h}`); if (await print(await b.arrayBuffer()) !== h) throw new Error('changed'); q.throwIfAborted(); await c.put(at(h), new Response(b, { headers: { 'content-type': b.type } })); have.add(h); fly -= b.size; got += n; tick(); } };
  const bad = (await Promise.allSettled([line(), line(), line()])).find(x => x.reason); if (bad) throw bad.reason; // a file that fails ends its own line, the other lines go on to the end
}
async function save() { // starts, or goes on where it stopped
  if (stop) return; stop = new AbortController(); trouble = ''; sure = false; const q = stop.signal, watch = setInterval(() => tick(), 1000); beat = Date.now(); navigator.storage?.persist?.().catch(() => { }); draw(); // persist: asks the browser not to clear it when space is short
  try {
    let l = live = await list('?now', q); try { await load(l); } catch (e) { if (e.message !== 'changed') throw e; l = live = await list('?now', q); await load(l); } // the site changed while saving: go on with the newer list
    const c = await caches.open(STORE); await c.put(at('list'), Response.json({ id: X.id, list: l })); const ok = new Set(need(l).map(([, [h]]) => at(h)).concat(at('list'))); for (const k of await c.keys()) if (!ok.has(k.url)) await c.delete(k); // shortcut: one saved subject at a time, keep a list for each when a second subject is added
  } catch (e) { trouble = q.aborted ? 'stop' : e.name === 'QuotaExceededError' ? 'full' : e.message === 'changed' ? 'changed' : 'net'; }
  clearInterval(watch); stop.abort(); stop = null; await seen(); return !trouble;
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
  const off = !navigator.onLine, net = off ? 'No internet just now.' : 'The connection is too slow just now.', self = off ? ' It goes on by itself when you are online again.' : '', why = { net, full: `Not enough space on this device. Free ${mb(all - got)} MB, then try again.`, changed: 'Some files could not be checked. Wait a few minutes, then try again.' }[trouble]; tick = () => { };
  if (stop) {
    const p = el('progress'), word = rec ? 'Updating' : 'Saving', t = () => `${word}: ${((got + fly) / 1e6).toFixed(1)} of ${mb(all)} MB`; p.setAttribute('aria-label', 'Saved so far'); put(box, t(), '', [btn('btn ink', rec ? 'Stop updating' : 'Stop saving', () => stop?.abort())], p);
    tick = () => {
      const idle = Date.now() - beat > 5000; p.max = all; p.value = got + fly; box.querySelector('b').textContent = t(); box.querySelector('span').textContent = idle ? 'Waiting for the connection. It goes on by itself.' : 'Keep the app open. You can watch a film meanwhile.'; if (idle) say('Waiting for the connection');
      if (rec && !top.hidden) { top.querySelector('b').textContent = t(); top.querySelector('span').textContent = idle ? 'Waiting for the connection. It goes on by itself.' : 'The old version works until the new one is complete.'; }
    }; say(rec ? 'Updating the saved films' : 'Saving the films');
  } else if (sure) put(box, `Remove the saved films of ${X.name}?`, `This frees ${mb(rec ? size(need(rec.list)) : got)} MB. Your progress stays. You can save them again later.`, [btn('btn ink', 'Remove saved films', remove), btn('btn line', 'Keep saved films', () => { sure = false; draw(); })]);
  else if (rec) put(box, `Saved on this device (${mb(size(need(rec.list)))} MB)`, 'All films and voices work without internet. Videos from faculty still need it.', [drop('Remove saved films')]);
  else if (why) put(box, got ? `${of} saved` : 'Nothing is saved yet', got ? `${why} The saved part is kept.${self}` : why + self, got ? [again, drop('Remove saved part')] : [again]);
  else if (got > 0) put(box, `${of} saved`, 'The films do not work without internet yet.', [again, drop('Remove saved part')]);
  else put(box, 'Watch without internet', 'Keep all films and voices of this subject on this device.', [btn('btn ink', `Save for offline (${mb(all)} MB)`, save)]);
  if (!stop) say(box.querySelector('b').textContent);

  top.ariaLive = stop ? 'off' : 'polite'; if (!newer || later) top.hidden = true; else { // off: a screen reader must not read every step of the number
    const more = rec ? size(left(live)) : 0, hide = btn('btn line', 'Later', () => { later = true; draw(); $('.logo').focus({ preventScroll: true }); }); // later: until the app is opened again
    if (stop) put(top, 'Updating', '', []); else put(top, why && rec ? 'The update is not finished' : 'A new version is ready', why && rec ? `${why} The old version still works.${self}` : more ? `Updating your saved films needs ${mb(more)} MB.` : 'The page opens again. Your progress stays.', [btn('btn ink', 'Update now', update), hide]);
  }
  tick();
}
