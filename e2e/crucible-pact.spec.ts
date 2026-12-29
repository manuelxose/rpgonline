import { expect, type Page } from '@playwright/test';
import { expectSameRevision, fastSettings, idle, playUntilOver, send, skipIntro, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// The crucible pact through the real client. Figures and gauges are set by hand, as a table laid out for the case;
// everything asserted (cores, pressure, stances, doors, endings, what passes from one map to the next) happens through the ordinary rules.
const shot = (name: string) => ({ path: `docs/evidencias/crisol/${name}.jpg`, quality: 86, type: 'jpeg' as const });
const A = 'crucible_observatory', B = 'crucible_chamber';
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
const ready = (page: Page, id: string, x: number, y: number) => set(page, (s, [id, x, y]) => {
  const u = s.units[id]!, c = u.carries && s.objects[u.carries];
  Object.assign(u, { x, y, ap: 2, move: 5, hp: 14, fatigue: 0, activated: false, cooldowns: {}, statuses: [] }); delete u.z;
  if (c) Object.assign(c, { x, y });
  s.activeHeroId = id;
}, [id, x, y]);
const use = async (page: Page, hero: string, x: number, y: number, objectId: string) => { await ready(page, hero, x, y); await send(page, { type: 'interact', heroId: hero, objectId } as never); };
/** Nobody in the house, so a turn of the enemies only closes the round. */
const alone = (page: Page) => set(page, (s) => { for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.defId !== 'vhar') delete s.units[u.id]; });
/** `n` cores already out, the rest lost, and the first one settled in Kael's hands. */
const lastCore = (page: Page, n: number) => set(page, (s, n) => {
  for (let i = 2; i <= 5; i++) s.objects['core_' + i]!.state = i <= n + 1 ? 'out' : 'lost';
  Object.assign(s.objects['core_1']!, { state: 'carried', stable: true, x: 31, y: 9 }); s.units['kael']!.carries = 'core_1';
}, n);
async function fell(page: Page) {
  await set(page, (s) => { const v = Object.values(s.units).find((u) => u.defId === 'vhar')!; v.hp = 1; v.awake = true; Object.assign(v, { x: 18, y: 5 }); });
  for (let i = 0; i < 15 && (await view(page))!.phase === 'heroes'; i++) {
    await ready(page, 'kael', 18, 6);
    const boss = Object.values((await view(page))!.units).find((u) => u.defId === 'vhar')!;
    await send(page, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: boss.id } } as never);
    await page.waitForFunction(() => !(window as any).__aoth.game.busy() || !!document.querySelector('[data-testid=ending]'), null, { timeout: 90_000 });
  }
}

test('un núcleo de principio a fin: se coge, se asienta, sube en el montacargas y sale por la terminal', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fastSettings(page);
  await open(page, A);
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await idle(page);
  await alone(page);
  await expect(page.getByTestId('gauge-alarm')).toBeVisible();
  const core = (await view(page))!.objects['core_1']!;
  await use(page, 'kael', core.x, core.y + 1, 'core_1');
  await idle(page);
  expect((await view(page))!.units['kael']!.carries).toBe('core_1');
  await expect(page.getByTestId('load-kael')).toHaveText('Carga inestable');
  await use(page, 'kael', 31, 9, 'terminal'); // still turning: the terminal will not have it
  await idle(page);
  expect((await view(page))!.objects['core_1']).toMatchObject({ state: 'carried' });
  await use(page, 'kael', 17, 4, 'still_high');
  await idle(page);
  expect((await view(page))!.objects['core_1']).toMatchObject({ state: 'carried', stable: true });
  await expect(page.getByTestId('load-kael')).toHaveText('Carga estable');
  await use(page, 'eldric', 28, 8, 'lift_panel');
  await idle(page);
  expect((await view(page))!.objects['lift']!.state).not.toBe('closed');
  await ready(page, 'kael', 24, 4);
  await send(page, { type: 'move', heroId: 'kael', to: { x: 28, y: 5 } } as never);
  await idle(page);
  const s = (await view(page))!;
  expect(s.units['kael']!.x).toBeGreaterThan(26);
  expect(s.objects['core_1']).toMatchObject({ x: s.units['kael']!.x, y: s.units['kael']!.y });
  // saved and opened again, the core is still in the same hands and the lift still runs
  await page.reload();
  await page.getByTestId('continue').click({ timeout: 150_000 });
  await on(page, A);
  await idle(page);
  const back = (await view(page))!;
  expect([back.objects, back.gauges, back.units['kael']!.carries]).toEqual([s.objects, s.gauges, 'core_1']);
  await use(page, 'kael', 31, 9, 'terminal');
  await idle(page);
  expect((await view(page))!.objects['core_1']!.state).toBe('out');
  expect((await view(page))!.units['kael']!.carries).toBeUndefined();
  await page.screenshot(shot('nucleo-entregado'));
  await use(page, 'kael', 31, 9, 'terminal'); // and it is delivered once
  await idle(page);
  expect((await view(page))!.objective.progress).toBe(1);
  expect(errors).toEqual([]);
});

