import { expect, type Page } from '@playwright/test';
import { expectSameRevision, fastSettings, idle, playUntilOver, send, skipIntro, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// The crimson liturgy through the real client. Figures are put in place with the debug panel's own command;
// everything asserted (seals, door, rite, blood, scenes, endings) happens through the ordinary rules.
const shot = (name: string) => ({ path: `docs/evidencias/liturgia/${name}.jpg`, quality: 88, type: 'jpeg' as const });

async function open(page: Page) {
  await page.goto('/');
  await page.getByTestId('new-game').click({ timeout: 150_000 });
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(7, 'crimson_liturgy'));
  await page.waitForFunction(() => (window as any).__aoth.game.board?.map.def.id === 'crimson_liturgy');
  await idle(page);
}
const place = async (page: Page, unitId: string, x: number, y: number) => { await send(page, { type: 'debug', op: 'place', unitId, cell: { x, y } } as never); await idle(page); };
/** Changes the local state by hand, as a table set up for the case. */
const set = (page: Page, change: (s: GameState) => void) => page.evaluate((f) => {
  const { session } = (window as any).__aoth.game, s = structuredClone(session.localState);
  (0, eval)('(' + f + ')')(s); session.localState = s; session.emitLocal([], undefined);
}, change.toString()).then(() => idle(page));
const fresh = (page: Page, id: string) => page.evaluate((id) => { const { session } = (window as any).__aoth.game, s = structuredClone(session.localState); Object.assign(s.units[id], { ap: 2, move: 5, hp: 14, fatigue: 0, activated: false, downed: false, statuses: [] }); s.activeHeroId = id; session.localState = s; }, id);
const seal = async (page: Page, hero: string, id: string, x: number, y: number) => {
  await place(page, hero, x, y);
  for (let i = 0; i < 30 && (await view(page))!.objects[id]!.state === 'closed'; i++) { await fresh(page, hero); await send(page, { type: 'interact', heroId: hero, objectId: id } as never); await idle(page); }
  expect((await view(page))!.objects[id]!.state).toBe('open');
};
const door = async (page: Page) => (await view(page))!.objects['gate_18_10']!.state;

test('los sellos, en cualquier orden: solo el tercero abre el santuario, y la partida guardada vuelve igual', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fastSettings(page);
  await open(page);
  await expect(page.getByTestId('goals').locator('li')).toHaveCount(1);
  await page.screenshot(shot('llegada'));
  await seal(page, 'maelis', 'seal_font', 5, 7);
  expect(await door(page)).toBe('closed');
  await seal(page, 'eldric', 'seal_grave', 5, 24);
  expect(await door(page)).toBe('closed');
  // closed means closed: no way in, on foot or by a leap, from anywhere outside
  await place(page, 'kael', 18, 11);
  await fresh(page, 'kael');
  await send(page, { type: 'move', heroId: 'kael', to: { x: 18, y: 9 } } as never);
  expect((await view(page))!.units['kael']).toMatchObject({ x: 18, y: 11 });
  const before = (await view(page))!;
  await page.reload();
  await page.getByTestId('continue').click({ timeout: 150_000 });
  await page.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'crimson_liturgy');
  await idle(page);
  const back = (await view(page))!;
  expect([back.objects, back.clock, back.revealedAreas]).toEqual([before.objects, before.clock, before.revealedAreas]);
  await seal(page, 'sylra', 'seal_deep', 32, 12);
  expect(await door(page)).toBe('open');
  await page.screenshot(shot('puerta-abierta'));
  await place(page, 'kael', 18, 11);
  await fresh(page, 'kael');
  await send(page, { type: 'move', heroId: 'kael', to: { x: 18, y: 9 } } as never);
  await idle(page);
  expect((await view(page))!.revealedAreas).toContain('santuario');
  expect(errors).toEqual([]);
});

