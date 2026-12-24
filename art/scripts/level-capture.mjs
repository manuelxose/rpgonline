// Captures a map from chosen views on the real dev board (fog of war lifted), for multilevel work (docs/art/NIVELES.md).
// node art/scripts/level-capture.mjs <mapId> <name> [x,y,dist,yawSteps,pitch[,under|surface|upper]]...   → test-results/levels/<mapId>-<name>-<i>.jpg
// LEVEL_HUD=1 keeps the interface.
// LEVEL_EVAL='<js>' runs on the board before the first view (`board` in scope; what it returns is printed), to hide or measure things.
// LEVEL_NO_OVERLAY=1 clears the move/attack overlay so the ground shows.
// level: 'under', 'surface', 'upper' or a floor number forces the floor on view; omitted, the board picks it.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const [mapId = 'saradyn_isle', name = 'view', ...shots] = process.argv.slice(2);
const dir = fileURLToPath(new URL('../../test-results/levels/', import.meta.url));
const port = process.env.ASHES_PORT || 4200;
// a map that fails to build must not hang the run
const limit = setTimeout(() => { console.error('sin respuesta en 100 s'); process.exit(1); }, 100000);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${m.text()} ${m.location().url}`); });
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  if (process.env.LEVEL_HUD) await page.addInitScript(() => localStorage.setItem('aoth.settings.v1', JSON.stringify({ quality: 'high', reducedMotion: true }))); // the mission's film would cover the board
  await page.routeWebSocket(new RegExp('^ws://localhost:' + port + '/'), () => {});
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate(async (id) => { window.__aoth.game.session.startLocal(undefined, id); await new Promise((r) => setTimeout(r, 400)); }, mapId);
  await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), mapId);
  await page.evaluate(() => { const b = window.__aoth.game.board; b.fog.fill(2); b.matricesDirty = true; if (b.seenTint) { b.seenTint.fill(1); b.tintTerrain(); } });
  if (process.env.LEVEL_EVAL) console.log(await page.evaluate((code) => new Function('board', code)(window.__aoth.game.board), process.env.LEVEL_EVAL));
  if (!process.env.LEVEL_HUD) await page.addStyleTag({ content: '* { visibility: hidden } canvas.board-canvas { visibility: visible }' });
  await page.evaluate(() => window.__aoth.game.board.woodland?.ready);
  await page.waitForTimeout(2500);
  await mkdir(dir, { recursive: true });
  for (const [i, shot] of (shots.length ? shots : ['']).entries()) {
    if (shot) {
      const [x, y, dist, yaw, pitch, level] = shot.split(',');
      await page.evaluate(async ({ x, y, dist, yaw, pitch, level, noOverlay }) => {
        const b = window.__aoth.game.board;
        if (level) b.setFloorView(level === 'auto' ? 'auto' : level === 'under' ? -1 : level === 'upper' ? 1 : +level || 0);
        if (level) do await new Promise((r) => setTimeout(r, 300)); while (b.tween.busy); // going down a floor flies the camera there first
        b.yaw = Math.PI / 4 + (+yaw || 0) * Math.PI / 2; b.yawIndex = +yaw || 0; b.updateCutaway(true); // the walls towards the camera go down
        if (pitch) b.pitch = +pitch;
        if (noOverlay) b.setOverlay([]);
        b.focusOn({ x: +x, y: +y, ...(level === 'under' || +level < 0 ? { z: 0 } : +level > 0 ? { z: +level } : {}) }, true, +dist || 18);
      }, { x, y, dist, yaw, pitch, level, noOverlay: !!process.env.LEVEL_NO_OVERLAY });
      await page.waitForTimeout(1500);
    }
    const file = `${dir}${mapId}-${name}-${i}.jpg`;
    await page.screenshot({ path: file, quality: 88 });
    console.log(file);
  }
  if (errors.length) console.log('errores:', errors.slice(0, 8).join('\n'));
} finally {
  clearTimeout(limit);
  await browser.close();
}
