import { expect, type Page } from '@playwright/test';
import { expectSameRevision, fastSettings, idle, playUntilOver, send, skipIntro, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// Arrizon's archive through the real client. Figures, loads and gauges are set by hand, as a table laid out for the case;
// everything asserted (falls, fire, registers, gates, endings, what passes from one map to the next) happens through the ordinary rules.
const shot = (name: string) => ({ path: `docs/evidencias/caldera/${name}.jpg`, quality: 86, type: 'jpeg' as const });
const A = 'caldera_threshold', B = 'caldera_archive';
const on = (page: Page, id: string, timeout = 150_000) => page.waitForFunction((id) => (window as any).__aoth?.game?.board?.map.def.id === id, id, { timeout });

async function open(page: Page, map: string) {
  await page.goto('/');
  await page.getByTestId('new-game').click({ timeout: 150_000 });
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate((m) => (window as any).__aoth.game.session.startLocal(7, m), map);
  await on(page, map);
  await idle(page);
}
/** Changes the local state by hand. Whatever the function needs from outside goes in `arg`. */
const set = (page: Page, change: (s: GameState, arg: any) => void, arg?: unknown) => page.evaluate(([f, arg]) => {
  const { session } = (window as any).__aoth.game, s = structuredClone(session.localState);
  (0, eval)('(' + f + ')')(s, arg); session.localState = s; session.emitLocal([], undefined);
}, [change.toString(), arg] as const).then(() => idle(page));
/** A hero with a whole turn ahead, standing where the case needs them. */
const ready = (page: Page, id: string, x: number, y: number, z = 0) => set(page, (s, [id, x, y, z]) => {
  const u = s.units[id]!, c = u.carries && s.objects[u.carries];
  Object.assign(u, { x, y, z, ap: 2, move: 5, hp: 14, fatigue: 0, activated: false, cooldowns: {}, statuses: [] }); if (!z) delete u.z;
  if (c) Object.assign(c, { x, y });
  s.activeHeroId = id;
}, [id, x, y, z]);
const use = async (page: Page, hero: string, x: number, y: number, objectId: string) => { await ready(page, hero, x, y); await send(page, { type: 'interact', heroId: hero, objectId } as never); await idle(page); };
/** A capture with what it is about in the middle of it. */
const snap = async (page: Page, name: string, x: number, y: number, dist = 13, pitch = .8, turn = 0) => {
  await page.evaluate(async ([x, y, dist, pitch, turn]) => {
    const b = (window as any).__aoth.game.board; b.yawIndex = turn; b.yaw = Math.PI / 4 + turn! * Math.PI / 2; b.updateCutaway(true);
    for (const end = performance.now() + 1500; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x, y }, true); b.dist = dist; b.pitch = pitch; }
  }, [x, y, dist, pitch, turn]);
  await page.screenshot(shot(name));
};
/** Nobody in the house, so a turn of the enemies only closes the round. */
const alone = (page: Page) => set(page, (s) => { for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.defId !== 'veyr') delete s.units[u.id]; });
const unit = async (page: Page, id: string) => (await view(page))!.units[id]!;
const walk = (page: Page, id: string, x: number, y: number) => send(page, { type: 'move', heroId: id, to: { x, y } } as never);
/** Three wait inside and the last one walks in, which is what closes either map. */
const lastOneIn = async (page: Page, spots: [string, number, number][], from: [number, number], to: [number, number]) => {
  await set(page, (s, spots) => { for (const [id, x, y] of spots) { Object.assign(s.units[id]!, { x, y, hp: 14 }); delete s.units[id]!.z; } }, spots);
  await ready(page, 'kael', ...from);
  await walk(page, 'kael', ...to);
};
const intoLift = (page: Page) => lastOneIn(page, [['sylra', 37, 23], ['eldric', 38, 24], ['maelis', 39, 23]], [38, 20], [38, 22]);
const outByDoor = (page: Page) => lastOneIn(page, [['sylra', 14, 28], ['eldric', 16, 29], ['maelis', 18, 28]], [17, 24], [17, 27]);
/** `out` registers in the arks, `lost` burnt and the rest where they lie. */
const registers = (page: Page, out: number, lost = 0) => set(page, (s, [out, lost]) => { for (let i = 1; i <= 5; i++) s.objects['record_' + i]!.state = i <= out ? 'out' : i <= out + lost ? 'lost' : 'closed'; }, [out, lost]);
const light = async (page: Page) => { await send(page, { type: 'debug', op: 'revealAll' } as never); await idle(page); await set(page, (s) => { for (const o of Object.values(s.objects)) if (o.kind === 'gate') o.state = 'closed'; }); await alone(page); };
const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };

