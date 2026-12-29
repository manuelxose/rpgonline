// The twelve views the brief asks for before the art is accepted, in the real game: rooms, machines before and after, one core from the ground to the terminal,
// the crucible at three pressures, the end of Vhar, a game saved and opened again, and the two ends of the quality range.
//   ASHES_PORT=4260 node art/scripts/crisol/approval.mjs <outDir> [step,step...]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/crisol', only] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
mkdirSync(out, { recursive: true });
const A = 'crucible_observatory', B = 'crucible_chamber', wants = (n) => !only || only.split(',').includes(n);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' }), errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.setDefaultTimeout(90000);
await page.addInitScript(() => { sessionStorage.setItem('aoth.intro', '1'); });
await page.goto('http://localhost:' + port);
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board);

const idle = () => page.waitForFunction(() => !window.__aoth.game.busy(), null, { timeout: 180000 });
const on = (map) => page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id, map);
const start = async (map, lifted = true) => { // lifting the fog also opens every door
  await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), map); await on(map); await idle();
  if (lifted) { await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(4000); await idle(); } else await set((s) => { s.revealedAreas = window.__aoth.game.board.map.def.areas.map((a) => a.id); });
  if (!await page.evaluate(() => { const g = window.__aoth.game; return g.board.map.def.areas.every((a) => g.session.localState.revealedAreas.includes(a.id)); })) throw new Error('areas still in the dark: ' + map);
  await set((s) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') u.awake = false; });
};
const set = (change, arg) => page.evaluate(([f, arg]) => { const { session } = window.__aoth.game, s = structuredClone(session.localState); (0, eval)('(' + f + ')')(s, arg); session.localState = s; session.emitLocal([], undefined); }, [change.toString(), arg]).then(() => page.waitForTimeout(900));
const stand = (id, x, y) => set((s, [id, x, y]) => { const u = s.units[id], c = u.carries && s.objects[u.carries]; Object.assign(u, { x, y, ap: 2, move: 5, hp: 14, fatigue: 0, activated: false, cooldowns: {}, statuses: [] }); if (c) Object.assign(c, { x, y }); s.activeHeroId = id; }, [id, x, y]);
const act = async (id, x, y, objectId) => { await stand(id, x, y); await page.evaluate(([heroId, objectId]) => window.__aoth.game.session.send({ type: 'interact', heroId, objectId }), [id, objectId]); await idle(); await page.waitForTimeout(1800); };
let bare; // the page's own controls, out of the way or not
const ui = async (shown) => { if (bare) await bare.evaluate((e) => e.remove()); bare = shown ? undefined : await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' }); };
const shot = async (name, x, y, dist, pitch = .8, turn = 0) => {
  await page.evaluate(async ([x, y, dist, pitch, turn]) => {
    const b = window.__aoth.game.board; b.yawIndex = turn; b.yaw = Math.PI / 4 + turn * Math.PI / 2; b.updateCutaway(true);
    for (const end = performance.now() + 1100; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x: x - .5, y: y - .5 }, true); b.dist = dist; b.pitch = pitch; }
  }, [x, y, dist, pitch, turn]);
  await page.screenshot({ path: join(out, name + '.jpg'), quality: 88, type: 'jpeg' }); console.log(name);
};
const gauge = (n) => set((s, n) => { s.gauges.pressure = { n, warned: n >= 70 || undefined }; }, n);