test('al aterrizar los héroes la cámara obedece ya, y una escena del rito se salta con Escape', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').click({ timeout: 150_000 });
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(7, 'crimson_liturgy'));
  await page.waitForFunction(() => { const b = (window as any).__aoth.game.board; return b?.map.def.id === 'crimson_liturgy' && b.arriving; });
  await page.waitForFunction(() => !(window as any).__aoth.game.board.arriving, undefined, { timeout: 60_000 });
  const held = await page.evaluate(async () => { const b = (window as any).__aoth.game.board, fog = !!b.arrival; await b.focusOn({ x: 5, y: 5 }, true); await new Promise((r) => setTimeout(r, 300)); return { fog, x: b.target.x, z: b.target.z }; });
  expect(held).toEqual({ fog: true, x: 5.5, z: 5.5 }); // the fog is still there, and it no longer holds the view
  await idle(page);
  await set(page, (s) => { s.revealedAreas = ['vestibulo', 'atrio', 'funeraria', 'abismo', 'oratorio', 'santuario']; for (const o of Object.values(s.objects)) if (o.id.startsWith('seal_') || o.id === 'gate_18_10') o.state = 'open'; });
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await idle(page);
  await set(page, (s) => { s.clock!.progress = Math.ceil(s.clock!.limit * 0.75) - 1; for (const u of Object.values(s.units)) if (u.defId === 'chalice_priestess') { u.awake = true; u.cooldowns = { blood_thread: 3 } as never; } });
  await send(page, { type: 'endRound' } as never);
  await expect(page.getByTestId('scene-skip')).toBeVisible({ timeout: 90_000 });
  await page.screenshot(shot('rito-escena'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('scene-skip')).toHaveCount(0, { timeout: 1500 });
  await idle(page);
  const s = (await view(page))!;
  expect(s.clock!.progress).toBeGreaterThanOrEqual(Math.ceil(s.clock!.limit * 0.75));
  expect(Object.values(s.units).find((u) => u.defId === 'chalice_priestess')!.hp).toBeLessThan(40); // the rite is paid for in blood
});

for (const [how, share, title, phase] of [['silenced', 0.3, 'La copa vacía', 'victory'], ['spilled', 0.8, 'Lo que rebosó', 'victory']] as const) {
  test(`muere Ivenna con el rito al ${share * 100} %: ${title}`, async ({ page }) => {
    await fastSettings(page);
    await open(page);
    await send(page, { type: 'debug', op: 'revealAll' } as never);
    await idle(page);
    await page.evaluate((k) => { (window as any).__share = k; }, share);
    await set(page, (s) => { s.objects['gate_18_10']!.state = 'open'; s.clock!.progress = Math.ceil(s.clock!.limit * (window as any).__share); for (const u of Object.values(s.units)) { if (u.defId === 'chalice_priestess') u.hp = 1; if (u.defId === 'chalice_warden') u.dead = true; } });
    await place(page, 'kael', 18, 5);
    for (let i = 0; i < 12 && (await view(page))!.phase === 'heroes'; i++) {
      await fresh(page, 'kael');
      const boss = Object.values((await view(page))!.units).find((u) => u.defId === 'chalice_priestess')!;
      await send(page, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: boss.id } } as never);
      await idle(page);
    }
    expect((await view(page))!.phase).toBe(phase);
    expect((await view(page))!.outcomes).toEqual([`crimson_liturgy:${how}`]);
    await expect(page.getByTestId('ending')).toHaveText(title, { timeout: 60_000 });
    await page.screenshot(shot(how));
  });
}

test('cae la última gota: la derrota es firme y ocurre una sola vez', async ({ page }) => {
  await fastSettings(page);
  await open(page);
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await idle(page);
  await set(page, (s) => { s.clock!.progress = s.clock!.limit - 1; for (const u of Object.values(s.units)) if (u.defId === 'chalice_priestess') u.awake = true; });
  await send(page, { type: 'endRound' } as never);
  await expect.poll(async () => (await view(page))!.phase, { timeout: 90_000 }).toBe('defeat');
  await expect(page.getByTestId('ending')).toHaveText('La última gota', { timeout: 60_000 });
  await page.screenshot(shot('completed'));
  const s = (await view(page))!;
  expect(s.outcomes).toEqual(['crimson_liturgy:completed']);
  await send(page, { type: 'endRound' } as never); // nothing counts after it
  expect((await view(page))!.revision).toBe(s.revision);
});