for (const [how, title, heat] of [['cooled', 'Agua por las paredes', 0], ['open', 'Huele a papel', 14], ['setback', 'La escalera de servicio', 28]] as const) {
  test(`la caldera acaba «${title}» y el archivo empieza a ${heat} grados de calor`, async ({ page }) => {
    const errors = watch(page);
    await fastSettings(page);
    await open(page, A);
    await light(page);
    if (how === 'setback') { await send(page, { type: 'debug', op: 'clockNear' } as never); await send(page, { type: 'endRound' } as never); }
    else {
      if (how === 'cooled') await use(page, 'maelis', 30, 13, 'valve');
      await use(page, 'kael', 15, 4, 'weight_a');
      const half = (await view(page))!;
      expect([half.objects['gate_28_8']!.state, half.objects['gate_38_21']!.state]).toEqual(['open', 'closed']); // the bridge, and not yet the lift
      await use(page, 'kael', 31, 23, 'weight_b');
      expect((await view(page))!.objects['gate_38_21']!.state).toBe('open');
      if (how === 'open') await page.screenshot(shot('elevador-abierto'));
      await intoLift(page);
    }
    await expect(page.getByTestId('ending')).toHaveText(title, { timeout: 90_000 });
    await expect(page.getByTestId('interlude').locator('h1')).toHaveText(how === 'setback' ? 'Encuentro perdido' : 'Encuentro ganado');
    await page.screenshot(shot('caldera-' + how));
    await page.getByTestId('go-on').click({ timeout: 150_000 });
    await on(page, B);
    await idle(page);
    const s = (await view(page))!;
    expect(s.outcomes).toContain(`${A}:${how}`);
    expect(s.outcomes!.includes(`${A}:goal:seal`)).toBe(how === 'cooled');
    expect(s.gauges!['heat']!.n).toBe(heat);
    expect(s.units['kael']!.x < 9).toBe(how === 'setback'); // the service stair is at the far side of the house
    await page.reload(); // read again from the save, it does not start the second map twice
    await page.getByTestId('continue').click({ timeout: 150_000 });
    await on(page, B);
    await idle(page);
    const back = (await view(page))!;
    expect([back.outcomes, back.gauges, back.units, back.objects]).toEqual([s.outcomes, s.gauges, s.units, s.objects]);
    expect(errors).toEqual([]);
  });
}