for (const [how, before, title, pressure] of [['strong', 4, 'Con las manos llenas', 20], ['partial', 1, 'Lo que se pudo', 35], ['setback', 0, 'La casa se queda lo suyo', 50]] as const) {
  test(`el observatorio acaba «${title}» y el crisol empieza en ${pressure}`, async ({ page }) => {
    await fastSettings(page);
    await open(page, A);
    await send(page, { type: 'debug', op: 'revealAll' } as never);
    await alone(page);
    await lastCore(page, before);
    await ready(page, 'kael', 31, 9);
    await send(page, { type: 'interact', heroId: 'kael', objectId: 'terminal' } as never);
    await expect(page.getByTestId('ending')).toHaveText(title, { timeout: 60_000 });
    await expect(page.getByTestId('interlude').locator('h1')).toHaveText(how === 'setback' ? 'Encuentro perdido' : 'Encuentro ganado');
    await page.screenshot(shot('observatorio-' + how));
    await page.getByTestId('go-on').click({ timeout: 150_000 });
    await on(page, B);
    await idle(page);
    const s = (await view(page))!;
    expect(s.outcomes).toContain(`${A}:${how}`);
    expect(s.gauges!['pressure']!.n).toBe(pressure);
    // read again from the save, it does not start the second map twice
    await page.reload();
    await page.getByTestId('continue').click({ timeout: 150_000 });
    await on(page, B);
    await idle(page);
    const back = (await view(page))!;
    expect([back.outcomes, back.gauges, back.units]).toEqual([s.outcomes, s.gauges, s.units]);
  });
}

test('los tres mandos bajan la presión, el aviso se levanta y se retira, y Vhar vuelve a su guardia', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fastSettings(page);
  await open(page, B);
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await idle(page);
  await alone(page);
  const n = async () => (await view(page))!.gauges!['pressure']!.n, temper = async () => Object.values((await view(page))!.units).find((u) => u.defId === 'vhar')!.temper?.is ?? 'guard';
  await set(page, (s) => { s.gauges!['pressure']!.n = 66; Object.values(s.units).find((u) => u.defId === 'vhar')!.cooldowns = { crucible_draught: 9 } as never; });
  await send(page, { type: 'endRound' } as never);
  await expect.poll(async () => (await view(page))!.round, { timeout: 90_000 }).toBe(2);
  await idle(page);
  expect(await n()).toBeGreaterThanOrEqual(70);
  expect((await view(page))!.gauges!['pressure']!.warned).toBe(true);
  expect(await temper()).toBe('overheat');
  await expect(page.getByTestId('gauge-pressure')).toHaveAttribute('data-stage', '2');
  await page.screenshot(shot('presion-aviso'));
  await set(page, (s) => { s.gauges!['pressure']!.n = 80; });
  await use(page, 'maelis', 4, 8, 'thermal'); await idle(page);
  expect(await n()).toBe(65);
  await use(page, 'maelis', 4, 8, 'thermal'); await idle(page); // resting: two rounds before it turns again
  expect(await n()).toBe(65);
  await use(page, 'sylra', 30, 26, 'cooling'); await idle(page);
  expect(await n()).toBe(55);
  expect((await view(page))!.gauges!['pressure']!.warned).toBe(true); // the warning holds until it goes below 45
  await use(page, 'eldric', 34, 16, 'purge'); await idle(page);
  expect(await n()).toBe(35);
  expect((await view(page))!.gauges!['pressure']!.warned).toBeFalsy();
  expect(await temper()).not.toBe('overheat');
  expect((await view(page))!.objects['gate_33_21']!.state).toBe('open');
  await page.screenshot(shot('presion-calma'));
  await use(page, 'eldric', 34, 16, 'purge'); await idle(page); // once and no more
  expect(await n()).toBe(35);
  expect(errors).toEqual([]);
});

