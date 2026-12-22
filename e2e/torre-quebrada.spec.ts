import { expect } from '@playwright/test';
import type { Cell } from '../packages/game-core/src/index';
import { fastSettings, idle, test } from './helpers';

// The siege of the Broken Tower through the real client, with the mouse: floors that share the same cells.
test('Torre Quebrada: dos figuras en la misma casilla, una sobre la pasarela y otra debajo', async ({ page }) => {
  test.setTimeout(150_000);
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(undefined, 'broken_tower'));
  await page.waitForFunction(() => (window as any).__aoth.game.board?.map.def.id === 'broken_tower');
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
    // the camera rides to that floor's height: wait until it rests
    let was = NaN;
    await expect.poll(async () => { const y = await page.evaluate(() => (window as any).__aoth.game.board.target.y as number), still = Math.abs(y - was) < 0.01; was = y; return still; }, { intervals: [250] }).toBe(true);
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