test('caer: un héroe del puente al conducto, un enemigo a la lava, una sola vez y también al volver a cargar', async ({ page }) => {
  const errors = watch(page);
  await fastSettings(page);
  await open(page, A);
  await light(page);
  // the same square on two floors: one walks over the bridge while the other passes under it
  await ready(page, 'sylra', 28, 13, 1);
  await ready(page, 'eldric', 26, 13);
  await walk(page, 'eldric', 28, 13);
  await idle(page);
  const two = (await view(page))!;
  expect([two.units['sylra'], two.units['eldric']].map((u) => [u!.x, u!.y, u!.z ?? 0])).toEqual([[28, 13, 1], [28, 13, 0]]);
  // the view goes to whoever is on the bridge, not to the duct under it
  await ready(page, 'sylra', 28, 13, 1);
  const inView = await page.evaluate(() => { const g = (window as any).__aoth.game, b = g.board; void b.focusOn(g.view().units['sylra'], true, 14); b.camera.updateMatrixWorld(); return new Promise<number>((r) => setTimeout(() => r(Math.abs(b.unitWorld('sylra', 1).project(b.camera).y)), 1500)); });
  expect(inView).toBeLessThan(0.4);
  // nobody walks into the lava, however much they are told to
  await ready(page, 'kael', 31, 8);
  const rev = (await view(page))!.revision;
  await page.evaluate(() => (window as any).__aoth.game.onCellClick({ x: 31, y: 9 }, 0));
  await walk(page, 'kael', 31, 9);
  await page.waitForTimeout(600);
  expect((await view(page))!.revision).toBe(rev);
  // Kael's shield, and one who burns under the bridge
  await set(page, (s) => { const m = { ...Object.values(s.units).find((u) => u.side === 'hero')!, id: 'foe', defId: 'obsidian_pilgrim', side: 'enemy' as const, x: 31, y: 8, hp: 40, maxHp: 40, awake: true, statuses: [], inventory: [], equipment: {} }; delete (m as any).z; delete (m as any).carries; s.units['foe'] = m as never; });
  // aiming at it says where it will land, before anything is spent
  await ready(page, 'kael', 31, 7);
  await page.evaluate(() => { const g = (window as any).__aoth.game; g.mode.set({ kind: 'ability', abilityId: 'shield_bash' }); g.hover.set({ x: 31, y: 8 }); });
  await expect(page.getByTestId('push')).toContainText('cae a la lava: pierde 4 más');
  await page.evaluate(() => { const g = (window as any).__aoth.game; g.mode.set({ kind: 'move' }); g.hover.set(null); });
  for (let i = 0; i < 12 && (await unit(page, 'foe')).y === 8; i++) { await ready(page, 'kael', 31, 7); await send(page, { type: 'ability', heroId: 'kael', abilityId: 'shield_bash', target: { unitId: 'foe' } } as never); await page.waitForTimeout(200); await idle(page); }
  expect([(await unit(page, 'foe')).x, (await unit(page, 'foe')).y]).toEqual([31, 9]);
  await snap(page, 'empujado-a-la-lava', 31, 9);
  await alone(page);
  // Veyr's chain does the same to a hero: down to the duct, with the damage of the height and no more (not to Kael: he keeps his feet once a round)
  await set(page, (s) => { for (const [id, x, y] of [['kael', 5, 22], ['eldric', 5, 23], ['maelis', 5, 24]] as const) { Object.assign(s.units[id]!, { x, y, activated: true }); delete s.units[id]!.z; } });
  for (let i = 0; i < 12; i++) {
    await set(page, (s) => { const k = s.units['sylra']!, v = { ...k, id: 'keeper', defId: 'veyr', side: 'enemy' as const, x: 28, y: 13, z: 1, hp: 60, maxHp: 60, awake: true, statuses: [], inventory: [], equipment: {}, cooldowns: { ash_eruption: 9 }, activated: false }; delete (v as any).carries; s.units['keeper'] = v as never; Object.assign(k, { x: 29, y: 13, z: 1, hp: 14, statuses: [], downed: false }); });
    await send(page, { type: 'endRound' } as never);
    await page.waitForTimeout(400); await idle(page);
    const k = await unit(page, 'sylra');
    if (!k.z) break;
  }
  const fallen = await unit(page, 'sylra');
  expect([fallen.x, fallen.z ?? 0]).toEqual([30, 0]); // a square past the edge, on the floor of the duct
  expect([12, 13, 14]).toContain(fallen.y);
  expect(fallen.hp).toBeLessThan(14);
  await snap(page, 'caido-al-conducto', fallen.x, fallen.y, 15);
  await page.reload();
  await page.getByTestId('continue').click({ timeout: 150_000 });
  await on(page, A);
  await idle(page);
  const back = await unit(page, 'sylra');
  expect([back.x, back.y, back.z ?? 0, back.hp]).toEqual([30, fallen.y, 0, fallen.hp]);
  expect(errors).toEqual([]);
});

