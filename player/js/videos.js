// Videos from faculty on the subject page, and the window that plays one. The films never wait for this file.
import { $, el, btn } from './dom.js';
import * as C from './cloud.js';
const d = el('dialog', 'v-win'), top = el('div', 'v-top'), name = el('h2'), box = el('div'); name.id = 'v-title'; box.id = 'v-box'; d.id = 'video'; d.setAttribute('aria-labelledby', name.id);
top.append(name, btn('btn ink', 'Close video', () => d.close())); d.append(top, box); d.onclose = () => box.replaceChildren(); document.body.append(d); // closing also stops the sound
export async function watch(v, key) { // the video loads only after a press. key: gives the caller's own pass, if there is one
  name.textContent = v.title; box.replaceChildren(el('p', '', 'Opening the video')); d.showModal();
  try {
    let p; if (v.youtube_id) { p = el('iframe'); p.allow = 'fullscreen; encrypted-media; picture-in-picture'; p.allowFullscreen = true; p.referrerPolicy = 'strict-origin-when-cross-origin'; p.src = `https://www.youtube-nocookie.com/embed/${v.youtube_id}?rel=0`; }
    else { p = el('video'); p.controls = p.playsInline = true; p.onerror = () => box.replaceChildren(el('p', '', 'This video could not play. Close it, then try again.')); p.src = await C.fileUrl(v.file_path, await key?.()); }
    p.title = v.title; if (d.open) box.replaceChildren(p);
  } catch { box.replaceChildren(el('p', '', 'This video could not load. Check your connection, then try again.')); }
}
let at = 0;
export async function fill(id) { // puts the shown videos under their units, and those without a unit in the last section; looks again at most once a minute
  if (!C.ready || Date.now() - at < 60000) return; at = Date.now(); const note = $('#v-note');
  try {
    const all = await C.shown(id); note.hidden = true;
    document.querySelectorAll(`.videos[data-subject="${id}"]`).forEach(box => {
      const list = all.filter(v => String(v.unit ?? '') === box.dataset.unit); box.hidden = !list.length;
      const ul = el('ul'); list.forEach(v => { const li = el('li'), b = btn('vid', '', () => watch(v)); b.append(el('b', '', v.title)); b.setAttribute('aria-label', `Play video: ${v.title}`); if (v.note) b.append(el('span', '', v.note)); li.append(b); ul.append(li); });
      box.replaceChildren(box.dataset.unit ? el('h4', '', 'Videos from faculty') : el('h2', '', 'Extra videos'), ul);
    });
  } catch (e) { at = 0; console.warn(e); note.hidden = false; }
}