test('desde el libro: la portada, la victoria y el cáliz cobrado una vez', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-sangre').click();
  await page.evaluate(() => {
    const { service, simulate } = (window as any).__aothBook;
    service.begin();
    const p = service.prog(), advance = (until: string[]) => { for (let i = 0; i < 20; i++) { const b = service.prog(); if (until.includes(b.phase)) return; const c = b.scene && service.book().scenes[b.scene].choices; service.act(c && !b.chosen ? { type: 'choose', choice: c[0].id } : { type: 'next' }); } throw new Error(service.prog().phase + ' ' + service.prog().scene); };
    for (const [hero, cls] of Object.entries({ kael: 'bastion', sylra: 'watcher', eldric: 'sealwright', maelis: 'lightwarden' })) if (p) service.act({ type: 'class', hero, cls });
    advance(['map']);
    for (const to of ['rellegar', 'acolito', 'restos', 'kethiri']) { service.act({ type: 'go', to }); advance(['mission']); simulate('heroes'); advance(['map']); }
  });
  await page.getByTestId('book-open').click();
  await expect(page.getByTestId('mark-now')).toBeVisible();
  await page.locator('.pages').getByTestId('go-liturgia').click();
  await page.waitForTimeout(1500);
  await page.screenshot(shot('libro-mapa'));
  await page.locator('.pages').getByTestId('set-out').click();
  await page.waitForTimeout(2500);
  await page.screenshot(shot('libro-camino'));
  await page.evaluate(() => { const { service } = (window as any).__aothBook; for (let i = 0; i < 10 && service.prog().phase !== 'mission'; i++) service.act(service.prog().scene === 'liturgia_road' && !service.prog().chosen ? { type: 'choose', choice: 'who' } : { type: 'next' }); });
  await page.waitForTimeout(2500);
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot(shot('libro-mision'));
  await page.locator('.pages').getByTestId('book-play').click({ timeout: 150_000 });
  await expect(page.getByTestId('mission-intro')).toContainText('La liturgia carmesí', { timeout: 60_000 });
  await page.waitForTimeout(1800);
  await page.screenshot(shot('portada'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 20_000 });
  await idle(page);
  expect((await view(page))!.mapId).toBe('crimson_liturgy');
  await send(page, { type: 'debug', op: 'revealAll' } as never);
  await idle(page);
  await set(page, (s) => { s.objects['gate_18_10']!.state = 'open'; for (const u of Object.values(s.units)) { if (u.defId === 'chalice_priestess') u.hp = 1; if (u.defId === 'chalice_warden') u.dead = true; } });
  await place(page, 'kael', 18, 5);
  for (let i = 0; i < 12 && (await view(page))!.phase === 'heroes'; i++) {
    await fresh(page, 'kael');
    const s = (await view(page))!, boss = Object.values(s.units).find((u) => u.defId === 'chalice_priestess')!;
    await send(page, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: boss.id } } as never);
    await idle(page);
  }
  await expect(page.getByTestId('ending')).toHaveText('La copa vacía', { timeout: 60_000 });
  await expect(page.getByTestId('prizes')).toContainText('Cáliz de Ivenna');
  await page.screenshot(shot('recompensas'));
  const cups = () => page.evaluate(() => { const p = (window as any).__aothBook?.service.prog() ?? JSON.parse(Object.entries(localStorage).find(([k]) => k.includes('sangre') && k.includes('book'))?.[1] ?? 'null'); return Object.values(p.party as Record<string, { inventory: string[] }>).flatMap((h) => h.inventory).filter((i) => i === 'ivenna_chalice').length; });
  expect(await cups()).toBe(1);
});

test('una partida entera se juega hasta el final sin atascarse', async ({ page }) => {
  await fastSettings(page);
  await open(page);
  await playUntilOver([page], () => page, page, 900);
  expect(['victory', 'defeat']).toContain((await view(page))!.phase);
});

