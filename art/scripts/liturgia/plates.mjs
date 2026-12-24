// The book's plates of the crimson liturgy: photographs of the real board, with the camera down among the figures, for plates.py to paint over.
//   ASHES_PORT=4380 node art/scripts/liturgia/plates.mjs <outDir> [name,name]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/liturgia-laminas', only] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
/** eye, target (cells and metres up), field of view, share of the rite, picture size. */
const PLATES = {
  'liturgia-altar': { eye: [16.9, 6.0, 8.3], at: [18.5, 5.25, 2.4], fov: 52, rite: 0.85, size: [1086, 1448] },
  'liturgia-door': { eye: [20.6, 4.3, 16.4], at: [18.3, 4.1, 10.4], fov: 50, rite: 0, size: [1672, 941] },
  'liturgia-names': { eye: [7.7, 2.4, 19.4], at: [4.6, 0.55, 24.4], fov: 50, rite: 0, size: [1086, 1448] },
  'liturgia-well': { eye: [9.7, 5.6, 8.7], at: [5.0, 1.3, 4.7], fov: 50, rite: 0, size: [1086, 1448] },
};
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1086, height: 1448 }, deviceScaleFactor: 2, locale: 'es-ES' });
  page.setDefaultTimeout(120000); page.on('pageerror', (e) => console.log('ERROR', e.message));
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1')); // twice the size of the plate: the brush works on the big one
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate(() => window.__aoth.game.session.startLocal(7, 'crimson_liturgy'));
  await page.waitForFunction(() => window.__aoth.game.board?.map.def.id === 'crimson_liturgy' && !window.__aoth.game.busy());
  await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(3000); // whoever lives in a room comes with it
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  for (const [name, p] of Object.entries(PLATES)) {
    if (only && !only.split(',').includes(name)) continue;
    await page.setViewportSize({ width: p.size[0], height: p.size[1] });
    await page.evaluate((p) => {
      const g = window.__aoth.game, b = g.board, s = structuredClone(g.session.localState);
      s.revealedAreas = b.map.def.areas.map((x) => x.id); s.clock.progress = Math.round(s.clock.limit * p.rite); for (const u of Object.values(s.units)) if (u.defId.startsWith('chalice')) u.awake = true;
      const boss = Object.values(s.units).find((u) => u.defId === 'chalice_priestess'); Object.assign(boss, { x: 17, y: 3 });
      for (const u of Object.values(s.units)) if (u.side === 'hero') Object.assign(u, { x: 21, y: 25 });
      g.session.localState = s; g.session.emitLocal([], undefined);
      window.__plate = p;
      if (window.__plated) return; window.__plated = true;
      const apply = b.applyCamera.bind(b);
      b.applyCamera = () => { const q = window.__plate; b.target.set(...q.at); b.dist = Math.hypot(...q.eye.map((v, i) => v - q.at[i])); apply(); b.camera.position.set(...q.eye); b.camera.lookAt(...q.at); b.camera.fov = q.fov; b.camera.updateProjectionMatrix(); b.camera.updateMatrixWorld(); };
    }, p);
    await page.waitForTimeout(5000);
    await page.evaluate(() => { const b = window.__aoth.game.board; b.setSelected(null); b.grid.visible = b.overlay.visible = b.hoverMesh.visible = false; b.grid.material.opacity = 0; for (const v of b.units.values()) { v.bar.material.visible = false; v.mini.root.traverse((o) => { if (o.isPoints || o.geometry?.type === 'RingGeometry') o.material.visible = false; }); } });
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(out, name + '.png') });
    console.log(name);
  }
} finally { await browser.close(); }
