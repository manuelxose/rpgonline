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
  b.setFloorView(v.floor); b.setOverlay([]); b.focusOn({ x: v.x, y: v.y }, true, v.dist);
  await new Promise((r) => setTimeout(r, 1200));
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
  expect(s.units['kael']!.x).toBeGreaterThanOrEqual(14);
  expect(errors).toEqual([]);
});

test('II: un pilar cae, cierra la escalera, abre la toma, y se sale con el Registro', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'rellegar_archives');
  await expect(page.getByTestId('pillars')).toContainText('4/4');
  await look(page, 15, 9, 22, -1);
  await page.screenshot(shot('pilares-enteros'));

  const reg = Object.values((await truth(page)).objects).find((o) => o.holds === 'register')!;
  const at = { coffer_library: [25, 5], coffer_scribes: [25, 13], coffer_armoury: [4, 5], coffer_names: [14, 3] }[reg.id] as [number, number];
  await place(page, 'kael', ...at);
  for (let i = 0; i < 25 && (await view(page))!.objects[reg.id]!.state === 'closed'; i++) await use(page, 'kael', reg.id);
  expect((await view(page))!.units['kael']!.inventory).toContain('sleepers_register');

  // with the book gone the roof gives a little every round: leave two pillars at their last crack and let the rounds run
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); for (const id of ['pillar_gate', 'pillar_canal']) Object.assign(s.objects[id], { hp: 1, state: 'cracked' }); for (const u of Object.values(s.units) as any[]) if (u.side === 'hero') { u.maxHp = 99; u.hp = 99; } g.session.localState = s; });
  for (let i = 0; i < 4 && ((await view(page))!.objects['pillar_gate']!.state !== 'fallen' || (await view(page))!.objects['pillar_canal']!.state !== 'fallen'); i++) { await send(page, { type: 'endRound' }); await idle(page); await page.waitForFunction(() => { const s = (window as any).__aoth.game.view(); return s.phase !== 'enemies'; }); await idle(page); }
  const s = (await view(page))!;
  expect([s.objects['pillar_gate']!.state, s.objects['pillar_canal']!.state]).toEqual(['fallen', 'fallen']);
  expect(Object.keys(s.flood ?? {}).length).toBeGreaterThan(5);
  await expect(page.getByTestId('pillars')).toContainText('2/4');
  await look(page, 13, 11, 20, -1);
  await page.screenshot(shot('derrumbe'));

  // the stair is shut, so the way out is the towpath
  const taken = (x: number, y: number) => view(page).then((v) => Object.values(v!.units).some((u) => !u.dead && u.side === 'enemy' && u.x === x && u.y === y && !u.z));
  const free: [number, number][] = [];
  for (const [x, y] of [[7, 17], [8, 17], [7, 18], [8, 18], [7, 16], [8, 16]] as const) if (!(await taken(x, y))) free.push([x, y]);
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); for (const u of Object.values(s.units) as any[]) if (u.side === 'enemy' && !u.dead) { u.dead = true; u.hp = 0; } g.session.localState = s; }); // the way is asserted here, not the pursuit
  for (const [i, id] of (['sylra', 'eldric', 'maelis', 'kael'] as const).entries()) await place(page, id, ...free[i]!);
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); Object.assign(s.units.kael, { ap: 2, move: 5, activated: false, downed: false }); s.activeHeroId = 'kael'; g.session.localState = s; });
  await look(page, 7, 16, 14, -1);
  await page.screenshot(shot('salida-toma'));
  await send(page, { type: 'move', heroId: 'kael', to: { x: 7, y: 19 } } as never);
  await expect.poll(async () => (await view(page))!.phase, { timeout: 60_000 }).toBe('victory');
  expect((await view(page))!.outcomes).toContain('rellegar_archives:ruined');
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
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
