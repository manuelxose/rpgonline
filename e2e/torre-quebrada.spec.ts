import { expect, type Page } from '@playwright/test';
import { ASHES_BOOK, choicesOf, getMap, pathToExit, type BookAction, type BookProgress, type Cell, type GameCommand, type GameState } from '../packages/game-core/src/index';
import { expectSameRevision, fastSettings, idle, send, skipChapter, skipIntro, test, view } from './helpers';

// The siege of the Celestial Tower through the real client, with the mouse: floors that share the same cells.
test('Torre Celestial: dos figuras en la misma casilla, una en la galería y otra en la sala', async ({ page }) => {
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
  await place(above, { x: 19, y: 17, z: 1 });
  await place(below, { x: 19, y: 17 });
  const at = (id: string) => page.evaluate((i) => { const u = (window as any).__aoth.game.view().units[i]; return { x: u.x, y: u.y, z: u.z ?? 0 }; }, id);
  const selected = () => page.evaluate(() => (window as any).__aoth.game.selected()?.id);
  /** Screen point of a cell on its own floor, `up` units over it. */
  const point = (c: Cell, up = 0) => page.evaluate(({ c, up }) => {
    const b = (window as any).__aoth.game.board, v = b.cellWorld(c, up).project(b.camera), r = b.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }, { c, up });
  const look = async (floor: string) => {
    await page.getByTestId(floor).click();
    await page.evaluate((z) => (window as any).__aoth.game.board.focusOn({ x: 20, y: 17, z }, true, 16), floor === 'floor-1' ? 1 : 0);
    // the camera rides to that floor's height: give it frames, not time, and wait until it rests
    await page.evaluate(() => new Promise<void>((done) => { let n = 0; const step = () => (++n < 60 ? requestAnimationFrame(step) : done()); step(); }));
    let was = NaN;
    await expect.poll(async () => { const y = await page.evaluate(() => { const c = (window as any).__aoth.game.board.target; return c.x * 7 + c.y + c.z * 13; }), still = Math.abs(y - was) < 0.01; was = y; return still; }, { intervals: [250] }).toBe(true);
  };
  const click = async (c: Cell, up = 0) => { const p = await point(c, up); await page.mouse.move(p.x, p.y); await page.waitForTimeout(150); expect(await page.evaluate(() => (window as any).__aoth.game.board.hoverCell), 'cell under the pointer').toMatchObject(c); await page.mouse.click(p.x, p.y); await idle(page); };

  // each floor on view lets the pointer through to the figure standing on it
  await look('floor-0');
  await click({ x: 19, y: 17 }, 0.5);
  expect(await at(below)).toEqual({ x: 19, y: 17, z: 0 });
  expect(await selected()).toBe(below);
  await page.screenshot({ path: 'test-results/levels/e2e-debajo.png' });
  await look('floor-1');
  await click({ x: 19, y: 17, z: 1 }, 0.5);
  expect(await selected()).toBe(above);
  await page.screenshot({ path: 'test-results/levels/e2e-encima.png' });

  // the one on the gallery walks along it; the one below walks out from under it
  await click({ x: 21, y: 17, z: 1 });
  expect(await at(above)).toEqual({ x: 21, y: 17, z: 1 });
  await page.evaluate((id) => (window as any).__aoth.game.session.send({ type: 'endActivation', heroId: id }), above);
  await idle(page);
  await look('floor-0');
  await click({ x: 19, y: 17 }, 0.5);
  expect(await selected()).toBe(below);
  await click({ x: 19, y: 19 });
  expect(await at(below)).toEqual({ x: 19, y: 19, z: 0 });

  // the great bell on the crown: a hero beside it, one click, and the next wave stays away
  await page.evaluate((id) => (window as any).__aoth.game.session.send({ type: 'endActivation', heroId: id }), below);
  await idle(page);
  const ringer = heroes[2]!, crown = { x: 9, y: 12, z: 3 };
  await expect(page.getByTestId('siege-bell')).toHaveText('1');
  await place(ringer, { x: 9, y: 11, z: 3 });
  await look('floor-3');
  await page.evaluate((c) => (window as any).__aoth.game.board.focusOn(c, true, 12), crown);
  await page.waitForTimeout(1500);
  await click({ x: 9, y: 11, z: 3 }, 0.5);
  expect(await selected()).toBe(ringer);
  await click(crown, 0.05);
  await expect(page.getByTestId('siege-bell')).toHaveText('✓');
  expect(await page.evaluate(() => (window as any).__aoth.game.view().held)).toEqual(['invasores', 'apoyo']);
  await page.screenshot({ path: 'test-results/levels/e2e-campana.png' });
  expect(errors).toEqual([]);
});