try {
  await ui(false);
  if (wants('a')) {
    await start(A);
    await shot('01-observatorio', 18, 15, 42, .92); // 1
    await stand('kael', 14, 22); await stand('sylra', 21, 26); await stand('eldric', 12, 4); await shot('02-altura-de-heroe', 15.5, 22, 10, .5); // 2
    await shot('03-detalle-losas', 13, 10, 4.5, .7); await shot('03-detalle-muro', 19, 24, 4.5, .55); // 3
    await set((s) => { for (const [id, x, y] of [['kael', 30, 9], ['sylra', 5, 23], ['eldric', 6, 24], ['maelis', 5, 25]]) Object.assign(s.units[id], { x, y }); Object.assign(s.objects.core_1, { x: 31, y: 9 }); });
    await shot('04-nucleo-reposo', 31, 8.6, 6.5, .62); // 4
    await act('kael', 30, 9, 'core_1'); await set((s) => { s.objects.core_1.stable = true; s.units.kael.x = 31; s.objects.core_1.x = 31; }); await shot('04-nucleo-transporte', 31, 8.6, 6.5, .62);
    await act('kael', 31, 9, 'terminal'); await shot('04-nucleo-entregado', 31, 8.6, 6.5, .62);
    await shot('05-montacargas-1', 26, 5, 13, .75); await act('kael', 28, 8, 'lift_panel'); await page.waitForTimeout(3000); await stand('kael', 28, 5);
    await page.evaluate(() => { const g = window.__aoth.game; g.session.send({ type: 'move', heroId: 'kael', to: { x: 24, y: 4 } }); }); await page.waitForTimeout(500); await shot('05-montacargas-2', 26, 5, 13, .75); await idle(); await page.waitForTimeout(1500); await shot('05-montacargas-3', 26, 5, 13, .75); // 5
  }
  if (wants('b') || wants('e')) {
    if (wants('b')) {
    await start(B);
    await shot('06-camara', 18, 17, 42, .92); // 6
    await set((s) => { for (const [id, x, y] of [['kael', 17, 10], ['sylra', 14, 12], ['eldric', 21, 13], ['maelis', 18, 13]]) Object.assign(s.units[id], { x, y }); Object.assign(Object.values(s.units).find((u) => u.defId === 'vhar'), { x: 18, y: 9, awake: true }); });
    await stand('kael', 17, 10); await ui(true); await shot('07-tactica', 18, 11, 17, .8); await ui(false); // 7
    for (const [name, id, x, y, hx, hy] of [['termico', 'thermal', 4, 7, 4, 8], ['enfriar', 'cooling', 30, 25, 30, 26], ['purga', 'purge', 34, 15, 34, 16]]) { // 8
      await stand('kael', hx + 2, hy); await shot(`08-${name}-antes`, x, y, 7, .62); await act('kael', hx, hy, id); await stand('kael', hx + 2, hy); await shot(`08-${name}-despues`, x, y, 7, .62);
    }
    for (const [name, n] of [['estable', 30], ['activo', 55], ['alerta', 80], ['crisis', 100]]) { await gauge(n); await page.evaluate(() => { const g = window.__aoth.game; g.board.syncGauges(g.session.localState, false); }); await page.waitForTimeout(1500); await shot('09-crisol-' + name, 18, 16, 17, .8); } // 9
    }
    await start(B, false); await gauge(40);
    await shot('10-evacuacion-antes', 5, 17.5, 10, .65);
    await set((s) => { const v = Object.values(s.units).find((u) => u.defId === 'vhar'); Object.assign(v, { hp: 1, x: 18, y: 5, awake: true }); });
    for (let i = 0; i < 12 && await page.evaluate(() => window.__aoth.game.session.localState.phase === 'heroes'); i++) { // 10
      await stand('kael', 18, 6);
      await page.evaluate(() => { const g = window.__aoth.game; g.session.send({ type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: Object.values(g.session.localState.units).find((u) => u.defId === 'vhar').id } }); });
      await page.waitForFunction(() => { window.__aoth.game.presenterRef()?.throwDice(); return !window.__aoth.game.busy() || document.querySelector('[data-testid=ending]'); }); await page.waitForTimeout(400);
    }
    await shot('10-vhar-caido', 18, 5.5, 8, .62); await shot('10-evacuacion-despues', 5, 17.5, 10, .65);
    await ui(true); await page.getByTestId('ending').waitFor(); await page.waitForTimeout(2500); await page.screenshot({ path: join(out, '10-final.jpg'), quality: 88, type: 'jpeg' });
  }
  if (wants('c')) { // 11: the grid, a hero on the gallery, and the same table after closing the page
    for (const [map, hero, x, y, use, ux, uy, look] of [[A, 'sylra', 12, 5, 'lift_panel', 28, 8, [16, 7, 21, .8]], [B, 'sylra', 18, 4, 'cooling', 30, 26, [19, 8, 21, .8]]]) {
      await ui(true); await start(map); await act('kael', ux, uy, use); await stand(hero, x, y);
      const seen = () => page.evaluate(() => { const s = window.__aoth.game.session.localState; return JSON.stringify([s.objects, s.gauges, s.units.kael, s.units.sylra]); }), before = await seen(), n = map === A ? 'a' : 'b';
      await shot(`11-${n}-rejilla`, ...look);
      await page.reload(); await page.getByTestId('continue').click(); await on(map); await idle(); await page.waitForTimeout(3500);
      console.log('  igual al volver:', before === await seen()); bare = undefined;
      await shot(`11-${n}-al-volver`, ...look);
    }
  }
  if (wants('d')) for (const [n, map, look] of [['a', A, [16, 13, 22, .82]], ['b', B, [18, 15, 22, .82]]]) { // 12
    await ui(false); await start(map);
    for (const quality of ['high', 'low']) {
      await page.evaluate((quality) => window.__aoth.game.settings.patch({ quality }), quality); await page.waitForTimeout(9000); await idle(); await shot(`12-${n}-${quality}`, ...look);
    }
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 8).join('\n'));
} finally { await browser.close(); }
