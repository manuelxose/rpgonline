import { expect, type Page } from '@playwright/test';
import { fastSettings, idle, playUntilOver, send, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// The two encounters of the repose of Rellegar through the real client. Figures are put in place with the debug panel's own
// command; everything asserted (key, lock, passage, collapse, flood, escape) happens through the ordinary rules.
const shot = (name: string) => ({ path: `docs/evidencias/rellegar/${name}.jpg`, quality: 88, type: 'jpeg' as const });

async function open(page: Page, mapId: string) {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate((id) => (window as any).__aoth.game.session.startLocal(7, id), mapId);
  await page.waitForFunction((id) => (window as any).__aoth.game.board?.map.def.id === id, mapId);
  await idle(page);
}
/** The whole local state, with what the client is not shown. */
const truth = (page: Page): Promise<GameState> => page.evaluate(() => (window as any).__aoth.game.session.localState);
const place = async (page: Page, unitId: string, x: number, y: number) => { await send(page, { type: 'debug', op: 'place', unitId, cell: { x, y } } as never); await idle(page); };
const use = async (page: Page, heroId: string, objectId: string) => {
  await page.evaluate((id) => { const s = structuredClone((window as any).__aoth.game.session.localState); Object.assign(s.units[id], { ap: 2, activated: false }); s.activeHeroId = id; (window as any).__aoth.game.session.localState = s; }, heroId);
  await send(page, { type: 'interact', heroId, objectId } as never);
  await idle(page);
};
const look = (page: Page, x: number, y: number, dist: number, floor: 'auto' | -1 | 0 | 1 = 'auto') => page.evaluate(async (v) => {
  const b = (window as any).__aoth.game.board;
  await new Promise((r) => setTimeout(r, 700)); // the camera may still be on its way to who was just put down
  b.setFloorView(v.floor); b.setOverlay([]); b.focusOn({ x: v.x, y: v.y }, true, v.dist);
  await new Promise((r) => setTimeout(r, 1200));
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); // on a loaded machine the first frame of a new view may take longer than that
}, { x, y, dist, floor });

test('I → II: la llave abre la puerta, el grupo baja y el archivo lo recibe', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'rellegar_ford');
  await expect(page.getByTestId('goals').locator('li')).toHaveCount(2);

  const key = Object.values((await truth(page)).objects).find((o) => o.holds === 'key')!;
  expect((await view(page))!.objects[key.id]!.holds).toBeUndefined(); // the client is not told which bundle it is
  // no key, no door
  await place(page, 'kael', 14, 14);
  await use(page, 'kael', 'lock');
  expect((await view(page))!.objects['gate_14_13']!.state).toBe('closed');
  // the bundle, opened by whoever stands beside it (the sunken one asks for a test, so it may take more than one try)
  const beside = { bundle_ford: [7, 26], bundle_shoal: [17, 25], bundle_wreck: [21, 22], bundle_ledge: [3, 32], bundle_nave: [9, 10] }[key.id] as [number, number];
  await place(page, 'kael', ...beside);
  for (let i = 0; i < 25 && (await view(page))!.objects[key.id]!.state === 'closed'; i++) await use(page, 'kael', key.id);
  expect((await view(page))!.units['kael']!.inventory).toContain('bronze_key');
  await page.screenshot(shot('llave'));

  await place(page, 'kael', 14, 14);
  await use(page, 'kael', 'lock');
  expect((await view(page))!.objects['gate_14_13']!.state).toBe('open');
  await place(page, 'sylra', 14, 15); await place(page, 'eldric', 15, 15); await place(page, 'maelis', 15, 16);
  // a real step onto the stair, by the last hero, is what takes the party down
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); Object.assign(s.units.kael, { ap: 2, move: 5, activated: false }); s.activeHeroId = 'kael'; g.session.localState = s; });
  await send(page, { type: 'move', heroId: 'kael', to: { x: 15, y: 14 } } as never);
  await expect.poll(async () => (await view(page))?.mapId, { timeout: 60_000 }).toBe('rellegar_archives');
  await page.waitForFunction(() => (window as any).__aoth.game.board?.map.def.id === 'rellegar_archives');
  await idle(page);
  const s = (await view(page))!;
  expect(s.outcomes).toContain('rellegar_ford:key');
  expect(s.units['kael']!.y).toBeGreaterThanOrEqual(22);
  expect(errors).toEqual([]);
});

