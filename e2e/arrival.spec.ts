import { expect, type Browser, type Page } from '@playwright/test';
import { ARRIVAL } from '../packages/game-core/src/index';
import { expectSameRevision, idle, send, skipIntro, test, view } from './helpers';

// The party's entrance: heroes come one by one, on the server's order and clock, and nobody plays until they are in formation.

/** What a page saw: when each hero first appeared and landed (page clock), how high, and every frame in which two were in the air. */
interface Seen { first: Record<string, number>; top: Record<string, number>; landed: Record<string, number>; together: number }

async function player(browser: Browser, patient = false) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await skipIntro(ctx);
  const page = await ctx.newPage();
  await page.routeWebSocket(new RegExp(`^ws://localhost:${process.env['ASHES_PORT'] || '4200'}/`), () => {});
  await page.addInitScript((patient) => {
    if (patient) { // a clock that never moves more than a twentieth of a second per frame: a loaded machine sees every moment
      const real = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
      let now = real(), last = now;
      performance.now = () => now;
      window.requestAnimationFrame = (f) => raf(() => f(now));
      const tick = () => { raf(tick); const t = real(); now += Math.min(50, t - last); last = t; };
      tick();
    }
    if (!localStorage.getItem('aoth.settings.v1')) localStorage.setItem('aoth.settings.v1', JSON.stringify({ quality: 'low', graphicsPreset: 'low', diceSpeed: 'normal', music: 0, effects: 0, ambience: 0 }));
    const seen: Seen = { first: {}, top: {}, landed: {}, together: 0 };
    (window as any).__seen = seen;
    let drawn: any = null;
    const look = () => { // after each picture, so only what was really on screen counts
      requestAnimationFrame(look);
      const w = window as any, g = w.__aoth?.game, b = w.__aoth?.board;
      if (!g?.session.arrival() || !b) return;
      g.session.opening.set(null); // no film over the board
      if (drawn === b) return;
      drawn = b;
      const draw = b.draw.bind(b);
      b.draw = (dt: number) => {
        draw(dt);
        if (!g.session.arrival()) return;
        let air = 0;
        for (const [id, v] of b.units as Map<string, any>) {
          if (v.unit.side !== 'hero' || !v.mini.root.visible) continue;
          const up = v.mini.root.position.y - b.cellWorld(v.unit, 0).y;
          seen.first[id] ??= performance.now(); seen.top[id] = Math.max(seen.top[id] ?? 0, up);
          if (up > .02) air++; else seen.landed[id] ??= performance.now();
        }
        if (air > 1) seen.together++;
      };
    };
    look();
  }, patient);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|arrival/i.test(m.text())) errors.push(m.text()); });
  return { page, errors };
}
const seen = (p: Page) => p.evaluate(() => (window as any).__seen as Seen);
const arriving = (p: Page) => p.waitForFunction(() => (window as any).__aoth?.game?.session.arrival()?.began != null, null, { timeout: 120_000, polling: 100 });

test('los cuatro héroes llegan de uno en uno, nadie juega mientras tanto y no queda nada en la escena', async ({ browser }) => {
  const { page, errors } = await player(browser, true);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await arriving(page);
  await expect(page.locator('.game-screen')).toHaveClass(/arriving/);
  const before = (await view(page))!;
  await send(page, { type: 'endActivation', heroId: Object.keys(before.owners)[0]! });
  expect((await view(page))!.revision).toBe(before.revision);
  await idle(page, 120_000);
  const s = await seen(page), order = Object.keys(before.owners);
  expect(Object.keys(s.first).sort((a, b) => s.first[a]! - s.first[b]!)).toEqual(order);
  expect(s.together).toBe(0);
  for (const h of order) expect(s.top[h]).toBeGreaterThan(1.5); // from well over their own heads
  for (let i = 1; i < order.length; i++) expect((s.landed[order[i]!]! - s.landed[order[i - 1]!]!) / 1000).toBeGreaterThan(ARRIVAL.gap - .11);
  for (const h of order) expect((s.landed[h]! - s.first[h]!) / 1000).toBeGreaterThan(.5);
  await expect(page.locator('.game-screen')).not.toHaveClass(/arriving/);
  // presentation only: same positions, everyone on their cell; the fog goes a moment later and takes its resources with it
  expect((await view(page))!.units).toEqual(before.units);
  await page.waitForFunction(() => !(window as any).__aoth.board.arrival, null, { timeout: 60_000 });
  const left = await page.evaluate(() => { const b = (window as any).__aoth.board; return { arrival: b.arrival, held: b.held.size, busyLights: b.fx.lightPool.filter((l: any) => l.busy).length, off: [...b.units.values()].filter((v: any) => v.unit.side === 'hero' && (!v.mini.root.visible || v.mini.root.position.distanceTo(b.cellWorld(v.unit, 0)) > .01)).length }; });
  expect(left).toEqual({ arrival: null, held: 0, busyLights: 0, off: 0 });
  expect(errors).toEqual([]);
  await page.context().close();
});