// The rest of the milestone's acceptance list, played on the running game: shots, gate, tunnel, reinforcements, breach, fall, falls.
test('Torre Celestial: guarnición, palancas, puerta de la cascada, vuelo, refuerzos y derrumbe', async ({ page }) => {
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
  const map = getMap('broken_tower');
  const now = () => view(page) as Promise<GameState>;
  const act = async (c: GameCommand) => { await send(page, c); await page.waitForTimeout(150); await idle(page); };
  const place = (unitId: string, cell: Cell) => act({ type: 'debug', op: 'place', unitId, cell });
  const shot = (name: string, c: Cell, dist: number, floor = 'auto') => page.evaluate(async ({ c, dist, floor }) => {
    const b = (window as any).__aoth.game.board; b.setFloorView(floor); await new Promise((r) => setTimeout(r, 900)); await b.focusOn(c, false, dist); await new Promise((r) => setTimeout(r, 900));
  }, { c, dist, floor: floor === 'auto' ? floor : Number(floor) }).then(() => page.screenshot({ path: `test-results/levels/torre-${name}.png` }));
  const falls = (uniform: string) => page.evaluate((u) => { let t = -1; (window as any).__aoth.game.board.scene.traverse((o: any) => { if (o.name === 'river-threads' && o.material.uniforms[u]) t = Math.max(t, o.material.uniforms[u].value); }); return t; }, uniform);
  const ruins = () => page.evaluate(() => { const out: string[] = []; (window as any).__aoth.game.board.scene.traverse((o: any) => { if (/^wreck-/.test(o.name) && o.visible) out.push(o.name.slice(6)); }); return out.sort(); });
  const one = async (defId: string) => Object.values((await now()).units).find((u) => u.defId === defId && !u.dead)!.id;
  const water = await falls('uTime');
  expect(water).toBeGreaterThan(0);
  expect(await ruins()).toEqual([]); // nothing has fallen yet

  // both commanders and the nest wear their own bodies
  await expect.poll(() => page.evaluate(() => [...(window as any).__aoth.game.board.units.values()].filter((v: any) => ['alric', 'belthir', 'cave_spider'].includes(v.unit.defId)).every((v: any) => v.mini.character)), { timeout: 60_000 }).toBe(true);

  // the way under the falls: an open gate parts the water, and Alric would come that way
  const alric = await one('alric');
  const way = () => now().then((s) => pathToExit(s, map, s.units[alric]!)?.some((c) => c.y === 21 && (c.x === 15 || c.x === 16)) ?? false);
  expect(await falls('uPart')).toBe(1);
  expect(await way()).toBe(true);
  await shot('cascada-abierta', { x: 16, y: 23 }, 20, '0');
  // the lever that shuts it: the curtain closes over the doorway and the way is gone
  const lever = Object.entries((await now()).siege!.levers).find(([, g]) => g === 1)![0];
  await place('kael', { x: 10, y: 20 });
  await act({ type: 'interact', heroId: 'kael', objectId: lever });
  expect((await now()).objects['gate_15_22']!.state).toBe('closed');
  await expect.poll(() => falls('uPart'), { timeout: 15_000 }).toBe(0);
  expect(await way()).toBe(false);
  await shot('cascada-cerrada', { x: 16, y: 23 }, 20, '0');
  await act({ type: 'endActivation', heroId: 'kael' });

  // the crown of the tower is Belthir's to land on
  const belthir = await one('belthir');
  await place(belthir, { x: 10, y: 10, z: 3 });
  await shot('corona', { x: 10, y: 11 }, 17, '3');

  // rounds: the invaders come in by the entrance; on the third bell the gallery comes down with whoever stood on it, on the fifth the walled-up stair opens
  const count = Object.keys((await now()).units).length;
  for (let i = 0; i < 8 && (await now()).phase === 'heroes' && !(await now()).fired?.includes('boquete'); i++) {
    await act({ type: 'debug', op: 'healParty' });
    if (!(await now()).gone?.includes('20,17,1')) await place('kael', { x: 20, y: 17, z: 1 });
    await act({ type: 'endRound' });
  }
  const end = await now();
  expect(Object.keys(end.units).length).toBeGreaterThan(count);
  expect(end.fired).toContain('boquete');
  expect(end.gone).toEqual(expect.arrayContaining(['20,17,1', '23,17,1']));
  expect(await ruins()).toEqual(expect.arrayContaining(['boquete', 'impacto'])); // and what came down lies there to be seen
  expect([end.units['kael']!.x, end.units['kael']!.y, end.units['kael']!.z ?? 0]).toEqual([20, 17, 0]);
  await shot('boquete', { x: 22, y: 17 }, 14, '0');

  // and the falls have not stopped for a moment
  const later = await falls('uTime');
  expect(later).toBeGreaterThan(water + 5);
  expect(errors).toEqual([]);
});

