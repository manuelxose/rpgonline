import { expect, type Page } from '@playwright/test';
import { ASHES_BOOK, UNIT_DEFS, choicesOf, computeReach, findPathAStar, getMap, reachKey, type BookAction, type BookProgress, type Cell, type GameCommand, type GameState, type Unit } from '../packages/game-core/src/index';
import { expectSameRevision, fastSettings, idle, send, skipIntro, test, view } from './helpers';

// The siege of the Broken Tower through the real client, with the mouse: floors that share the same cells.
test('Torre Quebrada: dos figuras en la misma casilla, una sobre la pasarela y otra debajo', async ({ page }) => {
  test.setTimeout(300_000);
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(undefined, 'broken_tower'));
  await page.waitForFunction(() => (window as any).__aoth.game.board?.map.def.id === 'broken_tower');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 60_000 }); // left to end by itself
  await idle(page);
  await expect(page.getByTestId('siege-breach')).toHaveText('0/8');
  await expect(page.getByTestId('siege-gate')).toHaveCount(3);
  await expect(page.getByTestId('floor-view').locator('button')).toHaveText(['Auto', 'La corona', 'Segunda planta', 'Nivel 1', 'Nivel 0', 'Nivel −1']);

  const heroes = await page.evaluate(() => Object.values((window as any).__aoth.game.view().units as Record<string, any>).filter((u) => u.side === 'hero').map((u) => u.id));
  const [above, below] = heroes as [string, string];
  const place = async (unitId: string, cell: Cell) => { await page.evaluate((c) => (window as any).__aoth.game.session.send(c), { type: 'debug', op: 'place', unitId, cell }); await idle(page); };
  await place(above, { x: 23, y: 8, z: 1 });
  await place(below, { x: 23, y: 8 });
  const at = (id: string) => page.evaluate((i) => { const u = (window as any).__aoth.game.view().units[i]; return { x: u.x, y: u.y, z: u.z ?? 0 }; }, id);
  const selected = () => page.evaluate(() => (window as any).__aoth.game.selected()?.id);
  /** Screen point of a cell on its own floor, `up` units over it. */
  const point = (c: Cell, up = 0) => page.evaluate(({ c, up }) => {
    const b = (window as any).__aoth.game.board, v = b.cellWorld(c, up).project(b.camera), r = b.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }, { c, up });
  const look = async (floor: string) => {
    await page.getByTestId(floor).click();
    await page.evaluate(() => (window as any).__aoth.game.board.focusOn({ x: 23, y: 8 }, true, 16));
    // the camera rides to that floor's height: give it frames, not time, and wait until it rests
    await page.evaluate(() => new Promise<void>((done) => { let n = 0; const step = () => (++n < 60 ? requestAnimationFrame(step) : done()); step(); }));
    let was = NaN;
    await expect.poll(async () => { const y = await page.evaluate(() => { const c = (window as any).__aoth.game.board.target; return c.x * 7 + c.y + c.z * 13; }), still = Math.abs(y - was) < 0.01; was = y; return still; }, { intervals: [250] }).toBe(true);
  };
  const click = async (c: Cell, up = 0) => { const p = await point(c, up); await page.mouse.move(p.x, p.y); await page.waitForTimeout(150); expect(await page.evaluate(() => (window as any).__aoth.game.board.hoverCell), 'cell under the pointer').toMatchObject(c); await page.mouse.click(p.x, p.y); await idle(page); };

  // each floor on view lets the pointer through to the figure standing on it
  await look('floor-0');
  await click({ x: 23, y: 8 }, 0.5);
  expect(await at(below)).toEqual({ x: 23, y: 8, z: 0 });
  expect(await selected()).toBe(below);
  await page.screenshot({ path: 'test-results/levels/e2e-debajo.png' });
  await look('floor-1');
  await click({ x: 23, y: 8, z: 1 }, 0.5);
  expect(await selected()).toBe(above);
  await page.screenshot({ path: 'test-results/levels/e2e-encima.png' });

  // the one on the bridge walks along it; the one below walks out from under it
  await click({ x: 25, y: 8, z: 1 });
  expect(await at(above)).toEqual({ x: 25, y: 8, z: 1 });
  await page.evaluate((id) => (window as any).__aoth.game.session.send({ type: 'endActivation', heroId: id }), above);
  await idle(page);
  await look('floor-0');
  await click({ x: 23, y: 8 }, 0.5);
  expect(await selected()).toBe(below);
  await click({ x: 22, y: 9 }); // (23, 10) is taken by a broken cart
  expect(await at(below)).toEqual({ x: 22, y: 9, z: 0 });
  expect(errors).toEqual([]);
});