test('el fuego avisa una vez, se lleva lo que nadie recoge y calla cuando se apaga el brasero; pasar por él se pregunta', async ({ page }) => {
  const errors = watch(page);
  await fastSettings(page);
  await open(page, B);
  await light(page);
  await set(page, (s) => { Object.assign(s.objects['record_2']!, { x: 14, y: 12 }); s.gauges!['heat']!.n = 34; s.round = 4; delete s.units[Object.values(s.units).find((u) => u.defId === 'veyr')!.id]; });
  const record = async () => (await view(page))!.objects['record_2']!;
  const nextRound = async () => { const r = (await view(page))!.round; await send(page, { type: 'endRound' } as never); await expect.poll(async () => (await view(page))!.round, { timeout: 90_000 }).toBe(r + 1); await idle(page); await alone(page); };
  await nextRound(); // round 5: the warning, and the first table alight
  expect(await record()).toMatchObject({ state: 'closed', scorched: true });
  await snap(page, 'registro-en-peligro', 14, 12, 11);
  // a burning square is on the way: the first press asks, the second goes
  await ready(page, 'kael', 13, 16);
  const flames = await page.evaluate(() => { const g = (window as any).__aoth.game; return [...g.reach().entries()].filter(([, i]: any) => i.hazards).length; });
  expect(flames).toBeGreaterThan(0);
  const press = () => page.evaluate(() => (window as any).__aoth.game.onCellClick({ x: 13, y: 17 }, 0));
  const rev = (await view(page))!.revision;
  await press();
  await expect(page.getByText('Camino peligroso')).toBeVisible();
  expect((await view(page))!.revision).toBe(rev);
  await press();
  await idle(page);
  expect((await unit(page, 'kael')).y).toBe(17);
  expect((await unit(page, 'kael')).statuses.map((x) => x.id)).toContain('burning');
  await set(page, (s) => { s.round = 8; });
  await nextRound(); // round 9: what was warned of is gone
  expect((await record()).state).toBe('lost');
  await set(page, (s) => { Object.assign(s.objects['record_2']!, { state: 'closed' }); s.round = 12; });
  await use(page, 'kael', 16, 14, 'brazier_hall');
  await snap(page, 'brasero-apagado', 16, 14, 11);
  const gates = (await view(page))!.objects;
  expect(['gate_14_3', 'gate_9_8'].map((g) => gates[g]!.state)).toEqual(['open', 'open']); // and the keeper's gates go up
  await nextRound(); // round 13: a cold brazier takes nothing
  expect((await record()).scorched).toBeFalsy();
  expect(errors).toEqual([]);
});

test('un registro de principio a fin: se coge, pasa de mano en mano por un guardado y entra una vez en el arca', async ({ page }) => {
  await fastSettings(page);
  await open(page, B);
  await light(page);
  const r = (await view(page))!.objects['record_1']!;
  await use(page, 'kael', r.x, r.y + 1, 'record_1');
  expect((await unit(page, 'kael')).carries).toBe('record_1');
  await page.reload();
  await page.getByTestId('continue').click({ timeout: 150_000 });
  await on(page, B);
  await idle(page);
  expect((await unit(page, 'kael')).carries).toBe('record_1');
  await expect(page.getByTestId('load-kael')).toHaveText('Lleva una carga');
  const k = await unit(page, 'kael'); await snap(page, 'registro-en-brazos', k.x, k.y, 9);
  await use(page, 'kael', 14, 28, 'ark');
  await use(page, 'kael', 14, 28, 'ark');
  const s = (await view(page))!;
  expect([s.objects['record_1']!.state, s.units['kael']!.carries, s.objective.progress]).toEqual(['out', undefined, 1]);
});