test('a cien, una ronda de gracia; después rompe a hervir y se pierde una sola vez', async ({ page }) => {
  await fastSettings(page);
  await open(page, B);
  await alone(page);
  await set(page, (s) => { s.gauges!['pressure']!.n = 99; for (const u of Object.values(s.units)) if (u.side === 'hero') u.hp = 14; const v = Object.values(s.units).find((u) => u.defId === 'vhar')!; v.cooldowns = { molten_ladle: 9, ceramic_rain: 9 } as never; });
  await send(page, { type: 'endRound' } as never);
  await expect.poll(async () => (await view(page))!.round, { timeout: 90_000 }).toBe(2);
  await idle(page);
  expect((await view(page))!.gauges!['pressure']!.n).toBe(100);
  expect((await view(page))!.phase).toBe('heroes');
  await page.screenshot(shot('presion-limite'));
  await send(page, { type: 'endRound' } as never);
  await expect(page.getByTestId('ending')).toHaveText('Rompió a hervir', { timeout: 90_000 });
  await page.screenshot(shot('camara-setback'));
  const s = (await view(page))!;
  expect(s.phase).toBe('defeat');
  expect(s.outcomes).toContain(`${B}:setback`);
  await send(page, { type: 'endRound' } as never);
  expect((await view(page))!.revision).toBe(s.revision);
});

for (const [how, pressure, title] of [['strong', 40, 'El crisol frío'], ['costly', 85, 'Lo que goteó']] as const) {
  test(`Vhar cae con la presión a ${pressure}: ${title}`, async ({ page }) => {
    await fastSettings(page);
    await open(page, B);
    await alone(page);
    await set(page, (s, n) => { Object.assign(s.gauges!['pressure']!, { n, warned: n >= 70 || undefined }); }, pressure);
    await fell(page);
    await expect(page.getByTestId('ending')).toHaveText(title, { timeout: 60_000 });
    await page.screenshot(shot('camara-' + how));
    expect((await view(page))!.phase).toBe('victory');
    expect((await view(page))!.outcomes).toEqual([`${B}:${how}`, `${B}:gauge:pressure:${pressure}`]);
  });
}

test('desde el libro: el camino, la portada, los dos mapas y lo que queda escrito', async ({ page }) => {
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
  await page.locator('.pages').getByTestId('go-crisol').click();
  await page.waitForTimeout(1500);
  await page.screenshot(shot('libro-mapa'));
  await page.locator('.pages').getByTestId('set-out').click();
  await page.waitForTimeout(2500);
  await page.screenshot(shot('libro-camino'));
  await page.evaluate(() => { const { service } = (window as any).__aothBook; for (let i = 0; i < 10 && service.prog().phase !== 'mission'; i++) service.act(service.prog().scene === 'crisol_road' && !service.prog().chosen ? { type: 'choose', choice: 'who' } : { type: 'next' }); });
  await page.waitForTimeout(2500);
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot(shot('libro-mision'));
  await page.locator('.pages').getByTestId('book-play').click({ timeout: 150_000 });
  await expect(page.getByTestId('mission-intro')).toContainText('El Observatorio del Hollín', { timeout: 60_000 });
  await page.waitForTimeout(1800);
  await page.screenshot(shot('portada'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 20_000 });
  await idle(page);
  expect((await view(page))!.mapId).toBe(A);
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await alone(page);
  await lastCore(page, 4);
  await use(page, 'kael', 31, 9, 'terminal');
  await page.getByTestId('go-on').click({ timeout: 150_000 });
  await on(page, B);
  await idle(page);
  await alone(page);
  await fell(page);
  await expect(page.getByTestId('ending')).toHaveText('El crisol frío', { timeout: 60_000 });
  const prog = () => page.evaluate(() => { const p = (window as any).__aothBook.service.prog(); return { gold: p.purse.gold as number, flags: p.flags as string[], done: p.results as Record<string, string> }; });
  const paid = await prog();
  expect(paid.done['crisol']).toBe('heroes');
  expect(paid.flags).toEqual(expect.arrayContaining([`${A}:strong`, `${B}:strong`, 'crisol_receipt']));
  await page.screenshot(shot('recompensas'));
});

