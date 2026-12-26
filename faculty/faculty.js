// The faculty site: sign in, add a video, edit its details, show, hide or delete it.
import { $, el, btn } from '../player/js/dom.js';
import * as C from './account.js';
import { watch } from '../player/js/videos.js';
let X, person = null; const box = $('#f-box');
const WHY = { offline: 'No connection to the video service. Check your internet, then try again.', invalid_credentials: 'The email or password is not right. Check both, then try again.', not_faculty: 'This account is not on the faculty list yet. Ask the app owner to add you.', signed_out: 'You were signed out. Sign in again.', not_yours: 'You can change only the videos you added.' };
const why = e => WHY[e.code] || (e.status === 429 ? 'Too many tries. Wait a minute, then try again.' : e.status === 413 ? 'This file is too large. The limit is 50 MB.' : e.status >= 500 ? 'The video service is not answering. It may be paused. Try again later.' : 'That did not work. Try again.');
const say = (t, bad, at) => { // the answer stands at the top, or inside the card or form it is about, and never lies over anything
  document.querySelector('.here')?.remove(); let p = $('#f-say'); p.textContent = ''; if (at) { p = el('p', 'here'); p.setAttribute('role', 'alert'); at.append(p); } p.classList.toggle('bad', !!bad); p.textContent = t; if (at) p.scrollIntoView({ block: 'nearest' }); return p;
};
const fail = (e, at) => { // a cause this page cannot name comes with something to send to the app owner
  const p = say(why(e), true, at); if (WHY[e.code] || e.status === 429 || e.status === 413) return; const b = btn('btn ghost', 'Copy error details', () => navigator.clipboard.writeText(`${e.status || ''} ${e.code || e.message}, ${new Date().toISOString()}`).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Copying is blocked'; })); p.append(' ', b); p.scrollIntoView({ block: 'nearest' });
};
const lost = (e, at) => { if (e.code === 'signed_out') { login(); at = null; } fail(e, at); };

// What is typed stays in this tab until it is saved, cancelled or the person signs out. 'new' is the add form, the others are video ids
const pad = () => 'films-draft-' + C.me(), drafts = () => { try { return JSON.parse(sessionStorage.getItem(pad())) || {}; } catch { return {}; } }, keep = all => { try { sessionStorage.setItem(pad(), JSON.stringify(all)); } catch { } };
const draft = (k, d) => keep({ ...drafts(), [k]: d });

function field(id, label, input, hint) { // a visible label, a hint, and a place for its error
  const d = el('div', 'field'), l = el('label', '', label), e = el('p', 'err'); input.id = l.htmlFor = id; e.id = id + '-e'; const by = [e.id]; d.append(l);
  if (hint) { const h = el('p', 'tipp', hint); h.id = id + '-h'; by.unshift(h.id); d.append(h); } input.setAttribute('aria-describedby', by.join(' ')); d.append(input, e);
  d.err = t => { e.textContent = t || ''; input.setAttribute('aria-invalid', !!t); return !t; }; let typed = false; input.addEventListener('input', () => { typed = true; d.err(''); }); d.check = ok => { input.onblur = () => typed && ok(); }; d.input = input; return d; // a person who only passes through sees no error
}
const text = (type, more) => Object.assign(el('input'), { type, ...more });
const busy = (b, on, t) => { b.disabled = on; if (t) b.textContent = t; };

function login() {
  person = null; $('#f-h').textContent = 'Sign in'; $('#f-lead').hidden = true; $('#f-who').replaceChildren();
  const f = el('form', 'panel'), m = field('f-mail', 'Email', text('email', { autocomplete: 'username' })), p = field('f-pass', 'Password', text('password', { autocomplete: 'current-password' })), b = el('button', 'btn', 'Sign in'); b.type = 'submit'; f.noValidate = true;
  const okM = () => m.err(/^\S+@\S+\.\S+$/.test(m.input.value.trim()) ? '' : 'Enter your email address.'), okP = () => p.err(p.input.value ? '' : 'Enter your password.'); m.check(okM); p.check(okP);
  f.append(m, p, b, el('p', 'tipp', 'Accounts are made by the app owner. Always press Sign out on a shared computer or classroom board.'));
  f.onsubmit = async e => { e.preventDefault(); const a = okM(), c = okP(); if (!a) return m.input.focus(); if (!c) return p.input.focus(); busy(b, true, 'Signing in'); say('');
    try { await inside(await C.signIn(m.input.value.trim(), p.input.value)); $('#f-h').focus(); } catch (x) { p.input.value = ''; busy(b, false, 'Sign in'); fail(x); p.input.focus(); } };
  box.replaceChildren(f);
}

function about(id, v) { // place, title and note: the same fields and checks when adding and when editing
  // the id says nothing about a name: Chrome fills a field with "name" in it even when autofill is off
  const u = el('select'); X.units.forEach(q => u.append(new Option(`Unit ${q.u}: ${q.title}`, q.u))); u.append(new Option('Extra videos (not in a unit)', '')); u.value = 'unit' in v ? v.unit ?? '' : X.units[0].u;
  const ti = field('f-vt' + id, 'Title', text('text', { autocomplete: 'off', maxLength: 120, value: v.title || '' })), no = field('f-note' + id, 'Short note (optional)', Object.assign(el('textarea'), { autocomplete: 'off', maxLength: 500, rows: 2, value: v.note || '' })), ok = () => ti.err(ti.input.value.trim() ? '' : 'Enter a title.'); ti.check(ok);
  return { all: [field('f-unit-v' + id, 'Where should it appear?', u), ti, no], ti, ok, row: () => ({ unit: u.value ? +u.value : null, title: ti.input.value.trim(), note: no.input.value.trim() }) };
}

function form() {
  const old = drafts().new || {}, f = el('form', 'panel'), ab = about('', old), fi = field('f-file', 'Video file', text('file', { accept: 'video/mp4,video/webm,.mov' }), 'MP4 or WebM, up to 50 MB.'), mine = field('f-mine', 'I made this video, or I have permission to share it.', text('checkbox', { required: true })); mine.classList.add('tick');
  const b = el('button', 'btn', 'Add video'), bar = Object.assign(el('progress'), { max: 1, value: 0, hidden: true }); b.type = 'submit'; bar.setAttribute('aria-label', 'Upload'); f.noValidate = true;
  f.append(el('h2', '', 'Add a video'), ...ab.all, fi, mine, bar, b, el('p', 'tipp', 'A new video stays hidden from students until you show it.'));
  const okF = () => { const x = fi.input.files[0]; return fi.err(!x ? 'Choose a video file.' : /\.mov$/i.test(x.name) ? 'This is a MOV file. Save it as MP4 first, then choose it again.' : !/^video\/(mp4|webm)$/.test(x.type) ? 'This is not an MP4 or WebM file.' : x.size > C.MAX ? `This file is ${Math.ceil(x.size / 1048576)} MB. The limit is 50 MB.` : ''); }, okM = () => mine.err(mine.input.checked ? '' : 'Tick this box to add the video.');
  fi.input.onchange = okF; f.oninput = () => draft('new', ab.row());
  f.onsubmit = async e => {
    e.preventDefault(); const bad = [[ab.ok(), ab.ti], [okF(), fi], [okM(), mine]].find(q => !q[0]); if (bad) return bad[1].input.focus(); say(''); busy(b, true, 'Uploading'); let path = null;
    try {
      bar.hidden = false; path = await C.upload(fi.input.files[0], n => { bar.value = n; });
      const row = ab.row(); await C.add({ subject_id: X.id, ...row, file_path: path });
      draft('new', { unit: row.unit }); f.replaceWith(form()); say(`Added “${row.title}”. Students cannot see it yet. Press Show to students when it is ready.`); $('#f-say').focus(); list();
    } catch (x) { if (path) C.dropFile(path).catch(() => { }); bar.hidden = true; busy(b, false, 'Add video'); lost(x, f); }
  };
  return f;
}

function sure(v, li) { // the question names the video, and Keep video has the focus
  const d = el('dialog', 'v-win sure'), h = el('h2', '', `Delete “${v.title}”?`), t = el('p', '', `Students can no longer watch it${v.file_path ? ', and its file is deleted too' : ''}. This cannot be undone.`), r = el('div', 'row'); h.id = 'sure-h'; t.id = 'sure-t'; d.setAttribute('aria-labelledby', h.id); d.setAttribute('aria-describedby', t.id);
  const n = btn('btn ghost', 'Keep video', () => d.close()), y = btn('btn', 'Delete video', async () => { busy(y, true, 'Deleting'); try { await C.remove(v); d.close(); say(`Deleted “${v.title}”.`); await list(); $('#f-say').focus(); } catch (e) { d.close(); lost(e, li); } });
  r.append(n, y); d.append(h, t, r); d.onclick = e => { if (e.target === d) d.close(); }; d.onclose = () => d.remove(); $('#faculty').append(d); d.showModal(); n.focus();
}

async function list() {
  const ul = $('#f-list'); if (!ul) return; let all; try { all = await C.mine(person.role); } catch (e) { const li = el('li', 'none', 'Your videos could not load.'); li.append(btn('btn ghost', 'Try again', () => { say(''); list(); })); ul.replaceChildren(li); return lost(e, li); }
  if (!all.length) { const li = el('li', 'none'); li.append(el('h3', '', 'No videos yet'), el('p', '', 'The videos you add are listed here. You choose which ones students see.'), btn('btn ink', 'Add your first video', () => $('#f-vt').focus())); return ul.replaceChildren(li); }
  ul.replaceChildren(...all.map(v => {
    const li = el('li', v.is_shown ? 'on' : ''), t = el('div'), r = el('div', 'row'), state = el('p', 'state', v.is_shown ? 'Students can see this' : 'Hidden from students'); t.append(el('h3', '', v.title), el('p', '', `${v.unit ? 'Unit ' + v.unit : 'Extra videos'}, ${v.youtube_id ? 'YouTube' : 'video file'}${v.created_by !== C.me() ? ', added by faculty' : ''}`), state); if (v.note) t.append(el('p', 'tipp', v.note));
    const edit = () => {
      const f = el('form'), ab = about('-' + v.id, { ...v, ...drafts()[v.id] }), b = el('button', 'btn ink', 'Save changes'), row = el('div', 'row'); b.type = 'submit'; f.noValidate = true; f.oninput = () => draft(v.id, ab.row());
      row.append(b, btn('btn ghost', 'Cancel', () => { draft(v.id); say(''); li.replaceChildren(t, r); r.children[2].focus(); })); f.append(el('h3', '', `Edit “${v.title}”`), ...ab.all, row); li.replaceChildren(f);
      f.onsubmit = async e => { e.preventDefault(); if (!ab.ok()) return ab.ti.input.focus(); const now = ab.row(); say(''); busy(b, true, 'Saving'); try { await C.change(v.id, now); draft(v.id); say(`Saved “${now.title}”.`); await list(); document.querySelector(`[data-v="${v.id}"] .btn:nth-child(3)`)?.focus(); } catch (x) { busy(b, false, 'Save changes'); b.focus(); lost(x, li); } };
      return ab;
    };
    const s = btn('btn ink', v.is_shown ? 'Hide from students' : 'Show to students', async () => { busy(s, true); try { await C.change(v.id, { is_shown: !v.is_shown }); say(v.is_shown ? `“${v.title}” is hidden from students.` : `Students can now see “${v.title}”.`); await list(); document.querySelector(`[data-v="${v.id}"] .btn`)?.focus(); } catch (e) { busy(s, false); lost(e, li); } });
    const p = btn('btn ghost', 'Play video', () => watch(v, C.token)), c = btn('btn ghost', 'Edit details', () => { say(''); edit().ti.input.focus(); }), d = btn('btn ghost', 'Delete', () => sure(v, li));
    s.setAttribute('aria-label', `${s.textContent}: ${v.title}`); p.setAttribute('aria-label', `Play video: ${v.title}`); c.setAttribute('aria-label', `Edit details: ${v.title}`); d.setAttribute('aria-label', `Delete: ${v.title}`); r.append(s, p, c, d);
    li.dataset.v = v.id; li.append(t, r); if (drafts()[v.id]) edit(); return li;
  }));
}

async function inside(who) { // shortcut: the first subject only, add a choice of subject when there is a second one
  X ||= (await (await fetch('../catalog.json')).json()).subjects[0]; person = who; $('#f-h').textContent = 'Faculty videos'; $('#f-lead').hidden = false;
  const wrap = el('div', 'f-two'), right = el('section'), ul = el('ul', 'f-list'); ul.id = 'f-list'; ul.append(el('li', 'none', 'Loading videos')); right.append(el('h2', '', person.role === 'admin' ? 'All videos' : 'Your videos'), ul); wrap.append(form(), right); box.replaceChildren(wrap);
  $('#f-who').replaceChildren(el('p', '', `Signed in as ${person.full_name}${person.role === 'admin' ? ', admin' : ''}.`), btn('btn ghost', 'Sign out', async () => { keep({}); await C.signOut(); login(); say('You are signed out.'); $('#f-say').focus(); })); list();
}

if (!C.ready) box.replaceChildren(el('p', 'panel', 'Faculty videos are not set up yet.')); else if (!C.signedIn()) login(); else try { const p = await C.who(); if (p) await inside(p); else { await C.signOut(); login(); say(WHY.not_faculty, true); } } catch (e) { login(); fail(e); }