// The rest of the milestone's acceptance list, played on the running game: shots, gate, tunnel, reinforcements, breach, fall, falls.
test('Torre Quebrada: disparo entre plantas, muralla, rastrillo, gruta, refuerzos, brecha y caída', async ({ page }) => {
  test.setTimeout(600_000);
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(5, 'broken_tower'));
  await page.waitForFunction(() => (window as any).__aoth.game.board?.map.def.id === 'broken_tower');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 60_000 }); // left to end by itself
  await idle(page);
  const now = () => view(page) as Promise<GameState>;
  const act = async (c: GameCommand) => { await send(page, c); await page.waitForTimeout(150); await idle(page); };
  const place = (unitId: string, cell: Cell) => act({ type: 'debug', op: 'place', unitId, cell });
  const shot = (name: string, c: Cell, dist: number, floor = 'auto') => page.evaluate(async ({ c, dist, floor }) => {
    const b = (window as any).__aoth.game.board; b.setFloorView(floor); await new Promise((r) => setTimeout(r, 900)); await b.focusOn(c, false, dist); await new Promise((r) => setTimeout(r, 900));
  }, { c, dist, floor: floor === 'auto' ? floor : Number(floor) }).then(() => page.screenshot({ path: `test-results/levels/torre-${name}.png` }));
  const waterClock = () => page.evaluate(() => { let t = -1; (window as any).__aoth.game.board.scene.traverse((o: any) => { if (/^cascade-\d/.test(o.name)) t = Math.max(t, o.material.uniforms.uTime.value); }); return t; });
  const guard = Object.values((await now()).units).find((u) => u.defId === 'hollow_guard')!.id;
  const water = await waterClock();
  expect(water).toBeGreaterThan(0);

  // a wall stops the arrow: the shot is refused and costs nothing
  await place('sylra', { x: 16, y: 22 });
  await place(guard, { x: 20, y: 22 });
  const aim: GameCommand = { type: 'ability', heroId: 'sylra', abilityId: 'precise_shot', target: { unitId: guard } };
  let rev = (await now()).revision;
  await act(aim);
  expect((await now()).revision).toBe(rev);
  // from the gatehouse's upper storey to the bridge, five levels below
  await place('sylra', { x: 17, y: 16, z: 2 });
  await place(guard, { x: 14, y: 16, z: 1 });
  rev = (await now()).revision;
  await act(aim);
  const after = await now();
  expect(after.revision).toBeGreaterThan(rev);
  expect(after.units['sylra']!.activated || after.activeHeroId === 'sylra').toBe(true);
  await shot('disparo', { x: 16, y: 16 }, 16);
  await act({ type: 'endActivation', heroId: 'sylra' });

  // a chain up on the wall shuts the gate below, and the way through it is gone
  const through = () => now().then((s) => findPathAStar(s, getMap('broken_tower'), { ...s.units[guard]!, x: 16, y: 16, z: undefined } as Unit, { x: 21, y: 16 })?.some((c) => c.x === 18 && (c.y === 16 || c.y === 17)) ?? false);
  expect(await through()).toBe(true);
  await place('kael', { x: 20, y: 15, z: 1 });
  await act({ type: 'interact', heroId: 'kael', objectId: 'cadena_b' });
  expect((await now()).objects['gate_18_16']!.state).toBe('closed');
  expect(await through()).toBe(false);
  await shot('rastrillo', { x: 17, y: 16 }, 15, '0');
  await act({ type: 'endActivation', heroId: 'kael' });

  // under the falls: from the gorge to the caves, one floor down
  await place('maelis', { x: 9, y: 6 });
  await act({ type: 'move', heroId: 'maelis', to: { x: 15, y: 2 } });
  expect((await now()).units['maelis']).toMatchObject({ x: 15, y: 2 });
  expect(await page.evaluate(() => { const g = (window as any).__aoth.game, u = g.view().units.maelis; return g.board.map.floorOf(u.x, u.y, u.z); })).toBe(-1);
  await shot('gruta', { x: 17, y: 3 }, 13, '-1');
  // the rock between the camera and the passage is cut down to its floor: a figure in it is seen
  expect(await page.evaluate(() => (window as any).__aoth.board.fortress.hides(17, 4, 0))).toBe(true);
  await act({ type: 'endActivation', heroId: 'maelis' });

  // the winged captain lands on the crown of the tower
  const winged = Object.values((await now()).units).find((u) => u.defId === 'ysmar')!.id;
  const reach = await now().then((s) => computeReach(s, getMap('broken_tower'), { ...s.units[winged]!, x: 30, y: 14 } as Unit, 20).has(reachKey(getMap('broken_tower'), { x: 34, y: 5, z: 3 })));
  expect(reach).toBe(true);
  await place(winged, { x: 34, y: 5, z: 3 });
  await shot('corona', { x: 34, y: 6 }, 17, '3');

  // rounds: the column gets reinforced; on the third toll the wall opens and whoever stood on it comes down
  const count = Object.keys((await now()).units).length;
  await place('kael', { x: 18, y: 21, z: 1 });
  await act({ type: 'endRound' });
  expect(Object.keys((await now()).units).length).toBeGreaterThan(count);
  for (let i = 0; i < 6 && (await now()).phase === 'heroes' && !(await now()).fired?.includes('brecha'); i++) {
    await act({ type: 'debug', op: 'healParty' });
    await place('kael', { x: 18, y: 21, z: 1 });
    await act({ type: 'endRound' });
  }
  const end = await now();
  expect(end.fired).toContain('brecha');
  expect(end.gone).toContain('18,21,1');
  expect([end.units['kael']!.x, end.units['kael']!.y, end.units['kael']!.z ?? 0]).toEqual([18, 21, 0]);
  expect(end.units['kael']!.hp).toBeLessThan(UNIT_DEFS['kael']!.maxHp);
  await shot('brecha', { x: 17, y: 21 }, 14);

  // and the falls have not stopped for a moment
  const later = await waterClock();
  expect(later).toBeGreaterThan(water + 5);
  await page.waitForTimeout(500);
  expect(await waterClock()).toBeGreaterThan(later);
  await shot('cascada', { x: 12, y: 7 }, 13);
  expect(errors).toEqual([]);
});