test('entre dos: quien se cae en plena escena del turno enemigo vuelve a la misma ronda, con los mandos y el mismo rito', async ({ browser }) => {
  const players: Page[] = [], errors: string[] = [];
  for (const nick of ['Ana', 'Bruno']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await skipIntro(ctx);
    const p = await ctx.newPage(); if (nick === 'Ana') await fastSettings(p); p.on('pageerror', (e) => errors.push(e.message)); players.push(p); // Bruno sees the scenes at their own pace
    await p.goto('/'); await p.getByTestId(nick === 'Ana' ? 'create-room' : 'join-room').click(); await p.getByTestId('nickname').fill(nick);
    if (nick === 'Bruno') await p.getByTestId('room-code').fill((await players[0]!.getByTestId('lobby-code').textContent())!.trim());
    await p.getByTestId('submit-room').click(); await expect(p.getByTestId('lobby-code')).toHaveText(/^[A-Z0-9]{4,6}$/);
  }
  const [ana, bruno] = players as [Page, Page];
  await ana.getByTestId('claim-kael').click(); await bruno.getByTestId('claim-sylra').click(); await bruno.getByTestId('ready').click();
  await ana.getByTestId('start').click();
  await expect(ana.getByTestId('board')).toBeVisible({ timeout: 90_000 });
  await ana.evaluate(() => (window as any).__aoth.game.session.lobbyAction({ action: 'restart', seed: 7, mapId: 'crimson_liturgy' }));
  for (const p of players) { await p.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'crimson_liturgy', null, { timeout: 150_000 }); await idle(p); }
  const again = async () => {
    await bruno.reload();
    await expect(bruno.getByTestId('continue')).toBeEnabled({ timeout: 90_000 }); await bruno.getByTestId('continue').click();
    await bruno.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'crimson_liturgy', null, { timeout: 150_000 });
    for (const p of players) await idle(p);
    await expectSameRevision(players);
    const [a, b] = await Promise.all(players.map((p) => view(p)));
    expect([b!.clock, b!.marks, b!.units, b!.objects, b!.phase]).toEqual([a!.clock, a!.marks, a!.units, a!.objects, 'heroes']);
    return a!;
  };
  // Ana's hands break a seal, and Bruno's browser goes away while the camera is telling it
  const hands = [['kael', 5, 24], ['eldric', 4, 23], ['maelis', 6, 23]] as const;
  for (const [unitId, x, y] of hands) await send(ana, { type: 'debug', op: 'place', unitId, cell: { x, y } } as never);
  for (const p of players) await idle(p);
  const whole = async () => (await view(ana))!.objects['seal_grave']!.state === 'closed';
  let told = false; const scene = bruno.getByTestId('scene-skip').waitFor({ timeout: 300_000 }).then(() => { told = true; }); // Ana's telling lasts as long as his: waiting for hers would miss it
  for (let i = 0; i < 6 && !told; i++) { await send(ana, { type: 'interact', heroId: hands[i % 3]![0], objectId: 'seal_grave' } as never); await Promise.race([scene, idle(ana)]); }
  await scene;
  expect(await whole()).toBe(false);
  expect((await again()).objects['seal_grave']!.state).toBe('open');
  // and while the enemies move: their phase is one resolution on the server, and what Bruno watches is its telling
  await send(bruno, { type: 'endActivation', heroId: 'sylra' } as never);
  await expect.poll(async () => (await view(ana))!.units['sylra']!.activated, { timeout: 60_000 }).toBe(true);
  await idle(ana); await send(ana, { type: 'endRound' } as never);
  await expect(bruno.getByText('Los enemigos actúan')).toBeVisible({ timeout: 60_000 });
  const dawn = await again();
  expect(dawn.round).toBe(2);
  expect(dawn.clock!.progress).toBeGreaterThan(0);
  await send(bruno, { type: 'endActivation', heroId: 'sylra' } as never); // his hero still answers to him
  await expect.poll(async () => (await view(ana))!.units['sylra']!.activated, { timeout: 60_000 }).toBe(true);
  expect(errors).toEqual([]);
  await Promise.all(players.map((p) => p.context().close()));
});