for (const [how, title, won] of [['whole', 'Los cinco', true], ['saved', 'Lo bastante', true], ['partial', 'Hojas sueltas', false], ['burnt', 'Ceniza legible', false], ['hollow', 'Consulta en sala', false]] as const) {
  test(`el archivo acaba «${title}»`, async ({ page }) => {
    await fastSettings(page);
    await open(page, B);
    await light(page);
    if (how === 'whole') { // four are out; the fifth is carried in, and with it the goal is met
      await registers(page, 4); await set(page, (s) => { s.goals!['all'] = 4; s.objective.progress = 4; });
      const r = (await view(page))!.objects['record_5']!, side = await page.evaluate(({ x, y }) => { const m = (window as any).__aoth.game.board.map; return [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => [x + dx!, y + dy!]).find(([a, b]) => m.terrainAt(a, b).kind === 'floor' && m.levelAt(a, b) === m.levelAt(x, y)); }, r);
      await use(page, 'kael', side![0]!, side![1]!, 'record_5'); await use(page, 'kael', 14, 28, 'ark');
    } else if (won) await registers(page, 3);
    if (won) { await use(page, 'kael', 16, 14, 'brazier_hall'); await outByDoor(page); }
    else if (how === 'hollow') await send(page, { type: 'debug', op: 'downParty' } as never);
    else {
      await registers(page, how === 'partial' ? 1 : 0);
      await set(page, (s) => { s.gauges!['heat']!.n = 99; for (const u of Object.values(s.units)) if (u.side === 'hero') u.hp = 14; });
      await send(page, { type: 'endRound' } as never);
      await expect.poll(async () => (await view(page))!.round, { timeout: 90_000 }).toBe(2);
      await idle(page);
      expect((await view(page))!.phase).toBe('heroes'); // a whole round of grace at the brim
      await send(page, { type: 'endRound' } as never);
    }
    await expect(page.getByTestId('ending')).toHaveText(title, { timeout: 90_000 });
    await page.waitForTimeout(1200);
    await page.screenshot(shot('archivo-' + how));
    const s = (await view(page))!;
    expect(s.phase).toBe(won ? 'victory' : 'defeat');
    expect(s.outcomes).toContain(`${B}:${how}`);
    expect(s.outcomes!.includes(`${B}:goal:all`)).toBe(how === 'whole');
    if (how !== 'burnt') return;
    await page.getByTestId('play-again').click(); // lost, and played again from the start
    await expect.poll(async () => (await view(page))?.phase, { timeout: 90_000 }).toBe('heroes');
    await idle(page);
    const again = (await view(page))!;
    expect([again.mapId, again.phase, again.round, again.outcomes ?? []]).toEqual([B, 'heroes', 1, []]);
  });
}

