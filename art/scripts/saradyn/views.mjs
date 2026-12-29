// Saradyn in flames, seen in the real game.
//   ASHES_PORT=4470 node art/scripts/saradyn/views.mjs <outDir> [name,name... | at:x,y,dist,pitch,turn;...]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/saradyn', only] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200, MAP = process.env.MAP || 'saradyn_monastery';
mkdirSync(out, { recursive: true });
/** x, y, distance, pitch, quarter turns. */
const VIEWS = [
  ['general', [19, 19.5, 70, .86]], ['general-baja', [22, 21, 50, .6]], ['profundidades', [28, 26, 19, .72]], ['agujero', [27, 25, 27, .7]], ['llegada', [30, 7, 19, .62]], ['cruce', [15.5, 14, 16, .7]], ['camara', [15, 5, 15, .7]],
  ['cueva', [6, 14, 15, .72]], ['pasadizo', [5, 31, 19, .7]], ['aranas', [17, 26, 14, .72]], ['aljibe', [27, 15, 17, .66]], ['galeria', [37, 20, 16, .7]], ['codo', [36, 36, 17, .72]], ['incendio', [20, 38, 17, .7]], ['campanario', [7, 7, 24, .5]], ['espaldas', [21, 21, 62, .86, 2]],
];
const wanted = only?.startsWith('at:') ? only.slice(3).split(';').map((v, i) => [`at-${i}`, v.split(',').map(Number)]) : VIEWS.filter(([n]) => !only || only.split(',').includes(n));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' }), errors = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); }); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); }); page.setDefaultTimeout(90000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), MAP);
  await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), MAP);
  await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(4000); await page.waitForFunction(() => !window.__aoth.game.busy());
  await page.evaluate(() => { const g = window.__aoth.game, s = structuredClone(g.session.localState); for (const u of Object.values(s.units)) if (u.side === 'enemy') u.awake = false; g.board.sync(s, true); }); await page.waitForTimeout(5000); // the figures' models
  for (const [name, look] of wanted) {
    await page.evaluate(async ([x, y, dist, pitch, turn = 0]) => {
      const b = window.__aoth.game.board; b.yawIndex = turn; b.yaw = Math.PI / 4 + turn * Math.PI / 2; b.updateCutaway(true);
      for (const end = performance.now() + 1100; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x: x - .5, y: y - .5 }, true); b.dist = dist; b.pitch = pitch; }
    }, look);
    await page.screenshot({ path: join(out, name + '.jpg'), quality: 90, type: 'jpeg' }); console.log(name);
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 8).join('\n'));
} finally { await browser.close(); }
