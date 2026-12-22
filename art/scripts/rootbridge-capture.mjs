// Captures of El Puente de Raíces in the running game: node art/scripts/rootbridge-capture.mjs <outDir> [map] [quality]
// Needs the dev server (ASHES_PORT). SHOTS="name:x,y,dist[,yaw[,pitch]];..." replaces the default views; ROOTS=n grows n roots first;
// ACT_<name>=js runs right before that shot (to catch a moment of an animation).
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const [out = 'test-results/rootbridge/shot', map = 'root_gully', quality = 'high'] = process.argv.slice(2);
const PORT = process.env.ASHES_PORT || '4200';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('procedural miniature')) errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push('PAGE ' + e.message.slice(0, 300)));
await page.routeWebSocket(new RegExp(`^ws://localhost:${PORT}/`), () => {});
await page.addInitScript((q) => { sessionStorage.setItem('aoth.intro', '1'); localStorage.setItem('aoth.settings.v1', JSON.stringify({ quality: q, music: 0, effects: 0, ambience: 0, narration: false, lang: 'es' })); }, quality);
await page.goto(`http://localhost:${PORT}/`);
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board, null, { timeout: 60000 });
await page.evaluate((m) => window.__aoth.game.session.startLocal(4242, m), map);
await page.waitForFunction((m) => window.__aoth.board?.map?.def.id === m && window.__aoth.game.view()?.mapId === m, map);
await page.waitForTimeout(+(process.env.WAIT || 9000));
for (let i = 0; i < +(process.env.ROOTS || 0); i++) {
  await page.evaluate(() => { window.__aoth.game.debug('healParty'); window.__aoth.game.session.send({ type: 'endRound' }); });
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => !window.__aoth.game.busy(), null, { timeout: 90000 });
}
if (process.env.SETUP) { await page.evaluate(process.env.SETUP); await page.waitForTimeout(2500); }
if (process.env.CLEAN) await page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas.board-canvas { visibility: visible !important }' }); // the scene without its HUD
const shots = process.env.SHOTS ? process.env.SHOTS.split(';').map((s) => { const [n, v] = s.split(':'); return [n, ...v.split(',').map(Number)]; })
  : map === 'root_gully' ? [['start'], ['bridge', 10.5, 5, 11], ['wide', 10.5, 5, 22], ['edge', 2, 7, 13, 2.36], ['hero', 1.5, 1.5, 6]]
  : [['start'], ['boss', 10.5, 3.5, 11], ['wide', 9.5, 5.5, 22], ['heart', 2.5, 4.5, 7]];
for (const [name, x, y, dist, yaw, pitch] of shots) {
  if (x !== undefined) await page.evaluate(({ x, y, dist, yaw, pitch }) => { const b = window.__aoth.board; void b.focusOn({ x, y }, true, dist); b.yaw = yaw ?? Math.PI / 4; if (pitch) b.pitch = pitch; b.updateCutaway?.(true); }, { x, y, dist, yaw, pitch });
  if (process.env.CLEAN) await page.evaluate(() => { const b = window.__aoth.board; b.overlay.visible = false; });
  await page.waitForTimeout(+(process.env.HOLD || 900));
  if (process.env['ACT_' + name]) { await page.evaluate(process.env['ACT_' + name]); }
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88 });
}
console.log(JSON.stringify(await page.evaluate(() => { const i = window.__aoth.board.renderer.info; return { fps: window.__aoth.board.fps, calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, geo: i.memory.geometries }; })));
if (process.env.BENCH) console.log(JSON.stringify(await page.evaluate(process.env.BENCH))); // a script whose result is worth printing
if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 12).join('\n'));
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]); // closing can hang for a minute after a heavy scene
process.exit(0);