test('desde el libro: el camino, la portada, los dos encuentros y lo que queda escrito', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-sangre').click();
  await page.evaluate(() => {
    const { service, simulate } = (window as any).__aothBook;
    service.begin();
    const advance = (until: string[]) => { for (let i = 0; i < 20; i++) { const b = service.prog(); if (until.includes(b.phase)) return; const c = b.scene && service.book().scenes[b.scene].choices; service.act(c && !b.chosen ? { type: 'choose', choice: c[0].id } : { type: 'next' }); } };
    for (const [hero, cls] of Object.entries({ kael: 'bastion', sylra: 'watcher', eldric: 'sealwright', maelis: 'lightwarden' })) service.act({ type: 'class', hero, cls });
    advance(['map']);
    for (const to of ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia']) { service.act({ type: 'go', to }); advance(['mission']); simulate('heroes'); advance(['map']); }
  });
  await page.getByTestId('book-open').click();
  await expect(page.getByTestId('mark-now')).toBeVisible();
  await page.locator('.pages').getByTestId('go-faro').click();
  await page.waitForTimeout(1500);
  await page.screenshot(shot('libro-mapa'));
  await page.locator('.pages').getByTestId('set-out').click();
  await page.waitForTimeout(2500);
  await page.screenshot(shot('libro-camino'));
  await page.evaluate(() => { const { service } = (window as any).__aothBook; for (let i = 0; i < 10 && service.prog().phase !== 'mission'; i++) service.act(service.prog().scene === 'faro_road' && !service.prog().chosen ? { type: 'choose', choice: 'who' } : { type: 'next' }); });
  await page.waitForTimeout(2500);
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot(shot('libro-mision'));
  await page.locator('.pages').getByTestId('book-play').click({ timeout: 150_000 });
  await expect(page.getByTestId('mission-intro')).toContainText('El Umbral de Obsidiana', { timeout: 60_000 });
  await page.waitForTimeout(1800);
  await page.screenshot(shot('portada'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 20_000 });
  await idle(page);
  expect((await view(page))!.mapId).toBe(A);
  await light(page);
  await use(page, 'kael', 15, 4, 'weight_a');
  await use(page, 'kael', 31, 23, 'weight_b');
  await intoLift(page);
  await page.getByTestId('go-on').click({ timeout: 150_000 });
  await on(page, B);
  await idle(page);
  await light(page);
  await registers(page, 5);
  await use(page, 'kael', 16, 14, 'brazier_hall');
  await outByDoor(page);
  await expect(page.getByTestId('ending')).toHaveText('Los cinco', { timeout: 60_000 });
  const prog = () => page.evaluate(() => { const p = (window as any).__aothBook.service.prog(); return { gold: p.purse.gold as number, flags: p.flags as string[], done: p.results as Record<string, string> }; });
  const paid = await prog();
  expect(paid.done['faro']).toBe('heroes');
  expect(paid.flags).toEqual(expect.arrayContaining([`${A}:open`, `${B}:whole`, 'faro_reader']));
  await page.waitForTimeout(1200);
  await page.screenshot(shot('recompensas'));
  // back in the book, the ending that came out is the one it tells
  await page.getByTestId('back-to-book').click({ timeout: 60_000 });
  await page.waitForTimeout(3000);
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) { const scene = await page.evaluate(() => (window as any).__aothBook.service.prog().scene as string | undefined); if (scene) seen.push(scene); if (scene === 'faro_whole') { await page.waitForTimeout(2500); await page.screenshot(shot('libro-final')); break; } await page.evaluate(() => (window as any).__aothBook.service.act({ type: 'next' })); await page.waitForTimeout(400); }
  expect(seen).toContain('faro_whole');
  expect((await prog()).gold).toBeGreaterThanOrEqual(paid.gold); // and nothing is paid back
});