test('el creador de mundos abre los dos mapas, los guarda igual y deja cambiar cargas, medidores y montacargas', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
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
  await page.getByTestId('ed-item-gauges-pressure').locator('summary').first().click();
  await gauge.getByLabel('Sube cada ronda').first().fill('5');
  await gauge.getByLabel('Sube cada ronda').first().blur();
  expect((await draft()).mission.encounter.gauges[0].perRound).toBe(5);
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  await page.getByTestId('ed-play').click({ timeout: 120_000 }); // and it plays with the change
  await idle(page);
  const s = (await view(page))!;
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await alone(page);
  expect(s.gauges!['pressure']!.n).toBe(35);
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

test('entre dos: un solo dueño por núcleo, y quien se cae al cambiar de mapa vuelve al mismo crisol', async ({ browser }) => {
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
  const s0 = (await view(ana))!, core = s0.objects['core_1']!;
  await send(ana, { type: 'debug', op: 'place', unitId: 'kael', cell: { x: core.x, y: core.y + 1 } } as never);
  await send(ana, { type: 'debug', op: 'place', unitId: 'sylra', cell: { x: core.x + 1, y: core.y } } as never);
  for (const p of players) await idle(p);
  // both reach for it at once: one of them has it, and the table agrees on who
  await Promise.all([send(ana, { type: 'interact', heroId: 'kael', objectId: 'core_1' } as never), send(bruno, { type: 'interact', heroId: 'sylra', objectId: 'core_1' } as never)]);
  await expect.poll(async () => (await view(ana))!.objects['core_1']!.state, { timeout: 60_000 }).toBe('carried');
  for (const p of players) await idle(p);
  await expectSameRevision(players);
  for (const p of players) expect(Object.values((await view(p))!.units).filter((u) => u.carries === 'core_1')).toHaveLength(1);
  const again = async (map: string) => {
    await bruno.reload();
    await expect(bruno.getByTestId('continue')).toBeEnabled({ timeout: 90_000 }); await bruno.getByTestId('continue').click();
    await on(bruno, map);
    for (const p of players) await idle(p);
    await expectSameRevision(players);
    const [a, b] = await Promise.all(players.map((p) => view(p)));
    expect([b!.mapId, b!.gauges, b!.outcomes, b!.units, b!.objects]).toEqual([a!.mapId, a!.gauges, a!.outcomes, a!.units, a!.objects]);
    return a!;
  };
  expect((await again(A)).objects['core_1']!.state).toBe('carried');
  // nobody goes for the cores: the window closes, the house keeps them, and Bruno drops out as the second map opens
  for (let i = 0; i < 16 && (await view(ana))!.mapId === A; i++) { await send(ana, { type: 'debug', op: 'healParty' } as never); await send(bruno, { type: 'endActivation', heroId: 'sylra' } as never); await ana.waitForTimeout(400); await send(ana, { type: 'endRound' } as never); await ana.waitForTimeout(400); await idle(ana); }
  await on(ana, B);
  const s = await again(B);
  expect(s.outcomes![0]).toMatch(new RegExp(`^${A}:(setback|hollow)$`));
  expect(s.gauges!['pressure']!.n).toBeGreaterThanOrEqual(50);
  expect(errors).toEqual([]);
  await Promise.all(players.map((p) => p.context().close()));
});
