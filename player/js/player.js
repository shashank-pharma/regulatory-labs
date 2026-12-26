// The player: which page is open, film controls, key points, object cards and the hands-on tasks.
import { $, el, btn, clock } from './dom.js'; import { pages } from './pages.js'; import * as offline from './offline.js'; import { install } from './install.js';
const deg = 180 / Math.PI, wide = () => innerWidth >= 900 || (innerWidth >= 640 && innerHeight <= 520);

/* ---------- the subject: its units, colours, films and tasks all come from its own folder ---------- */
async function subject() {
  const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
  const all = (await json('catalog.json')).subjects, id = location.hash.match(/^#([a-z0-9]+)/)?.[1], e = all.find(s => s.id === id) || all[0];
  const file = f => new URL(`${e.path}/${f}`, document.baseURI).href;
  const [info, index, cards] = await Promise.all([json(file('subject.json')), json(file('data/index.json')), import(file('scenes/cards.js'))]);
  return { ...info, file, index, CARDS: cards.CARDS, entry: e, all };
}
const tell = x => { $('#note').textContent = x; $('#note').classList.add('no'); document.documentElement.classList.remove('later'); };
const X = await subject().catch(e => { tell('The films could not load. Check your connection, then try again.'); $('#note').append(' ', btn('btn', 'Try again', () => location.reload())); $('#home').hidden = true; throw e; });
const home = '#' + X.id, link = (u, k) => `${home}/unit${u}` + (k === undefined ? '' : `-${k + 1}`), index = X.index; // index: units with their chapters and lengths
$('.back').href = home;
function dress(u) { const r = document.documentElement, q = X.units[u - 1] || {}; for (const k of ['field', 'on', 'tint']) q[k] ? r.style.setProperty('--' + k, q[k]) : r.style.removeProperty('--' + k); r.toggleAttribute('data-dark', !!q.dark); }

/* ---------- what this browser remembers for one person ---------- */
const KEY = X.id + '-3d', // one record for each subject; 'mra101t-3d' holds progress people already have, so never rename it
  mem = { pos: {}, seen: {}, last: 0, rate: 1, cc: true, stops: false }; // last: the unit that was open last. stops: "Stop at each point" is on
try { localStorage.removeItem('films-mode'); Object.assign(mem, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { } // films-mode: a setting the app no longer has
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { } };

/* ---------- state ---------- */
let G, GAMES = {}, st, S = {}, D = {};                        // task runner, tasks, stage, scene sets, film data
const F = { u: 0, k: 0, T: 0, on: false, mode: '', tok: 0 }; // unit, chapter, time in the chapter, playing? mode: home, subject, load, film, ask or task
let groups = [], shown = -1, cap = null, kept = null, quit = null, wait = 0, left = false, poster = false, touched = false, tick0 = 0;
const film = () => D[F.u], chap = () => film()[F.k], beat = () => { const b = chap().beats; let i = 0; while (i + 1 < b.length && F.T >= b[i + 1].t - .05) i++; return i; }; // beat: the point that is on now
let held = false; // has the film stopped by itself at the end of a point?
const big = matchMedia('(min-width: 1600px)'); // a smart board: the same width as in tokens.css and app.css

/* ---------- voice ---------- */
const au = new Audio(); au.preload = 'auto'; const urls = new Map(); let voice = false, hushed = false;
function unlock() { touched = true; if (hushed) return; hushed = true; if (!au.src) { au.src = new URL('../audio/hush.mp3', import.meta.url).href; au.play().catch(() => { }); } }
addEventListener('pointerdown', () => { touched = true; }, true); addEventListener('keydown', () => { touched = true; }, true);
function sound(id) {
  if (direct) return Promise.resolve(X.file(`audio/${id}.mp3`));
  if (!urls.has(id)) { urls.set(id, fetch(X.file(`audio/${id}.mp3`)).then(async r => { if (r.status === 409) return ''; if (!r.ok) throw new Error(r.status); return URL.createObjectURL(new Blob([await r.blob()], { type: 'audio/mpeg' })); }).catch(() => { urls.delete(id); return X.file(`audio/${id}.mp3`); })); }
  const old = [...urls.keys()]; while (old.length > 5) { const k = old.shift(); if (k !== id) { urls.get(k)?.then(u => u.startsWith('blob:') && URL.revokeObjectURL(u)); urls.delete(k); } }
  return urls.get(id);
}
au.addEventListener('ended', () => { if (voice && F.mode === 'film' && F.on) mem.stops ? hold(chap().beats.at(-1)) : finish(); });
let direct = false, mute = 0; // if this page may not play a loaded copy, play the file itself; if that fails too, go on with captions only
au.addEventListener('error', () => { if (!au.src || au.src.endsWith('hush.mp3') || F.mode !== 'film') return; if (au.src.startsWith('blob:')) { direct = true; au.src = X.file(`audio/${chap().id}.mp3`); start_at(); if (F.on) speak(); } else { voice = false; wait = 0; mute = performance.now(); } });
let synced = false, aim = 0; // until the audio stands at the wanted second its clock says 0, so the film must not follow it; a newer aim cancels an older one
const start_at = () => { const to = F.T, n = ++aim, at = () => { if (n !== aim) return; try { au.currentTime = to; } catch { } synced = true; }; synced = to <= .3; if (!synced) au.readyState ? at() : au.addEventListener('loadedmetadata', at, { once: true }); };
const speak = () => { if (!voice) return; au.playbackRate = F.rate; au.play().catch(e => { if (e.name === 'NotAllowedError') { pause(); } }); };

/* ---------- play and pause ---------- */
function play() { if (F.mode === 'ask' || F.mode === 'task') return next(); if (F.mode !== 'film') return; if (st?.sel) return deselect(true); if (held) return step(1); touched = true; F.on = true; if (st) { st.playing = true; if (poster) { poster = false; st.seek(F.T); } } speak(); paint(); talk(true); }
function pause() { F.on = false; if (st) st.playing = false; au.pause(); keep(); paint(); talk(true); }
function hold(b) { F.T = b.e - END; held = true; pause(); time(); } // wait here until Next. END is longer than the .08 s by which a caption comes early
const END = .1, toggle = () => F.on ? pause() : play();
function keep() { if (F.u) { mem.pos[F.u] = [F.k, Math.round(F.T)]; mem.last = F.u; save(); } }
function paint() { const b = $('#b-play'); b.classList.toggle('on', F.on); b.setAttribute('aria-label', F.on ? 'Pause' : 'Play'); }

function seek(T) { if (F.mode !== 'film') return; if (st?.sel) deselect(false); const c = chap(); F.T = Math.max(0, Math.min(c.d - .1, T)); left = poster = false; if (voice) { if (!au.readyState) start_at(); else try { au.currentTime = F.T; } catch { } } held = false; st?.seek(F.T); points(); talk(true); time(); if (F.on) speak(); keep(); }
function step(n) { // to the previous or next point
  if (F.mode === 'load') return; if (F.mode !== 'film') { if (n > 0) next(); else open(F.k, -1, true); return; } const b = chap().beats, go = F.on || mem.stops; let i = beat() + n;
  if (i < 0 && F.k) return open(F.k - 1, -1, go); if (i >= b.length && mem.stops) return finish(); if (i >= b.length) return F.k + 1 < film().length ? open(F.k + 1, 0, F.on) : seek(chap().d - .5); seek(i < 0 ? 0 : b[i].t); if (mem.stops) play();
}

/* ---------- one chapter ---------- */
async function open(k, T = 0, go = true) {
  endTask(); const c = film()[k], tok = ++F.tok; if (T < 0) T = c.beats.at(-1).t; F.k = k; F.T = T; F.mode = 'film'; F.on = go; left = held = false; kept = null; voice = false; tick0 = -1; au.pause();
  $('#f-title').textContent = c.t; $('#f-unit').textContent = `Unit ${F.u}, chapter ${k + 1} of ${film().length}`; document.title = `Unit ${F.u}, chapter ${k + 1}: ${c.t}`; tab('points'); board(c); strip(); chapters(); mark(link(F.u, k), true);
  if (st) { st.theme = { base: X.units[F.u - 1].base }; st.load(c.id, S[F.u][c.id], c.beats); st.playing = go; st.home(); poster = !go && T < 1; st.seek(poster ? c.beats[0].e - .3 : T, poster); inset(); }
  points(); paint(); time(); wait = performance.now(); talk(true); const url = await sound(c.id); if (tok !== F.tok) return; if (!url) { pause(); F.mode = 'ask'; wait = 0; return changed(); }
  voice = true; au.src = url; au.defaultPlaybackRate = au.playbackRate = F.rate; start_at();
  wait = 0; if (F.on) { speak(); } talk(true); keep(); if (k + 1 < film().length) setTimeout(() => tok === F.tok && sound(film()[k + 1].id), 9000);
}
function finish() { // the chapter is over
  const c = chap(); mem.seen[c.id] = 1; F.T = c.d; held = false; au.pause(); time(); keep(); if (GAMES[c.id] && st) { F.on = false; F.mode = 'ask'; st.playing = false; paint(); return ask(`Your turn. ${GAMES[c.id].q}`, 'Try it', () => task(c.id)); }
  if (F.k + 1 < film().length) return open(F.k + 1, 0, true); F.on = false; F.mode = 'ask'; paint(); strip(); const n = index[F.u];
  ask(`That was the last chapter of Unit ${F.u}.`, n ? `Start Unit ${n.u}` : 'See all units', () => { go(n ? link(n.u) : home); }, true);
}
const next = () => { count(0); if (F.k + 1 < film().length) open(F.k + 1, 0, true); else go(F.u < X.units.length ? link(F.u + 1) : home); };
let cd = 0; function count(n, b, text) { clearInterval(cd); if (!n) return; if (mem.stops) { b.textContent = text; return; } b.textContent = `${text} (${n})`; cd = setInterval(() => { if (mem.stops) return count(n, b, text); if (document.activeElement === b || b.matches(':hover') || !b.isConnected) return; if (--n <= 0) { clearInterval(cd); b.click(); } else b.textContent = `${text} (${n})`; }, 1000); }
function ask(text, label, f, last) { const c = el('div', 'card'), r = el('div', 'row'); c.append(el('h3', '', text), r); r.append(btn('go', label, () => { count(0); f(); })); if (last) r.append(btn('alt', 'Watch this unit again', () => open(0, 0, true))); else { const b = btn('alt', '', next); r.append(b); count(15, b, 'Play next chapter'); } $('#say').replaceChildren(c); inset(); }

/* ---------- captions, object chips, object cards ---------- */
function pieces(c) { // long sentences are shown in parts, each for its share of the time
  if (c.cap) return c.cap; const out = []; for (const b of c.beats) for (const [s, e, x] of b.c) { const n = Math.ceil(x.length / 104); let a = 0; for (let i = 1; i <= n; i++) { let z = x.length; if (i < n) { const want = a + (x.length - a) / (n - i + 1); let best = -1, cost = 1e9; for (let k = a + 20; k < x.length - 15; k++) if (x[k] === ' ') { const h = x[k - 1], q = Math.abs(k - want) - (/[.?!]/.test(h) ? 48 : /[;:]/.test(h) ? 36 : h === ',' ? 18 : 0); if (q < cost) { cost = q; best = k; } } z = best < 0 ? x.length : best; } out.push([s + (e - s) * a / x.length, s + (e - s) * z / x.length, x.slice(a, z).trim()]); a = z + 1; if (z >= x.length) break; } }
  return c.cap = out;
}
function talk(force) {
  if (F.mode !== 'film' || st?.sel) return; const c = chap(), box = $('#say');
  if (!F.on && !touched) { if (force) box.replaceChildren(btn('go big', F.T > 1 ? `Play from ${clock(F.T)}` : `Play Unit ${F.u}`, () => { unlock(); play(); })); return inset(); }
  if (!F.on && !held) { if (!force) return; const names = [], seen = new Set(); st?.actors.forEach(a => { if (a.n && a.p.s && !seen.has(a.n)) { seen.add(a.n); names.push(a); } }); cap = null; const d = el('div', 'chips'); d.append(el('p', '', names.length ? 'Tap an object:' : 'Paused')); names.slice(0, 14).forEach(a => d.append(btn('chip', a.n, () => select(a)))); box.replaceChildren(d); return inset(); }
  let x = ''; if (wait && performance.now() - wait > 500) x = au.muted ? 'Loading the chapter' : 'Loading the voice'; else if (mute && !au.muted && performance.now() - mute < 6000) x = 'The voice did not load. The film goes on with captions.'; else if (mem.cc) for (const s of pieces(c)) if (F.T >= s[0] - .08 && F.T < s[1] + 1.2) x = s[2];
  if (x === cap && !force) return; cap = x; if (!x) box.replaceChildren(); else box.replaceChildren(el('p', 'cap', x));
}
const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
function where(a) { // the sentence that speaks about this object: [second, text]
  if (a.heard && !a.heard[2]) return a.heard; const n = norm(a.n); if (n.length > 2) for (const b of chap().beats) for (const s of b.c) if (norm(s[2]).includes(n)) return [s[0], s[2]]; return a.heard || null;
}
function about(a) {
  const c = chap(), x = a.i || X.CARDS[c.id + '|' + a.n]; if (x) return x; const n = norm(a.n); let r = ''; c.beats.forEach(b => (b.b || []).forEach(q => { if (r) return; if (q.k) { const k = norm(q.k); if (k === n || (n.length > 3 && (k.startsWith(n) || n.startsWith(k)))) r = q.x; } else if (q.rows) q.rows.forEach(w => { if (!r && w.length > 1 && w.slice(0, 2).some(v => norm(v) === n)) r = w.filter(v => norm(v) !== n).join('. '); }); }));
  if (r) return r[0].toUpperCase() + r.slice(1); const w = where(a); return w ? w[1] : '';
}
function select(a) {
  if (!a || !a.n || !st) return; const box = $('#say'); if (F.on) pause(); if (!kept) kept = st.req; st.sel = a; st.free = true; st.home();
  const d = el('div', 'card'), r = el('div', 'row'), t = about(a); d.append(el('h3', '', a.n)); if (t) d.append(el('p', '', t)); d.append(el('p', 'hint', 'Drag to turn it. Scroll or pinch to zoom.'), r);
  r.append(mem.stops ? btn('go', 'Close card', () => deselect(false)) : btn('go', 'Keep watching', () => deselect(true))); const w = where(a); if (w) r.append(btn('alt', au.muted ? 'Show this part' : 'Hear this part', () => { deselect(false); seek(w[0]); play(); })); box.replaceChildren(d); inset(); st.cam([a], st.C.az * deg, Math.max(16, Math.min(38, st.C.el * deg)), wide() ? 1.7 : 1.35);
}
function deselect(go) { if (!st?.sel) return; st.sel = null; st.free = false; st.home(); if (kept) { st.req = kept; st.fit(); kept = null; } if (go) play(); else talk(true); inset(); }

/* ---------- key points ---------- */
function board(c) {
  const box = $('#points'), out = [el('p', 'src', `Topic: ${c.n.replace(/^\d+\.\s*/, '')}`)]; groups = c.beats.map(() => []); shown = -1; let table = null;
  c.beats.forEach((b, i) => {
    let g = null, ul = null; const sect = () => { if (!g) { g = el('section', 'bt'); g.dataset.i = i; groups[i].push(g); out.push(g); } return g; };
    (b.b || []).forEach(q => {
      if (q.h) { sect().append(el('h3', '', q.h)); ul = null; } else if (q.rows) {
        ul = null; const tb = el('tbody'); tb.dataset.i = i; q.rows.forEach(r => { const tr = el('tr'); r.forEach(v => tr.append(el('td', '', v))); tb.append(tr); });
        if (q.more && table) { table.append(tb); groups[i].push(tb); } else { table = el('table'); if (q.head) { const h = el('thead'), tr = el('tr'); q.head.forEach(v => { const th = el('th', '', v); th.scope = 'col'; tr.append(th); }); h.append(tr); table.append(h); } table.append(tb); const w = el('div', 'wrap'); w.append(table); sect().append(w); }
      } else { if (!ul) { ul = el('ul'); sect().append(ul); } const li = el('li'); if (q.k) li.append(el('b', '', q.k + ': ')); li.append(q.x || ''); ul.append(li); }
    });
  });
  box.replaceChildren(...out); box.scrollTop = 0; groups.flat().forEach(g => { g.hidden = true; g.title = 'Play from here'; });
}
$('#points').addEventListener('click', e => { const g = e.target.closest('[data-i]'); if (!g || String(getSelection())) return; const t = chap().beats[+g.dataset.i].t; if (F.mode === 'ask') open(F.k, t, true); else if (F.mode === 'film') { seek(t); if (!F.on) play(); } });
function points() {
  const i = beat(); if (i === shown) return; shown = i; tick0 = -1; let last = null;
  groups.forEach((g, k) => g.forEach(x => { x.hidden = k > i; if (k <= i) last = x; x.classList.remove('now'); })); (groups[i].length ? groups[i] : []).forEach(x => x.classList.add('now'));
  const p = $('#points'), g = groups[i]; if (big.matches && g.length && p.clientHeight) for (const z of [1, .9, .8, .7, .6]) { p.style.setProperty('--fit', z); if (g.at(-1).getBoundingClientRect().bottom - g[0].getBoundingClientRect().top < p.clientHeight - 60) break; } // a few long points get smaller text, because a remote cannot scroll
  const x = groups[i].find(q => q.tagName === 'TBODY') || groups[i][0] || last; if (x && !p.hidden) { const top = x.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop, h = x.offsetHeight; p.scrollTo({ top: h > p.clientHeight - 60 ? top - 12 : Math.max(0, top + h - p.clientHeight + 40), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
}
function tab(n) { for (const t of ['points', 'chaps']) { $('#' + t).hidden = t !== n; $('#tab-' + t).setAttribute('aria-selected', t === n); $('#tab-' + t).tabIndex = t === n ? 0 : -1; } $('#game').hidden = true; $('.tabs').hidden = false; if (n === 'chaps') $('#chaps [aria-current="true"]')?.scrollIntoView({ block: 'center' }); }
$('#tab-points').onclick = () => { tab('points'); shown = -1; points(); }; $('#tab-chaps').onclick = () => tab('chaps'); $('.tabs').onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.stopPropagation(); const o = $('#points').hidden ? $('#tab-points') : $('#tab-chaps'); o.click(); o.focus(); } };
function chapters() {
  const ol = el('ol', 'chl'); film().forEach((c, i) => { const li = el('li'), b = btn('', '', () => { open(i, 0, true); }); b.append(el('i', '', i + 1), el('b', '', c.t), el('small', '', mem.seen[c.id] ? 'Seen' : clock(c.d))); if (i === F.k) b.setAttribute('aria-current', 'true'); li.append(b); const g = GAMES[c.id]; if (g && st) { const t = btn('task', '', () => { if (F.k !== i) open(i, 0, false); task(c.id); }), x = el('b'); x.append(el('u', '', 'Your turn: '), g.q); t.append(el('i'), x); li.append(t); } ol.append(li); }); $('#chaps').replaceChildren(ol);
}

/* ---------- the strip of chapters is the time line ---------- */
function strip() {
  const box = $('#strip'); if (box.childElementCount !== film().length || box.dataset.u !== String(F.u)) { box.dataset.u = F.u; box.replaceChildren(...film().map((c, i) => { const b = btn('seg', '', null); b.dataset.key = ''; b.append(el('i')); b.onclick = e => { if (i !== F.k || F.mode !== 'film') open(i, 0, true); else if (e.detail === 0) seek(0); }; const at = e => { const r = b.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * c.d); }; b.onpointerdown = e => { if (i === F.k && F.mode === 'film') { b.setPointerCapture(e.pointerId); b.drag = 1; at(e); } }; b.onpointermove = e => { if (b.drag) at(e); }; b.onpointerup = b.onpointercancel = () => { b.drag = 0; }; return b; })); }
  const all = film().reduce((s, c) => s + c.d, 0); [...box.children].forEach((b, i) => { const c = film()[i], now = i === F.k; b.className = 'seg' + (now ? ' now' : mem.seen[c.id] ? ' seen' : ''); b.style.flexGrow = now ? Math.max(c.d, all * .3) : c.d * .7; b.setAttribute('aria-label', `Play chapter ${i + 1}: ${c.t}`); now ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); const f = b.firstChild; f.style.setProperty('--p', 0); f.replaceChildren(...(now ? c.beats.slice(1).map(q => { const u = el('u'); u.style.left = q.t / c.d * 100 + '%'; return u; }) : [])); });
}
function time() { const c = chap(), s = Math.floor(F.T); $('#strip').children[F.k]?.firstChild.style.setProperty('--p', (F.T / c.d).toFixed(4)); if (s !== tick0) { tick0 = s; $('#time').replaceChildren(el('b', '', `Point ${beat() + 1} of ${c.beats.length}`), el('span', '', `${clock(F.T)} / ${clock(c.d)}`)); if (F.on && s % 5 === 0) keep(); } }

/* ---------- hands-on tasks ---------- */
function endTask() { count(0); $('#film').classList.remove('tasking'); if (quit) { quit(); quit = null; if (st) { st.pick = picked; st.pickAny = false; } } }
function task(id) {
  endTask(); if (F.on) pause(); au.pause(); F.tok++; F.mode = 'task'; F.on = false; paint(); if (st) { st.sel = null; st.free = false; st.playing = false; } kept = null; const g = GAMES[id], p = $('#game'), pg = el('p', 'prog'), tx = el('p', 'task-t'), op = el('div', 'opts'), fb = el('div'), ft = el('div', 'row foot'); fb.setAttribute('aria-live', 'polite'); let map = null;
  $('#points').hidden = $('#chaps').hidden = true; $('.tabs').hidden = true; p.hidden = false; p.scrollTop = 0; $('#say').replaceChildren(); $('#film').classList.add('tasking'); p.replaceChildren(el('h3', '', g.q), pg, tx, op, fb, ft); inset(); ft.append(btn('alt', 'Skip to the next chapter', next));
  const ui = {
    ask(t, n, L, f, m) { map = m; pg.textContent = n; tx.textContent = t; pg.hidden = !n; tx.hidden = !t; op.replaceChildren(...L.map((x, i) => btn('', x, () => f(i)))); fb.replaceChildren(); fb.className = ''; },
    feedback(ok, t, f) { fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.replaceChildren(el('b', '', ok ? 'Yes' : 'Not this one'), el('span', '', t)); if (f) { const b = btn('go', 'Go on', f); fb.append(el('br'), b); [...op.children].forEach(q => q.disabled = true); b.focus({ preventScroll: true }); } fb.scrollIntoView({ block: 'nearest' }); },
    used(i) { const b = op.children[map ? map.indexOf(i) : i]; if (b) b.disabled = true; }, count(n, m) { pg.hidden = false; pg.textContent = `${n} of ${m} found`; },
    result(h, t) { pg.hidden = tx.hidden = true; op.replaceChildren(); fb.className = 'fb ok'; fb.replaceChildren(el('b', '', h), el('span', '', t)); ft.replaceChildren(btn('go', 'Play next chapter', next), btn('alt', 'Try the task again', () => task(id))); p.scrollTop = 0; },
    dial(L, f) { pg.hidden = tx.hidden = true; const v = L.map(l => l[3]); op.replaceChildren(...L.map(([t, a, b, x, s, unit], i) => { const l = el('label', 'dl'), h = el('span'), o = el('output', '', x + unit), r = el('input'); h.append(t || 'Set the value', o); Object.assign(r, { type: 'range', min: a, max: b, step: s, value: x }); r.oninput = () => { v[i] = +r.value; o.textContent = r.value + unit; f(...v); }; l.append(h, r); return l; })); ft.replaceChildren(btn('go', 'Play next chapter', next)); setTimeout(() => f(...v)); },
    read(h, t) { fb.className = 'fb'; fb.replaceChildren(el('b', '', h), el('span', '', t)); },
  };
  quit = G.run(id, g, st, ui); st.playing = false; if (wide()) p.querySelector('.opts button, .opts input')?.focus({ preventScroll: true });
}

/* ---------- pages ---------- */
const paged = () => F.mode === 'home' || F.mode === 'subject';
const picked = a => { if (F.mode !== 'film') return; if (a && a !== st.sel) return select(a); if (st.sel) return deselect(false); if (!mem.stops) toggle(); }; // in a class people point at the board with a finger; that must not move the film
function inset() { if (!st || paged()) return; const w = wide(), s = $('#say').offsetHeight + (w ? $('.bar').offsetHeight : 0); st.inset(w ? 12 : 8, $('.top').offsetHeight + (w ? 8 : 2), w ? 12 : 8, s + (w ? 8 : 4)); }
function names() { if (!st) return; st.per = big.matches ? innerWidth / 10 : 95; st.actors.forEach(a => { a.w = 0; }); } // name tags are larger on a board, so fewer fit
function size() { if (!st || F.mode === 'subject') return; names(); st.resize(); if (F.mode === 'film' && big.matches) { shown = -1; points(); } if (F.mode !== 'home') return inset(); if (worldsIn !== one()) return worlds(); frame(); }
const paintPages = pages(X, mem, link), show = v => { for (const n of ['home', 'subject', 'film']) $('#' + n).hidden = n !== v; $('#site').hidden = v === 'film'; document.documentElement.classList.remove('later'); };
function page(v, spot) { // 'home' or 'subject'; spot: a part of the home page
  const same = F.mode === v, from = F.u, first = !F.mode; if (!same) {
    endTask(); if (from && F.mode !== 'load') keep(); F.tok++; F.on = false; F.mode = v; F.u = 0; au.pause(); dress(0); paintPages(); show(v); document.title = v === 'home' ? 'Regulatory Labs: 3D films for Regulatory Affairs' : `${X.name}, Regulatory Labs`; $('#skip').textContent = v === 'home' ? 'Skip to subjects' : 'Skip to units';
    offline.look(); if (v === 'subject') import('./videos.js').then(m => m.fill(X.id)).catch(console.warn); // the films never wait for this
    if (st) st.playing = false; if (v === 'home') { $('#tablets').append($('#stage')); worlds(); }
  }
  const h = spot && $(`#${spot} h2`); if (h) { h.scrollIntoView({ block: 'center' }); h.focus({ preventScroll: true }); if (first) requestAnimationFrame(() => setTimeout(() => { if (document.activeElement === document.body) h.focus({ preventScroll: true }); })); } // when the page opens, the browser's own jump to the address can take the focus away again
  else if (!same && !first) { scrollTo(0, 0); if (v === 'subject' && from) $(`.unit:nth-child(${from}) .btn`).focus(); else $(`#${v} h1`).focus(); }
}
const phone = matchMedia('(max-width: 767px)'), one = () => phone.matches, lens = f => { st.cam3.fov = f; st.cam3.updateProjectionMatrix(); };
let worldsIn = null, awake = 0; // which layout the worlds stand in; until when the home page is drawn
const stir = (ms = 1500) => { awake = Math.max(awake, performance.now() + (st?.calm ? Math.min(ms, 400) : ms)); };
async function worlds() { // the small live worlds inside the tablets of the home page
  if (!st) return; const n = worldsIn = one(), H = (X.hero || [1, 2, 3]).slice(0, n ? 1 : 3), [w, { WORLDS }] = await Promise.all([import('./hub.js'), import(X.file('scenes/worlds.js'))]); if (F.mode !== 'home' || n !== worldsIn) return;
  lens(12); st.lock = true; st.pickAny = false; st.sel = null; st.free = false; st.home(); st.theme = null; st.load('home', s => w.worlds(s, H.map(u => [WORLDS[u - 1], u])), [{ t: 0, e: 9e9, c: [] }]); st.spin = 0; st.seek(0, true); st.resize(); frame(); stir(8000); $('#tablets').classList.add('live');
}
function frame() { // each world stands in the middle of its own tablet, as in the still pictures
  const a = document.querySelectorAll('.tablet'), g = 3.5, s = one() ? a[0].offsetWidth * .92 : a[1].offsetLeft - a[0].offsetLeft; st.req = null; st.v = { l: 0, t: 0, r: 0, b: 0 }; Object.assign(st.C, { x: 0, y: 1.3, z: 0, az: 0, el: .3, d: st.H * g / (2 * Math.tan(st.cam3.fov / 2 / deg) * s) }); st.c = { ...st.C }; stir();
}
document.querySelectorAll('.tablet').forEach(a => { const w = y => () => { stir(); st?.actors.find(q => F.mode === 'home' && q.unit === +a.dataset.u)?.to({ y }, .3); }; a.addEventListener('pointerenter', w(.25)); a.addEventListener('pointerleave', w(0)); a.addEventListener('focus', w(.25)); a.addEventListener('blur', w(0)); });
$('#site').addEventListener('click', e => { if (e.target.closest(`a[href^="${home}/"]`)) unlock(); }); // the voice may start only after a press
$('#skip').onclick = e => { e.preventDefault(); const h = $(F.mode === 'subject' ? '#units-h' : '#subjects h2'); h.scrollIntoView(); h.focus({ preventScroll: true }); };
$('#menu-b').onclick = () => $('#menu').showModal(); $('#menu-x').onclick = () => $('#menu').close(); $('#menu').onclick = e => { if (e.target === $('#menu') || e.target.closest('a')) $('#menu').close(); }; matchMedia('(min-width: 768px)').addEventListener('change', () => $('#menu').close());
async function unit(u, k, auto) {
  dress(u); show('film'); $('#slot-film').prepend($('#stage')); F.mode = 'load'; F.u = u; const tok = ++F.tok;
  $('#f-unit').textContent = `Unit ${u}`; $('#f-title').textContent = X.units[u - 1].title; const wt = setTimeout(() => $('#say').replaceChildren(el('p', 'cap', `Opening Unit ${u}`)), 300);
  await ready; if (tok !== F.tok) return clearTimeout(wt); if (st) { lens(27); st.lock = false; st.leave(); st.resize(); }
  try { const [d, s] = await Promise.all([D[u] || fetch(X.file(`data/u${u}.json`)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), S[u] || (st ? import(X.file(`scenes/u${u}.js`)).then(m => m.default) : {})]); D[u] = d; S[u] = s; } catch (e) { console.error(e); clearTimeout(wt); if (tok !== F.tok) return; if (await offline.moved()) return changed(); const c = el('div', 'card'), r = el('div', 'row'); c.append(el('h3', '', `Unit ${u} could not load`), el('p', '', 'Check your connection, then try again.'), r); r.append(btn('go', 'Try again', () => unit(u, k, auto))); $('#say').replaceChildren(c); return; }
  clearTimeout(wt); if (tok !== F.tok) return; const p = mem.pos[u]; let T = 0; if (k === undefined) k = p && p[0] < D[u].length ? p[0] : 0; if (p && p[0] === k && p[1] < D[u][k]?.d - 4) T = p[1]; k = Math.min(k, D[u].length - 1); $('#b-play').focus({ preventScroll: true }); open(k, T, auto);
}
function changed() { const c = el('div', 'card'), r = el('div', 'row'); c.append(el('h3', '', 'A new version is ready'), el('p', '', 'This part has changed since you opened the app. Update to go on from here.'), r); r.append(btn('go', 'Update now', () => location.reload())); $('#say').replaceChildren(c); inset(); } // sw.js answers 409 for a file of a newer version

const mark = (h, same) => { try { if (location.hash === h) return; if (same) location.replace(location.href.split('#')[0] + h); else location.hash = h; } catch { } }, go = h => { mark(h); route(h); };
function route(h = location.hash) { const m = String(h).match(/^#([a-z0-9]+)(?:\/unit(\d+)(?:-(\d+))?)?$/); if (m && m[1] !== X.id && X.all.some(s => s.id === m[1])) return location.reload(); // shortcut: one subject per page load, change if moving between subjects must be instant
  if (m?.[1] !== X.id) return page('home', String(h).match(/^#(subjects|get|about)$/)?.[1]); if (!X.units[m[2] - 1]) return page('subject'); const u = +m[2], k = m[3] ? Math.max(0, m[3] - 1) : undefined; if (F.u === u && (k === undefined || k === F.k)) return; unit(u, k, touched); }
addEventListener('hashchange', () => route()); $('.back').onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(home); };

/* ---------- controls ---------- */
$('#b-play').onclick = () => { unlock(); toggle(); }; $('#b-prev').onclick = () => step(-1); $('#b-next').onclick = () => step(1);
F.rate = mem.rate; $('#b-rate').value = String(mem.rate).replace(/^0/, ''); $('#b-rate').onchange = e => { F.rate = mem.rate = +e.target.value; au.playbackRate = F.rate; save(); };
const cc = () => { $('#b-cc').setAttribute('aria-pressed', !!mem.cc); }; cc(); $('#b-cc').onclick = () => { mem.cc = !mem.cc; cc(); save(); talk(true); };
const press = (q, v) => $(q).setAttribute('aria-pressed', v);
$('#b-voice').onclick = () => { au.muted = !au.muted; press('#b-voice', !au.muted); }; $('#b-notes').onclick = () => press('#b-notes', !$('#film').classList.toggle('bare'));
const stops = () => press('#b-stops', mem.stops); stops(); $('#b-stops').onclick = () => { mem.stops = !mem.stops; stops(); save(); if (held) { held = false; talk(true); } };
$('.ctl').addEventListener('click', e => { if (e.detail && e.target.closest('button')) $('#b-play').focus({ preventScroll: true }); }); // after a press with a finger or mouse, Space still plays and pauses
if (document.fullscreenEnabled) { $('#b-full').hidden = false; $('#b-full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { $('#b-full').hidden = true; }); }
addEventListener('keydown', e => { if (paged() || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target, page = { PageUp: -1, PageDown: 1 }[e.key]; if (/^(INPUT|TEXTAREA)$/.test(t.tagName)) return; if (page) { e.preventDefault(); if (!e.repeat) step(page); return; } if (t.tagName === 'SELECT') return; // a presenter remote sends Page Up and Page Down, also while Speed has the focus
  if (e.key === ' ' && !/^(BUTTON|A)$/.test(t.tagName)) { e.preventDefault(); toggle(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (/^[fcvn]$/i.test(e.key)) $({ f: '#b-full', c: '#b-cc', v: '#b-voice', n: '#b-notes' }[e.key.toLowerCase()]).click(); else if (e.key === 'Escape' && st?.sel) deselect(false); });
addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); new ResizeObserver(size).observe($('#stage'));

/* ---------- the name and key of a button, shown under the mouse or after Tab ---------- */
const tip = el('div', 'tip'); tip.hidden = true; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip); let tabbed = false; // hidden from screen readers: they read the button's own name
function hint(e) {
  const b = e && e.target.closest?.('[data-key]'); if (!(tip.hidden = !b)) { tip.replaceChildren(b.getAttribute('aria-label') || `Turn ${b.getAttribute('aria-pressed') === 'true' ? 'off' : 'on'} ${b.textContent.toLowerCase()}`); if (b.dataset.key) tip.append(el('kbd', '', b.dataset.key)); const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, r.left + (r.width - w) / 2))}px, ${Math.max(8, r.height > 200 ? r.bottom - h - 8 : r.top - h - 8)}px)`; }
}
let over = null; addEventListener('pointerover', e => { const b = e.target.closest?.('[data-key]'); if (e.pointerType !== 'mouse' || b === over) return; over = b; hint(e); }); // after a press the name stays away until the mouse comes back
addEventListener('pointerdown', () => { tabbed = false; hint(); }, true); addEventListener('keydown', e => { tabbed = e.key === 'Tab'; hint(); }, true); document.addEventListener('focusin', e => hint(tabbed && e)); document.documentElement.addEventListener('pointerleave', () => { over = null; hint(); });

/* ---------- frames ---------- */
let was = performance.now(), rest = 0, fc = 0, fs = 0, lower = 0;
function pace(dt) { if (dt > .25) return; fs += dt; if (++fc < 60) return; const m = fs / fc; fc = fs = 0; if (m < .036 || lower > 2) return; lower++; if (lower === 1) st.dpr = Math.min(st.dpr, 1.25); else if (lower === 2) { st.dpr = 1; st.key.shadow.mapSize.set(1024, 1024); st.key.shadow.map?.dispose(); st.key.shadow.map = null; } else st.dpr = .75; size(); }
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(1, (now - was) / 1000); was = now;
  if (F.mode === 'film' && F.on) {
    const c = chap(), t0 = F.T; if (!wait) { F.T += dt * F.rate; if (voice && synced) { const e = au.currentTime - F.T; F.T = Math.abs(e) > .3 ? au.currentTime : F.T + e * Math.min(1, dt * 5); } }
    const stop = mem.stops && c.beats.find(b => t0 < b.e - END && F.T >= b.e - END); if (stop) F.T = stop.e - END;
    st?.play(F.T); points(); talk(); time(); if (stop) hold(stop); else if (!mem.stops && !left && F.T > c.d - .5 && !GAMES[c.id] && F.k + 1 < film().length) { left = true; st?.leave(); } if (F.on && F.T >= c.d - .02 && (!voice || au.ended || au.currentTime >= c.d - .05)) finish();
  } else if (wait && F.mode === 'film') talk();
  if (!st || document.hidden || F.mode === 'subject' || (F.mode === 'home' && now > awake)) return; const quiet = !F.on && F.mode !== 'task' && st.idle > 6 && !st.sel; if (quiet && ++rest % 2) return; if (st.sel && st.idle > 1.2 && !st.calm) st.u.az += Math.min(dt, .1) * .22; st.frame(quiet ? dt * 2 : dt); pace(dt);
}
async function stage() { // the 3D part; the pages do not wait for it, a film does
  try { await Promise.race([document.fonts.load('700 40px "Anek Latin"'), new Promise(r => setTimeout(r, 4000))]); const e = await import('./engine.js'); G = await import('./games.js'); GAMES = (await import(X.file('scenes/tasks.js'))).GAMES; const { HOLDS } = await import(X.file('scenes/holds.js')), s = new e.Stage($('#c'), $('#tags')); s.openers = HOLDS; s.calm = e.calm; s.pick = picked; st = s; if (F.mode === 'home') worlds(); }
  catch (err) { console.error(err); $('#stage').hidden = true; tell('This browser cannot draw the 3D scenes. The voice, captions and key points still work.'); }
}
const ready = stage(); route(); requestAnimationFrame(loop); offline.start(X, () => !paged()); install(X); setTimeout(() => $('#tablets').classList.remove('first'), 1500); // the tablets drop in once, not on every visit to the page
if (location.hostname === 'localhost') globalThis.__film = { au, F, X, get GAMES() { return GAMES; }, get st() { return st; }, open: (k, T, g) => open(k, T, g), seek, task, select, finish };