test('el creador de mundos abre los dos mapas, los guarda igual y deja cambiar el calor', async ({ page }) => {
  const errors = watch(page);
  await fastSettings(page);
  await page.goto('/');
  await page.evaluate(() => { localStorage.removeItem('aoth.editor.v1'); localStorage.removeItem('aoth.editor.maps.v1'); });
  await page.getByTestId('open-editor').click();
  const draft = () => page.evaluate(() => new Promise<any>((done) => requestAnimationFrame(() => setTimeout(() => done(JSON.parse(localStorage.getItem('aoth.editor.v1')!))))));
  for (const id of [A, B]) {
    await page.getByTestId('ed-load').selectOption(id);
    await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
    const before = await draft(), text = await page.locator('.ed-json').inputValue();
    await page.getByTestId('ed-load').selectOption('__blank');
    await page.locator('input[type=file][accept*=json]').setInputFiles({ name: `${id}.json`, mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect.poll(draft).toEqual(before);
    await page.getByTestId('ed-mode-mission').click();
    await page.screenshot(shot('creador-' + id));
  }
  const gauge = page.getByTestId('ed-sec-gauges');
  await gauge.locator('summary').first().click();
  await page.getByTestId('ed-item-gauges-heat').locator('summary').first().click();
  await gauge.getByLabel('Sube cada ronda').first().fill('3');
  await gauge.getByLabel('Sube cada ronda').first().blur();
  expect((await draft()).mission.encounter.gauges[0].perRound).toBe(3);
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  expect(errors).toEqual([]);
});

test('una partida entera se juega hasta el final sin atascarse', async ({ page }) => {
  await fastSettings(page);
  await open(page, A);
  await playUntilOver([page], () => page, page, 1200);
  const s = (await view(page))!;
  expect(['victory', 'defeat']).toContain(s.phase);
  expect([...new Set(s.outcomes!.map((o) => o.split(':')[0]))]).toEqual([A, B]);
});

test('entre dos: un registro, un dueño, y quien se cae al cambiar de mapa vuelve al mismo archivo', async ({ browser }) => {
  const players: Page[] = [], errors: string[] = [];
  for (const nick of ['Ana', 'Bruno']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await skipIntro(ctx);
    const p = await ctx.newPage(); await fastSettings(p); p.on('pageerror', (e) => errors.push(e.message)); players.push(p);
    await p.goto('/'); await p.getByTestId(nick === 'Ana' ? 'create-room' : 'join-room').click(); await p.getByTestId('nickname').fill(nick);
    if (nick === 'Bruno') await p.getByTestId('room-code').fill((await players[0]!.getByTestId('lobby-code').textContent())!.trim());
    await p.getByTestId('submit-room').click(); await expect(p.getByTestId('lobby-code')).toHaveText(/^[A-Z0-9]{4,6}$/);
  }
  const [ana, bruno] = players as [Page, Page];
  await ana.getByTestId('claim-kael').click(); await bruno.getByTestId('claim-sylra').click(); await bruno.getByTestId('ready').click();
  await ana.getByTestId('start').click();
  await expect(ana.getByTestId('board')).toBeVisible({ timeout: 90_000 });
  await ana.evaluate((mapId) => (window as any).__aoth.game.session.lobbyAction({ action: 'restart', seed: 7, mapId }), A);
  for (const p of players) { await on(p, A); await idle(p); }
  // nobody lowers the weights: the lava comes up, and Bruno drops out as the second map opens
  await send(ana, { type: 'debug', op: 'clockNear' } as never);
  await send(ana, { type: 'debug', op: 'healParty' } as never);
  for (let i = 0; i < 6 && (await view(ana))!.mapId === A; i++) { await send(bruno, { type: 'endActivation', heroId: 'sylra' } as never); await ana.waitForTimeout(400); await send(ana, { type: 'endRound' } as never); await ana.waitForTimeout(400); await idle(ana); }
  await on(ana, B);
  const again = async () => {
    await bruno.reload();
    await expect(bruno.getByTestId('continue')).toBeEnabled({ timeout: 90_000 }); await bruno.getByTestId('continue').click();
    await on(bruno, B);
    for (const p of players) await idle(p);
    await expectSameRevision(players);
    const [a, b] = await Promise.all(players.map((p) => view(p)));
    expect([b!.mapId, b!.gauges, b!.outcomes, b!.units, b!.objects]).toEqual([a!.mapId, a!.gauges, a!.outcomes, a!.units, a!.objects]);
    return a!;
  };
  const s = await again();
  expect(s.outcomes![0]).toMatch(new RegExp(`^${A}:(setback|hollow)$`));
  expect(s.gauges!['heat']!.n).toBeGreaterThanOrEqual(28);
  // both reach for the same register at once: one of them has it, and the table agrees on who
  const r = Object.values(s.objects).find((o) => o.id === 'record_1')!;
  await send(ana, { type: 'debug', op: 'place', unitId: 'kael', cell: { x: r.x, y: r.y + 1 } } as never);
  await send(ana, { type: 'debug', op: 'place', unitId: 'sylra', cell: { x: r.x + 1, y: r.y } } as never);
  for (const p of players) await idle(p);
  await Promise.all([send(ana, { type: 'interact', heroId: 'kael', objectId: 'record_1' } as never), send(bruno, { type: 'interact', heroId: 'sylra', objectId: 'record_1' } as never)]);
  await expect.poll(async () => (await view(ana))!.objects['record_1']!.state, { timeout: 60_000 }).toBe('carried');
  for (const p of players) await idle(p);
  await expectSameRevision(players);
  for (const p of players) expect(Object.values((await view(p))!.units).filter((u) => u.carries === 'record_1')).toHaveLength(1);
  expect((await again()).objects['record_1']!.state).toBe('carried');
  expect(errors).toEqual([]);
  await Promise.all(players.map((p) => p.context().close()));
});