test('II: un pilar cae, cierra la escalera, abre la toma y se sale con el Registro', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'rellegar_archives');
  await expect(page.getByTestId('pillars')).toContainText('4/4');
  await look(page, 14, 16, 34);
  await page.screenshot(shot('pilares-enteros'));

  const reg = Object.values((await truth(page)).objects).find((o) => o.holds === 'register')!;
  const at = { coffer_library: [9, 4], coffer_scribes: [13, 6], coffer_names: [13, 2] }[reg.id] as [number, number];
  await place(page, 'kael', ...at);
  for (let i = 0; i < 25 && (await view(page))!.objects[reg.id]!.state === 'closed'; i++) await use(page, 'kael', reg.id);
  expect((await view(page))!.units['kael']!.inventory).toContain('sleepers_register');

  // with the book gone the roof gives a little every round: leave two pillars at their last crack and let the rounds run
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); for (const id of ['pillar_stair', 'pillar_armoury']) Object.assign(s.objects[id], { hp: 1, state: 'cracked' }); for (const u of Object.values(s.units) as any[]) if (u.side === 'hero') { u.maxHp = 999; u.hp = 999; } g.session.localState = s; });
  for (let i = 0; i < 14 && ((await view(page))!.objects['pillar_stair']!.state !== 'fallen' || (await view(page))!.objects['pillar_armoury']!.state !== 'fallen'); i++) { await send(page, { type: 'endRound' }); await idle(page); await page.waitForFunction(() => { const s = (window as any).__aoth.game.view(); return s.phase !== 'enemies'; }); await idle(page); }
  const s = (await view(page))!;
  expect([s.objects['pillar_stair']!.state, s.objects['pillar_armoury']!.state]).toEqual(['fallen', 'fallen']);
  expect(Object.keys(s.flood ?? {}).length).toBeGreaterThan(5);
  await expect(page.getByTestId('pillars')).toContainText('2/4');
  await look(page, 11, 19, 26);
  await page.screenshot(shot('derrumbe'));

  // the stair is shut, so the way out is the intake
  const taken = (x: number, y: number) => view(page).then((v) => Object.values(v!.units).some((u) => !u.dead && u.side === 'enemy' && u.x === x && u.y === y && !u.z));
  const free: [number, number][] = [];
  for (const [x, y] of [[4, 30], [5, 30], [4, 31], [5, 31], [6, 31], [5, 32]] as const) if (!(await taken(x, y))) free.push([x, y]);
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); for (const u of Object.values(s.units) as any[]) if (u.side === 'enemy' && !u.dead) { u.dead = true; u.hp = 0; } g.session.localState = s; }); // the way is asserted here, not the pursuit
  for (const [i, id] of (['sylra', 'eldric', 'maelis'] as const).entries()) await place(page, id, ...free[i]!);
  await place(page, 'kael', 5, 28);
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); Object.assign(s.units.kael, { ap: 2, move: 5, hp: 99, activated: false, downed: false, statuses: [] }); s.activeHeroId = 'kael'; g.session.localState = s; });
  await look(page, 6, 28, 17);
  await page.screenshot(shot('salida-toma'));
  await send(page, { type: 'move', heroId: 'kael', to: { x: 5, y: 29 } } as never);
  await expect.poll(async () => (await view(page))!.phase, { timeout: 60_000 }).toBe('victory');
  expect((await view(page))!.outcomes).toContain('rellegar_archives:ruined');
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]);
});

// The canal is a chamber on several heights: a pointer has to find the right one, legs the stair, and arrows the drop.
test('II: se apunta, se baja y se combate entre la terraza, la escalinata y el muelle', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'rellegar_archives');
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await idle(page);
  const aim = (x: number, y: number) => page.evaluate((c) => {
    const b = (window as any).__aoth.board, v = b.cellWorld(c).project(b.camera), r = b.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }, { x, y });
  // clear of the figures: the stage is ours
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); for (const u of Object.values(s.units) as any[]) if (u.side === 'enemy' && u.defId !== 'goblin_archer') { u.dead = true; u.hp = 0; } g.session.localState = s; });
  // every height under the pointer: quay, water, flight, terrace, hall, library, the foot of the way in
  for (const [x, y] of [[9, 21], [5, 23], [8, 18], [10, 14], [20, 14], [13, 5], [20, 26]] as const) {
    await look(page, x, y, 16);
    const at = await aim(x, y);
    await page.mouse.move(at.x, at.y);
    expect(await page.evaluate(() => (window as any).__aoth.board.hoverCell), `${x},${y}`).toMatchObject({ x, y });
  }
  const foe = Object.values((await view(page))!.units).find((u) => u.defId === 'goblin_archer' && !u.dead)!.id;
  await place(page, 'kael', 8, 15); await place(page, 'sylra', 11, 15); await place(page, foe, 10, 21);
  const ready = (id: string) => page.evaluate((h) => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); Object.assign(s.units[h], { ap: 2, move: 5, activated: false }); s.activeHeroId = h; g.session.localState = s; }, id);
  // down the great stair, by clicking on it
  await ready('kael');
  await look(page, 8, 17, 14);
  const step = await aim(8, 18);
  await page.mouse.move(step.x, step.y); await page.mouse.click(step.x, step.y);
  await idle(page);
  expect((await view(page))!.units['kael']).toMatchObject({ x: 8, y: 18 });
  const heights = await page.evaluate(() => { const b = (window as any).__aoth.board, f = (x: number, y: number) => b.cellWorld({ x, y }).y; return [f(8, 15), f(8, 18), f(8, 20), f(5, 23)]; });
  expect(heights[0]! - heights[2]!).toBeGreaterThan(3.5); // a real drop, not a painted one
  expect(heights[0]! > heights[1]! && heights[1]! > heights[2]! && heights[2]! > heights[3]!).toBe(true);
  // from the edge of the terrace on to the quay, four metres below
  await ready('sylra');
  const before = (await view(page))!.log.length;
  await send(page, { type: 'ability', heroId: 'sylra', abilityId: 'precise_shot', target: { unitId: foe } } as never);
  await idle(page);
  expect((await view(page))!.log.length).toBeGreaterThan(before);
  expect((await view(page))!.units['sylra']!.ap).toBeLessThan(2);
  await place(page, 'eldric', 9, 20); await place(page, 'maelis', 12, 14);
  await page.evaluate(() => { const b = (window as any).__aoth.board; b.setPath(null); b.setSelected('sylra'); });
  await look(page, 10, 18, 21);
  await page.screenshot(shot('combate-alturas'));
  expect(errors).toEqual([]);
});

test('partida completa de los dos encuentros sin atajos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'rellegar_ford');
  const { state, commands } = await playUntilOver([page], () => page, page, 1500);
  console.log(`[rellegar] ${state.mapId} ${state.phase} rondas=${state.round} comandos=${commands} desenlaces=${(state.outcomes ?? []).join(',')}`);
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
  await page.screenshot(shot('final'));
  expect(['victory', 'defeat']).toContain(state.phase);
  expect(errors).toEqual([]);
});