// The campaign keeps what happened there: the book opens the siege, the last bell rings on the real board and the book turns the page.
test('Torre Quebrada: la campaña abre el asedio y guarda el resultado', async ({ page }) => {
  test.setTimeout(600_000);
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  const book = (): Promise<BookProgress> => page.evaluate(() => (window as any).__aothBook.service.prog());
  const step = (a: BookAction) => page.evaluate((x) => (window as any).__aothBook.service.act(x) as boolean, a);
  const read = async (until: string) => {
    for (let i = 0; i < 200; i++) {
      const p = await book();
      if (p.phase === until) return;
      const open = p.scene && !p.chosen ? choicesOf(ASHES_BOOK, p, p.scene).filter((c) => c.open) : [];
      await step(open.length ? { type: 'choose', choice: open[0]!.id } : { type: 'next' });
    }
    throw new Error(`atascado en ${JSON.stringify(await book()).slice(0, 300)}`);
  };
  await page.evaluate((h) => (window as any).__aothBook.service.begin(h), ['kael', 'sylra', 'eldric', 'maelis']);
  for (const [hero, cls] of Object.entries({ kael: 'bulwark', sylra: 'arrow', eldric: 'pyromancer', maelis: 'warden' })) await step({ type: 'class', hero, cls } as BookAction);
  await read('map');
  for (const to of ['crypt', 'i1', 'i2', 'i3', 'intA']) {
    await step({ type: 'go', to });
    await read('mission');
    await page.evaluate(() => (window as any).__aothBook.simulate('heroes'));
    await read('map');
  }
  await step({ type: 'go', to: 'torre' });
  await read('mission');
  expect((await book()).target).toBe('torre');
  await page.getByTestId('book-open').click();
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await page.locator('.pages').getByTestId('book-play').click({ timeout: 120_000 }); // the board is built inside the click
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 60_000 }); // left to end by itself
  await idle(page);
  expect((await view(page))!.mapId).toBe('broken_tower');

  await send(page, { type: 'debug', op: 'clockNear' });
  await idle(page);
  await send(page, { type: 'endRound' });
  await page.waitForFunction(() => ['victory', 'defeat'].includes((window as any).__aoth?.game?.view()?.phase), null, { timeout: 90_000 });
  const won = (await view(page))!.phase === 'victory';
  expect(won).toBe(true); // holding until the last bell is winning
  await page.getByTestId('back-to-book').click({ timeout: 60_000 });
  await expect(page.locator('.desktop')).toBeVisible();
  const after = await book();
  expect(after.results['torre']).toBe('heroes');
  expect(after.run ?? null).toBeNull();
  await page.reload();
  await page.getByTestId('campaign-book').click();
  expect((await book()).results['torre']).toBe('heroes');
});