test('se puede saltar, y saltarla no cambia la partida', async ({ browser }) => {
  const { page, errors } = await player(browser, true);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await arriving(page);
  const before = (await view(page))!;
  await page.getByTestId('arrival-skip').click();
  expect(await page.evaluate(() => { const { game, board } = (window as any).__aoth; return [game.session.arrival(), board.held.size]; })).toEqual([null, 0]);
  await idle(page);
  expect((await view(page))!.units).toEqual(before.units);
  expect(errors).toEqual([]);
  await page.context().close();
});

test('saltarla mientras aún carga deja a los héroes a la vista', async ({ browser }) => {
  const { page, errors } = await player(browser);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => (window as any).__aoth?.game?.staged, null, { timeout: 120_000 });
  expect(await page.evaluate(() => (window as any).__aoth.game.session.arrival().began)).toBeNull(); // still loading
  await page.getByTestId('arrival-skip').click();
  const left = await page.evaluate(async () => {
    const { game } = (window as any).__aoth, board = game.board, dressed: string[] = [];
    await game.staged.ready;
    for (const [id, v] of board.units as Map<string, any>) v.mini.root.traverse((o: any) => { if (o.isMesh && !dressed.includes(id) && o.material.customProgramCacheKey().startsWith('arrival:')) dressed.push(id); });
    return { pending: !!board.arrival, held: board.held.size, dressed };
  });
  expect(left).toEqual({ pending: false, held: 0, dressed: [] }); // the entrance's materials draw nothing until it plays
  expect(errors).toEqual([]);
  await page.context().close();
});

test('dos jugadores ven la misma llegada a la vez, y quien recarga a mitad vuelve a entrar en ella', async ({ browser }) => {
  const a = await player(browser), b = await player(browser), host = a.page, guest = b.page;
  await Promise.all([host.goto('/'), guest.goto('/')]);
  await host.getByTestId('create-room').click();
  await host.getByTestId('nickname').fill('Ana');
  await host.getByTestId('submit-room').click();
  const code = (await host.getByTestId('lobby-code').textContent())!.trim();
  await guest.getByTestId('join-room').click();
  await guest.getByTestId('nickname').fill('Bruno');
  await guest.getByTestId('room-code').fill(code);
  await guest.getByTestId('submit-room').click();
  for (const h of ['kael', 'sylra']) await host.getByTestId(`claim-${h}`).click();
  for (const h of ['eldric', 'maelis']) await guest.getByTestId(`claim-${h}`).click();
  await guest.getByTestId('ready').click();
  await host.getByTestId('start').click();

  await Promise.all([arriving(host), arriving(guest)]);
  // the same instant on both, whatever each one's frame rate: every hero's moment hangs from it (a page too busy to read the message starts later)
  const began = (p: Page) => p.evaluate(() => { const a = (window as any).__aoth.game.session.arrival(); return { id: a.id, order: a.entries.map((e: any) => [e.hero, e.at]), at: performance.timeOrigin + a.began }; });
  const [x, y] = await Promise.all([began(host), began(guest)]);
  expect({ ...x, at: 0 }).toEqual({ ...y, at: 0 });
  expect(Math.abs(x.at - y.at)).toBeLessThan(500);
  test.info().annotations.push({ type: 'desfase entre clientes (ms)', description: String(Math.round(Math.abs(x.at - y.at))) });
  console.log('offset between clients', Math.round(Math.abs(x.at - y.at)), 'ms');
  await guest.reload();
  await guest.getByTestId('continue').click();
  await expect(guest.getByTestId('board')).toBeVisible();
  await Promise.all([idle(host), idle(guest)]);
  expect((await seen(host)).together).toBe(0);
  await expectSameRevision([host, guest]);
  expect(await guest.evaluate(() => (window as any).__aoth.board.held.size)).toBe(0);
  expect([...a.errors, ...b.errors]).toEqual([]);
  await Promise.all([host.context().close(), guest.context().close()]);
});
