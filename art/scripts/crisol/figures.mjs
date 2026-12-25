// The four enemies of the Order on their own maps, and Vhar in each of the stances he shows.
//   ASHES_PORT=4260 node art/scripts/crisol/figures.mjs <outDir> [dist] [pitch] [map:enemy,enemy...]   (the last one: other figures on another map)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/crisol-figuras', dist = 7, pitch = .42, other] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, locale: 'es-ES' }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /miniature/.test(m.text())) errors.push(m.text()); });
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  for (const [map, looks] of other ? [[other.split(':')[0], other.split(':')[1].split(',').map((who) => [who])]] : [['crucible_observatory', [['ash_watch'], ['slag_hound'], ['soot_automaton']]], ['crucible_chamber', [['vhar', 'guard'], ['vhar', 'channel'], ['vhar', 'overheat'], ['vhar', 'exposed']]]]) {
    await page.evaluate((id) => { const g = window.__aoth.game; g.session.startLocal(7, id); g.skipArrival(); }, map);
    await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), map);
    await page.evaluate(() => window.__aoth.game.debug('revealAll'));
    await page.waitForFunction(() => !window.__aoth.game.busy());
    await page.waitForTimeout(4000);
    for (const [who, is] of looks) {
      await page.evaluate((who) => { // the fog of war hides whoever no hero sees: one of them walks up to it
        const g = window.__aoth.game, s = g.session.localState, e = Object.values(s.units).find((u) => u.defId === who), map = g.board.map, free = (x, y) => map.walkable?.(x, y) !== false && !Object.values(s.units).some((u) => u.x === x && u.y === y);
        for (const [dx, dy] of [[-2, 1], [2, 1], [-2, -1], [2, -1], [0, 2], [-2, 0], [2, 0], [0, -2]]) if (e && free(e.x + dx, e.y + dy)) { g.session.send({ type: 'debug', op: 'place', unitId: 'kael', cell: { x: e.x + dx, y: e.y + dy } }); const k = g.session.localState.units.kael; if (k.x === e.x + dx && k.y === e.y + dy) break; }
      }, who);
      await page.waitForFunction((who) => !window.__aoth.game.busy() && [...window.__aoth.game.board.units.values()].some((v) => v.unit.defId === who), who).catch(() => {});
      await page.waitForTimeout(3500);
      const found = await page.evaluate(async ([who, is, dist, pitch]) => {
        const b = window.__aoth.game.board, v = [...b.units.values()].find((x) => x.unit.defId === who); if (!v) return false;
        if (is) { v.mini.setTemper(is); await new Promise((r) => setTimeout(r, 1600)); }
        const turn = v.mini.root.rotation.y, q = [0, 1, 2, 3].sort((a, c) => Math.cos(Math.PI / 4 + c * Math.PI / 2 - turn) - Math.cos(Math.PI / 4 + a * Math.PI / 2 - turn))[0]; // the quarter that faces it
        for (const end = performance.now() + 1500; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x: v.unit.x, y: v.unit.y }, true); b.dist = +dist; b.pitch = +pitch; b.yawIndex = q; b.yaw = Math.PI / 4 + q * Math.PI / 2; b.updateCutaway(true); }
        return true;
      }, [who, is, dist, pitch]);
      const name = [who, is].filter(Boolean).join('-');
      if (found) await page.screenshot({ path: join(out, name + '.jpg'), quality: 90 });
      console.log(name, found ? 'ok' : 'NOT ON THE MAP: ' + await page.evaluate(() => [...window.__aoth.game.board.units.values()].map((v) => v.unit.defId).join(' ')));
    }
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 8).join('\n'));
} finally { await browser.close(); }