test('Torre Quebrada en línea: el anfitrión elige el asedio y los dos navegadores ven las mismas alturas y la misma reja', async ({ browser }) => {
  test.setTimeout(300_000);
  const join = async (button: string, nick: string, code?: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await skipIntro(ctx);
    const p = await ctx.newPage();
    await fastSettings(p);
    await p.goto('/');
    await p.getByTestId(button).click();
    await p.getByTestId('nickname').fill(nick);
    if (code) await p.getByTestId('room-code').fill(code);
    await p.getByTestId('submit-room').click();
    await expect(p.getByTestId('lobby-code')).toHaveText(/^[A-Z0-9]{4,6}$/);
    return p;
  };
  const host = await join('create-room', 'Ana');
  const guest = await join('join-room', 'Bruno', (await host.getByTestId('lobby-code').textContent())!.trim());
  await expect(guest.getByTestId('lobby-map')).toHaveCount(0); // only the host chooses
  await host.getByTestId('lobby-map').selectOption('broken_tower');
  await expect(guest.getByTestId('lobby-map-name')).toHaveText('El asedio a la Torre Quebrada');
  await host.getByTestId('claim-kael').click();
  await guest.getByTestId('claim-sylra').click();
  await guest.getByTestId('ready').click();
  await host.getByTestId('start').click();
  const pages = [host, guest];
  for (const p of pages) await p.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'broken_tower', undefined, { timeout: 120_000 });
  await send(host, { type: 'debug', op: 'place', unitId: 'kael', cell: { x: 20, y: 15, z: 1 } });
  for (const p of pages) await expect.poll(async () => (await view(p))!.units['kael']!.z, { timeout: 60_000 }).toBe(1);
  await idle(host);
  await send(host, { type: 'interact', heroId: 'kael', objectId: 'cadena_b' });
  // which gate a lever moves is drawn anew each game: one of them shuts, and it is the same one for both
  const shut = async (p: Page) => (await p.getByTestId('siege-gate').allTextContents()).map((s) => s.trim()).join('');
  for (const p of pages) await expect.poll(() => shut(p), { timeout: 60_000 }).toMatch(/^↑*↓↑*$/);
  await expectSameRevision(pages);
  expect(await shut(guest)).toBe(await shut(host));
  for (const p of pages) await p.context().close();
});
