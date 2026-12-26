// The views the brief asks for before the art is accepted (its «Estudio de cámaras y aceptación»), in the real game.
//   ASHES_PORT=4420 node art/scripts/caldera/views.mjs <outDir> [name,name...]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/caldera', only] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200, A = 'caldera_threshold', B = 'caldera_archive';
mkdirSync(out, { recursive: true });
/** x, y, distance, pitch, quarter turns, storey; `ready`: changes the state first. */
const VIEWS = [
  ['a1-caldera', A, [20, 14, 44, .92]], ['a1-caldera-baja', A, [27, 13, 24, .6]], ['a2-puente', A, [29, 13, 20, .7, 0, 1]], ['a2-puente-otra', A, [29, 13, 20, .6, 2, 1]], ['a3-refrigeracion', A, [27, 13, 17, .95, 3]], ['a3-refrigeracion-otra', A, [27, 13, 17, .9, 2]],
  ['a4-llegada', A, [7, 23, 15, .7]], ['a5-patio', A, [12, 12, 19, .75]], ['a7-ascenso', A, [35, 22, 18, .75]],
  ['b1-archivo', B, [17, 16, 44, .92]], ['b1-rotonda', B, [16.5, 14, 20, .72]], ['b4-galeria', B, [17, 8, 16, .6]], ['b5-almacen', B, [30, 12, 18, .7]], ['b6-atrio', B, [16, 27, 16, .7]], ['b7-ventilacion', B, [5, 18, 16, .7]],
  ['b2-incendio', B, [16.5, 14, 20, .72], 'burning'],
];
const wanted = only?.startsWith('at:') ? only.slice(3).split(';').map((v, i) => { const [m, ...n] = v.split(','); return [`at-${i}`, m === 'b' ? B : A, n.map(Number)]; }) /* at:a,x,y,dist,pitch,turn;... */ : VIEWS.filter(([n]) => !only || only.split(',').some((o) => n.startsWith(o)));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' }), errors = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); }); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); }); page.setDefaultTimeout(90000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  let on = '';
  for (const [name, map, look, ready] of wanted) {
    if (on !== map) {
      await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), map); on = map;
      await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), map);
      await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(5000); await page.waitForFunction(() => !window.__aoth.game.busy());
      await page.evaluate(() => { const { session } = window.__aoth.game, s = structuredClone(session.localState); for (const u of Object.values(s.units)) if (u.side === 'enemy') u.awake = false; session.localState = s; session.emitLocal([], undefined); });
    }
    if (ready === 'burning') await page.evaluate(() => { const { session, board } = window.__aoth.game, s = structuredClone(session.localState), t = board.map.def.mission.encounter.triggers.flatMap((t) => t.do).filter((d) => d.type === 'burn'); s.trails = t.filter((d) => !d.out).flatMap((d) => d.cells.map((c) => ({ x: c.x, y: c.y, by: 'fire' }))); session.localState = s; session.emitLocal([], undefined); });
    await page.evaluate(async ([x, y, dist, pitch, turn = 0, z = 0]) => {
      const b = window.__aoth.game.board; b.yawIndex = turn; b.yaw = Math.PI / 4 + turn * Math.PI / 2; b.updateCutaway(true);
      for (const end = performance.now() + 1300; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn(z ? { x, y, z } : { x: x - .5, y: y - .5 }, true); b.dist = dist; b.pitch = pitch; }
    }, look);
    await page.screenshot({ path: join(out, name + '.jpg'), quality: 88, type: 'jpeg' }); console.log(name);
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 8).join('\n'));
} finally { await browser.close(); }
