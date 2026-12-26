// "Get the app" on the home page: one Install button where the browser offers it, otherwise the steps for this device. The steps follow the help pages of Google, Apple and Microsoft, read on 26 December 2026.
import { $, el, btn } from './dom.js';
const CHROME = 'Chrome: press the menu with three dots, then “Cast, save, and share”, then “Install page as app”.';
const STEPS = {
  android: ['Android (Chrome)', ['Open this site in Chrome.', 'Press the menu with three dots, then “Install and create shortcut”. Older versions call it “Add to Home screen”.', 'Press “Install”.']],
  ios: ['iPhone and iPad (Safari)', ['Open this site in Safari.', 'Press Share. If you do not see it, open the page menu beside the address first.', 'Scroll down and press “Add to Home Screen”.', 'Leave “Open as Web App” on, then press “Add”.']],
  mac: ['Mac (Chrome or Safari)', [CHROME, 'Safari, from macOS Sonoma 14: open the File menu, choose “Add to Dock”, then press “Add”.']],
  win: ['Windows (Chrome or Edge)', [CHROME, 'Edge: press the menu with three dots, then “More tools”, “Apps”, “Install this site as an app”.']],
  board: ['Smart board', ['If the board has Chrome or Edge, follow the steps for Windows or Android.', 'If not, open this site in the browser of the board and save it as a bookmark.']],
};
const ua = navigator.userAgent, here = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? (matchMedia('(min-width: 1600px)').matches ? 'board' : 'android') : /Mac/.test(ua) ? 'mac' : /Windows/.test(ua) ? 'win' : ''; // an iPad calls itself a Mac
const KEY = 'films-installed', own = matchMedia('(display-mode: standalone)'), steps = k => { const o = el(k === 'mac' || k === 'win' ? 'ul' : 'ol', 'steps'); o.append(...STEPS[k][1].map(t => el('li', '', t))); return o; };
let done = false; try { done = !!localStorage.getItem(KEY); } catch { }
const note = v => { done = v; try { v ? localStorage.setItem(KEY, 1) : localStorage.removeItem(KEY); } catch { } };

export function install(X) {
  const box = $('#get-box');
  const draw = () => {
    const ask = globalThis.askInstall, was = box.contains(document.activeElement), a = el('div', 'get-a'), b = el('div', 'get-b'), c = el('div', 'get-c'), h = el('h3'), app = own.matches || navigator.standalone; h.tabIndex = -1; a.append(h); let shown = '';
    if (app) { h.textContent = 'You are using the app'; a.append(el('p', '', 'It is installed on this device.')); }
    else if (ask) { note(false); h.textContent = 'Install it on this device'; a.append(el('p', '', 'Your browser asks once more before it installs.'), btn('btn', 'Install app', async () => { globalThis.askInstall = null; ask.prompt(); const { outcome } = await ask.userChoice; if (outcome === 'accepted') note(true); draw(); })); } // the browser lets a page ask only once
    else if (done) { h.textContent = 'The app is installed on this device'; a.append(el('p', '', 'Open it from its icon. If you have removed it, the steps are below.')); }
    else if (here) { shown = here; h.textContent = `On this device: ${STEPS[here][0]}`; a.append(steps(here), el('p', 'small', 'The names in the menus can differ a little. If your browser has no such entry, the site works in the browser too.')); }
    else { h.textContent = 'Choose your device below'; a.append(el('p', '', 'Not every browser can install a site. It works in the browser too.')); }
    const go = el('a', '', `Open ${X.name}`); go.href = '#' + X.id; b.append(el('h3', '', 'Then save the films'), el('p', '', `Installing does not save them. To watch without internet, ${app ? '' : 'open the installed app, '}go to the subject and press “Save for offline”.`), go);
    c.append(el('h3', '', shown || app ? 'Steps for other devices' : 'Steps for each device'), ...Object.keys(STEPS).filter(k => k !== shown).map(k => { const d = el('details'), s = el('summary', '', STEPS[k][0]); d.append(s, steps(k)); return d; }));
    box.replaceChildren(a, b, c); if (was) h.focus({ preventScroll: true });
  };
  draw(); addEventListener('beforeinstallprompt', draw); addEventListener('appinstalled', () => { globalThis.askInstall = null; note(true); draw(); }); own.addEventListener('change', draw);
}
