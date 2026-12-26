// The home page and the subject page. Everything about a subject comes from catalog.json and its own folder.
import { $, el, clock } from './dom.js';
const span = m => m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h\u00a0${m % 60}\u00a0min`, day = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const pic = (X, n) => { const i = el('img'); Object.assign(i, { alt: '', width: 480, height: 480, src: X.file(`stills/${n}.webp`) }); return i; };

export function pages(X, mem, link) {
  const e = X.entry, home = '#' + X.id;
  const at = u => { // where this person is in a unit
    const ch = X.index[u - 1].ch, seen = ch.filter(c => mem.seen[c.id]).length, [k, T] = mem.pos[u] || [0, 0], c = ch[k];
    if (!c || !(k || T > 5)) return { u, seen, is: 'new', k: 0, T: 0 }; return { u, seen, is: k === ch.length - 1 && mem.seen[c.id] && T > c.d - 4 ? 'done' : 'mid', k, T: T < c.d - 4 ? T : 0, c };
  };
  const last = () => { // the place to continue from, or nothing for a new person
    const all = X.units.map(q => at(q.u)), a = all[(mem.last || 0) - 1] || all.findLast(q => q.is !== 'new'); if (!a || a.is === 'mid') return a;
    return a.is === 'done' ? all[a.u] : all.findLast(q => q.is === 'mid'); // a finished unit leads to the next one
  };
  const label = a => a.is === 'mid' ? `Continue chapter ${a.k + 1}` : a.is === 'done' ? `Watch Unit ${a.u} again` : `Start Unit ${a.u}`, href = a => link(a.u, a.is === 'mid' ? a.k : 0);

  /* ---------- parts that never change ---------- */
  $('#tablets').prepend(...(X.hero || [1, 2, 3]).map(u => { const a = el('a', 'tablet'), q = X.units[u - 1]; a.dataset.u = u; a.href = link(u); a.setAttribute('aria-label', `Open Unit ${u}: ${q.title}`); a.dataset.key = ''; a.append(pic(X, 'u' + u)); return a; }));
  $('#subs').replaceChildren(...X.all.map(s => {
    const d = el('article', 'sub'), t = el('div'), b = el('div', 'blister'), a = el('a', 'btn ink', 'See all units'); a.href = '#' + s.id; a.setAttribute('aria-label', `See all units of ${s.name}`);
    t.append(el('h3', '', s.name), el('p', '', `${s.code}, Semester ${s.semester}`), el('p', '', `${s.units.length} units, ${s.chapters} chapters, ${span(s.minutes)}`), a);
    b.append(...s.units.map(q => { const c = el('span'), i = pic({ file: f => `${s.path}/${f}` }, 'u' + q.u); i.loading = 'lazy'; c.append(i); return c; })); d.append(t, b); return d;
  }));
  $('#in-h').textContent = `Inside ${e.code}`; $('#nums').replaceChildren(...[[e.units.length, 'units'], [e.chapters, 'chapters'], [span(e.minutes), 'of film'], [e.tasks, 'tasks to try']].map(([n, t]) => { const d = el('div'); d.append(el('dt', '', t), el('dd', '', n)); return d; }));
  $('#checked').textContent = `Recent rules and drafts in ${e.code} were checked on ${day(e.checked)}. Not everything is checked yet.`;
  $('#subject h1').textContent = $('#subject .crumb span').textContent = X.name; $('#subject .meta').textContent = `${X.code}, Semester ${X.semester}. ${e.units.length} units, ${e.chapters} chapters, ${span(e.minutes)}. Recent rules checked on ${day(X.checked)}.`;
  const cards = X.units.map((q, i) => {
    const li = el('li', 'unit'), t = el('div', 'u-t'), a = el('a', 'btn ink'), p = el('span', 'tab-pic'), dots = el('p', 'dots'), v = el('div', 'videos');
    p.append(pic(X, 'u' + q.u)); t.append(el('h3', '', `Unit ${q.u}`), el('p', 'u-n', q.title), el('p', '', `${e.units[i].chapters} chapters, ${span(e.units[i].minutes)}`), dots, a);
    v.hidden = true; v.dataset.subject = X.id; v.dataset.unit = q.u; // the place for faculty videos; it stays hidden while there are none
    li.append(p, t, v); return { li, a, dots, u: q.u };
  });
  $('.units').replaceChildren(...cards.map(c => c.li)); $('#extra').dataset.subject = X.id;

  /* ---------- parts that follow this person's progress ---------- */
  return () => {
    const a = last(), r = $('#resume'), go = $('#s-go');
    r.hidden = !a; $('#start').hidden = !!a; $('#start').href = link(1, 0); $('#start').textContent = `Start ${X.code}`; $('#all').href = home;
    if (a) { const mid = a.is === 'mid'; r.href = href(a); r.querySelector('b').textContent = mid ? `Continue: Unit ${a.u}, chapter ${a.k + 1}` : `Next: Unit ${a.u}`; r.querySelector('small').textContent = mid ? a.c.t : X.units[a.u - 1].title; r.querySelector('em').textContent = mid ? a.T ? `Play from ${clock(a.T)}` : 'Play chapter' : `Start Unit ${a.u}`; }
    go.href = a ? href(a) : link(1, 0); go.textContent = !a ? 'Start Unit 1' : a.is === 'mid' ? `Continue Unit ${a.u}, chapter ${a.k + 1}` : `Start Unit ${a.u}`;
    for (const c of cards) { const s = at(c.u), ch = X.index[c.u - 1].ch; c.a.href = href(s); c.a.textContent = label(s); if (s.is === 'mid') c.a.setAttribute('aria-label', `Continue chapter ${s.k + 1} of Unit ${c.u}`); else c.a.removeAttribute('aria-label'); c.dots.replaceChildren(...ch.map(q => { const i = el('i', mem.seen[q.id] ? 'on' : ''); i.setAttribute('aria-hidden', 'true'); return i; }), el('span', '', s.seen || s.is !== 'new' ? `${s.seen} of ${ch.length} seen` : 'Not started')); }
  };
}
