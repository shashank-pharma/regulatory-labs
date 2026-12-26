// Draws the app icons from the tablet sign of the header: a round tablet with one score line, in mint on midnight violet.
// node tools/icons.mjs   Then run tools/build.py.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' }), draw = (corner, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="display:block;width:100vw;height:100vh"><rect width="100" height="100" rx="${corner}" fill="#3D2B3D"/><g transform="translate(50 50) scale(${r / 9.5}) translate(-12 -12)"><circle cx="12" cy="12" r="9.5" fill="#D0FFCE"/><path d="M5.6 15.4 18.4 8.6" stroke="#3D2B3D" stroke-width="1.9" stroke-linecap="round"/></g></svg>`;
for (const [name, px, corner, r] of [['icon-192', 192, 22, 34], ['icon-512', 512, 22, 34], ['maskable-512', 512, 0, 30], ['apple-180', 180, 0, 34]]) { const p = await b.newPage({ viewport: { width: px, height: px } }); await p.setContent(`<body style="margin:0">${draw(corner, r)}`); await p.screenshot({ path: `icons/${name}.png`, omitBackground: true }); await p.close(); } // maskable: Android may cut it to a circle, so the tablet stays inside the middle 80%
await b.close();
