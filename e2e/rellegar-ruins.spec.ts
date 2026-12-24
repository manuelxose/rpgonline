import { expect, type Page } from '@playwright/test';
import { fastSettings, idle, playUntilOver, send, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// The two encounters of the repose of Rellegar through the real client. Figures are put in place with the debug panel's own
// command; everything asserted (key, lock, passage, collapse, flood, escape) happens through the ordinary rules.
const shot = (name: string) => ({ path: `docs/evidencias/rellegar/${name}.jpg`, quality: 88, type: 'jpeg' as const });

async function open(page: Page, mapId: string) {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('new-game').click({ timeout: 150_000 }); // the click returns once the first board is up, and other sessions may hold the GPU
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
/** A real step of a hero with its activation whole and free of whatever the Hollow's cards have put on it. */
const step = async (page: Page, heroId: string, x: number, y: number) => {
  await page.evaluate((id) => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); Object.assign(s.units[id], { ap: 2, move: 5, activated: false, statuses: [] }); s.activeHeroId = id; g.session.localState = s; }, heroId);
  await send(page, { type: 'move', heroId, to: { x, y } } as never);
};
const look = (page: Page, x: number, y: number, dist: number, floor: 'auto' | -1 | 0 | 1 = 'auto') => page.evaluate(async (v) => {
  const b = (window as any).__aoth.game.board;
  const rest = (ms: number) => new Promise((r) => setTimeout(r, ms)), late = performance.now() + 60_000;
  await rest(700);
  // the camera may still be on its way to who was just put down, and on a loaded machine that way is long
  do {
    while (b.tween.busy && performance.now() < late) await rest(100);
    b.setFloorView(v.floor); b.setOverlay([]); b.focusOn({ x: v.x, y: v.y }, true, v.dist);
    await rest(1200);
  } while (Math.hypot(b.target.x - v.x - 0.5, b.target.z - v.y - 0.5) > 0.1 && performance.now() < late);
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); // on a loaded machine the first frame of a new view may take longer than that
}, { x, y, dist, floor });

test('I → II: la corriente se lleva el fardo elegido, y quien encuentra la llave termina el vado con solo entrar', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'rellegar_ford');
  await expect(page.getByTestId('goals').locator('li')).toHaveCount(2);

  const key = Object.values((await truth(page)).objects).find((o) => o.holds === 'key')!;
  expect((await view(page))!.objects[key.id]!.holds).toBeUndefined(); // the client is not told which bundle it is
  // the party gives one up: any but the key's, so that the rest of the test finds it where it was
  const lost = ['bundle_reeds', 'bundle_ford'].find((id) => id !== key.id)!;
  await expect(page.getByTestId('current').getByRole('button')).toHaveCount(5);
  await page.screenshot(shot('corriente'));
  await page.getByTestId('current').getByRole('button', { name: lost === 'bundle_reeds' ? 'Fardo de los juncos' : 'Fardo del vado' }).click();
  await expect.poll(async () => (await view(page))!.marked).toBe(lost);
  await send(page, { type: 'endRound' } as never);
  await expect.poll(async () => (await view(page))!.round, { timeout: 90_000 }).toBe(2);
  await idle(page);
  expect((await view(page))!.objects[lost]).toMatchObject({ x: 25, y: 29, state: 'closed' });
  expect((await view(page))!.objects[lost]!.holds).toBeTruthy(); // what the river takes, everybody sees
  await expect(page.getByTestId('current').getByRole('button')).toHaveCount(4);
  // no key, no door
  await place(page, 'kael', 14, 17);
  await step(page, 'kael', 14, 16);
  expect(await view(page)).toMatchObject({ mapId: 'rellegar_ford', objects: { gate_14_13: { state: 'closed' } } });
  // the bundle, opened by whoever stands beside it
  const beside = { bundle_reeds: [2, 24], bundle_ford: [6, 25], bundle_shoal: [9, 24], bundle_stones: [13, 23], bundle_bend: [18, 23] }[key.id] as [number, number];
  await place(page, 'kael', ...beside);
  for (let i = 0; i < 25 && (await view(page))!.objects[key.id]!.state === 'closed'; i++) await use(page, 'kael', key.id);
  expect((await view(page))!.units['kael']!.inventory).toContain('bronze_key');
  await page.screenshot(shot('llave'));

  // its bearer alone: the others are still wherever the fight left them
  await place(page, 'kael', 14, 17);
  await step(page, 'kael', 15, 16);
  await expect(page.getByTestId('interlude')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('ending')).toHaveText('La llave del abad');
  await page.screenshot(shot('victoria-llave'));
  await page.getByTestId('go-on').click({ timeout: 150_000 }); // the click returns once the next board is up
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

  // with the book gone the roof gives a little every third round: leave two pillars at their last crack and play only those rounds
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); for (const id of ['pillar_stair', 'pillar_armoury']) Object.assign(s.objects[id], { hp: 1, state: 'cracked' }); for (const u of Object.values(s.units) as any[]) if (u.side === 'hero') { u.maxHp = 999; u.hp = 999; } g.session.localState = s; });
  for (let i = 0; i < 14 && ((await view(page))!.objects['pillar_stair']!.state !== 'fallen' || (await view(page))!.objects['pillar_armoury']!.state !== 'fallen'); i++) {
    await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); s.round = Math.ceil(s.round / 3) * 3; for (const id of ['pillar_hall', 'pillar_library']) Object.assign(s.objects[id], { hp: 4, state: 'whole' }); g.session.localState = s; });
    await send(page, { type: 'endRound' }); await idle(page); await page.waitForFunction(() => { const s = (window as any).__aoth.game.view(); return s.phase !== 'enemies'; }); await idle(page); }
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
  // what a player has on screen: whose turn it is, how far they can go over the heights, and who is against them
  const archers = Object.values((await view(page))!.units).filter((u) => u.defId === 'goblin_archer' && !u.dead).map((u) => u.id);
  const turn = async (id: string, at: [number, number], x: number, y: number, dist: number, name: string) => {
    await ready(id); await place(page, id, ...at); // the move is also what shows the new turn on screen
    await page.mouse.move(960, 30);
    await look(page, x, y, dist);
    await page.evaluate(() => (window as any).__aoth.game.refreshOverlays());
    expect(await page.evaluate(() => (window as any).__aoth.board.overlay.count)).toBeGreaterThan(8);
    await page.waitForTimeout(400);
    await page.screenshot(shot(name));
  };
  if (archers[1]) await place(page, archers[1], 8, 21);
  await turn('sylra', [9, 15], 10, 17, 24, 'combate-alturas');
  await turn('kael', [8, 19], 8, 18, 16, 'combate-escalinata');
  await place(page, 'maelis', 21, 15); await place(page, foe, 22, 13); if (archers[1]) await place(page, archers[1], 18, 11);
  await turn('kael', [19, 13], 20, 13, 15, 'combate-sala');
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