// The campaign keeps what happened there: the book opens the siege, the last bell rings on the real board and the book turns the page.
test('Torre Celestial: la campaña abre el asedio y guarda el resultado', async ({ page }) => {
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
  for (const [hero, cls] of Object.entries({ kael: 'bastion', sylra: 'watcher', eldric: 'sealwright', maelis: 'lightwarden' })) await step({ type: 'class', hero, cls } as BookAction);
  await skipChapter(page);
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

test('Torre Celestial en línea: el anfitrión elige el asedio y los dos navegadores ven las mismas alturas y la misma reja', async ({ browser }) => {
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
  await expect(guest.locator('select[data-testid="lobby-mission"]')).toHaveCount(0); // only the host chooses
  await host.getByTestId('lobby-mission').selectOption('broken_tower');
  await expect(guest.getByTestId('lobby-mission')).toHaveText('El asedio de la Torre Celestial');
  await host.getByTestId('claim-kael').click();
  await guest.getByTestId('claim-sylra').click();
  await guest.getByTestId('ready').click();
  await host.getByTestId('start').click();
  const pages = [host, guest];
  for (const p of pages) await p.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'broken_tower', undefined, { timeout: 120_000 });
  for (const p of pages) await p.waitForFunction(() => !(window as any).__aoth.game.arriving(), undefined, { timeout: 120_000 }); // nobody plays until the party has landed
  await send(host, { type: 'debug', op: 'place', unitId: 'kael', cell: { x: 10, y: 20 } });
  for (const p of pages) await expect.poll(async () => (await view(p))!.units['kael']!.x, { timeout: 60_000 }).toBe(10);
  await idle(host);
  await send(host, { type: 'interact', heroId: 'kael', objectId: 'palanca_a' });
  // which gate a lever moves is drawn anew each game: one of them shuts, and it is the same one for both
  const shut = async (p: Page) => (await p.getByTestId('siege-gate').allTextContents()).map((s) => s.trim()).join('');
  for (const p of pages) await expect.poll(() => shut(p), { timeout: 60_000 }).toMatch(/^↑*↓↑*$/);
  await expectSameRevision(pages);
  expect(await shut(guest)).toBe(await shut(host));
  for (const p of pages) await p.context().close();
});
