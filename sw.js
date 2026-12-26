// The service worker of the student site. It never downloads anything by itself: "Save for offline" (player/js/offline.js) fills the store, this file reads it.
// Every page is tied to the version it was opened with (its copy of files.json), and a file that does not belong to that version is never given to it.
// It leaves /faculty/ and every other address, such as Supabase, alone and stores nothing of them.
const BASE = new URL('./', location).href, LOCAL = location.hostname === 'localhost', STORE = 'mra-films', PAGES = 'mra-pages'; // STORE: saved files, each under its own fingerprint. PAGES: which version each open page has
const at = x => `${BASE}saved/${x}`, names = l => Object.assign({}, l.app, ...Object.values(l.subjects)), NONE = { app: {}, subjects: {} };
const print = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join(''); // the same fingerprint as in tools/build.py and offline.js
const live = async () => { const r = await fetch(`${BASE}files.json?now`, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
const kept = (key, cacheName) => caches.match(at(key), { cacheName }), copy = (b, r) => new Response(b, { status: r.status, headers: { 'content-type': r.headers.get('content-type') || '' } });

const open = new Map();
async function tie(id, p) { if (!id) return p; open.set(id, p); const c = await caches.open(PAGES); await c.put(at('page-' + id), Response.json(p)); for (const k of (await c.keys()).slice(0, -20)) await c.delete(k); return p; }
async function tied(id) { // a page that was open before this worker started gets the version that is online now
  if (!open.has(id)) { const p = (await kept('page-' + id, PAGES))?.json() || live().then(list => tie(id, { list })); if (!id) return p; open.set(id, p); }
  try { return await open.get(id); } catch { open.delete(id); return { list: NONE }; }
}

async function page(e, name) {
  const old = await (await kept('list', STORE))?.json(), slow = new Promise((_, no) => old && setTimeout(no, 5000)); // with a saved copy, a very slow connection counts as none
  try {
    const net = fetch(BASE + name, { cache: 'no-cache' }).then(async r => { if (r.status > 499 && old) throw new Error(r.status); return copy(await r.arrayBuffer(), r); });
    const [r, list] = await Promise.race([slow, Promise.all([net, live().catch(() => null)])]); if (list) await tie(e.resultingClientId, { list }); return r;
  } catch {
    const have = old && await kept(names(old.list)[name || 'index.html']?.[0], STORE); if (!have) return new Response(SORRY, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } });
    await tie(e.resultingClientId, { list: old.list, saved: true }); return have;
  }
}
async function file(e, name) {
  const who = e.clientId && await clients.get(e.clientId); if (who && who.url.startsWith(BASE + 'faculty')) return fetch(e.request);
  const p = await tied(e.clientId).catch(() => ({ list: NONE })), want = names(p.list)[name]?.[0]; if (name === 'files.json' && p.list.v) return Response.json(p.list); if (!want) return fetch(e.request);
  const have = await kept(want, STORE), mine = () => have ? part(e.request, have) : new Response('', { status: 409 }); // 409: this file now belongs to a newer version
  if (have && (p.saved || !LOCAL)) return mine(); // the same content as online, without using data. On localhost the disk is always read, also before build.py has run
  let r; try { r = await fetch(BASE + name, { cache: 'no-cache' }); if (!r.ok) return have ? mine() : r; } catch (x) { if (have) return mine(); throw x; }
  const b = await r.arrayBuffer(); if (await print(b) === want) return part(e.request, copy(b, r));
  const now = await live().catch(() => null); if (now?.v !== p.list.v) return mine();
  const again = await fetch(`${BASE}${name}?v=${want}`, { cache: 'no-store' }).then(q => q.arrayBuffer()).catch(() => b); return part(e.request, copy(again, r)); // no new version: a server on the way had an old copy, or files.json was not built again
}
async function part(q, r) { // Safari asks for sound in parts
  const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get('range') || ''); if (!m) return r; const b = await r.blob(), a = +m[1], z = m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type'), 'content-range': `bytes ${a}-${z}/${b.size}` } });
}
// Shown when nothing is saved, so it cannot use the app's own styles. The colours are --cream and --ink.
const SORRY = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>No connection</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;box-sizing:border-box;text-align:center;background:#D0FFCE;color:#3D2B3D;font:18px/1.4 system-ui,sans-serif}h1,p{margin:0;max-width:26em}a{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:99px;background:#3D2B3D;color:#fff;font-weight:700;text-decoration:none}</style><h1>No connection</h1><p>The films are not saved on this device. Connect to the internet once, open a subject and press “Save for offline”.</p><a href="./" onclick="location.reload();return false">Try again</a>`;

addEventListener('install', () => skipWaiting()); addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const q = e.request, go = q.mode === 'navigate'; if (q.method !== 'GET' || !q.url.startsWith(BASE)) return; const [name, more] = q.url.slice(BASE.length).split('#')[0].split('?');
  if (/^faculty(\/|$)/.test(name) || (more !== undefined && !go)) return; // the app's own checks use a "?", they always go to the server
  e.respondWith(go ? page(e, name) : file(e, name));
});
