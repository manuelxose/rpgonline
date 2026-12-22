import { expect } from '@playwright/test';
import { fastSettings, idle, test } from './helpers';

// Floors (GameMap.floors) through the real client: the floor selector on the top bar, the debug panel carrying a figure down to the
// lower floor of La cripta del agua (saradyn_isle) and back up, and the world creator's lower-floor mode.
test('Plantas: selector en la barra, bajar y subir una figura en depuración, subsuelo en el creador', async ({ page }) => {
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(undefined, 'saradyn_isle'));
  await page.waitForFunction(() => (window as any).__aoth.game.board?.map.def.id === 'saradyn_isle');
  await idle(page);
  const shown = () => page.evaluate(() => (window as any).__aoth.game.board.shownFloor);
  await expect(page.getByTestId('floor-view').locator('button')).toHaveText(['Auto', 'Nivel 0', 'Nivel −1']);
  const view = () => page.evaluate(() => { const b = (window as any).__aoth.game.board; return { x: Math.floor(b.target.x), y: Math.floor(b.target.z), under: b.map.hasRoof(Math.floor(b.target.x), Math.floor(b.target.z)), eye: Math.round(b.camera.position.y) }; });
  const start = await view();
  expect(start.under).toBe(false);
  await page.getByTestId('floor--1').click();
  expect(await shown()).toBe(-1);
  await expect.poll(async () => (await view()).under).toBe(true); // the camera goes over to the lower floor
  await expect.poll(async () => (await view()).eye).toBeLessThan(start.eye - 4); // and comes down to it
  await page.getByTestId('floor-auto').click();
  expect(await shown()).toBe(0);
  await expect.poll(view).toEqual(start); // and back to where it looked from

  const hero = () => page.evaluate(() => { const g = (window as any).__aoth.game, u = g.selected(); return { floor: g.board.map.floorOf(u.x, u.y, u.z), x: u.x, y: u.y }; });
  await page.getByTestId('debug-toggle').click();
  await page.getByTestId('dbg-floor-down').click();
  await expect.poll(hero).toMatchObject({ floor: -1 });
  expect(await shown()).toBe(-1);
  await expect(page.getByTestId('dbg-floor-down')).toBeDisabled(); // nothing under the lower floor
  const below = await hero();
  await expect.poll(view).toMatchObject({ x: below.x, y: below.y }); // the camera follows the figure down
  await page.getByTestId('dbg-floor-up').click();
  await expect.poll(hero).toEqual({ floor: 0, x: below.x, y: below.y }); // straight up onto the rock over it
  expect(await shown()).toBe(0);

  await page.goto('/');
  await page.getByTestId('open-editor').click();
  await page.getByTestId('ed-load').selectOption('saradyn_isle');
  await page.getByTestId('ed-mode-under').click();
  await expect(page.getByTestId('ed-floors')).toContainText('Nivel 0 (suelo) · Nivel −1 (subsuelo)');
  const dug = page.locator('.ed-cell.under');
  await expect(dug).toHaveCount(32);
  await page.getByTestId('ed-under-fill').click();
  await page.getByTestId('ed-cell-11-11').dispatchEvent('pointerdown');
  await expect(dug).toHaveCount(31);
  await page.getByTestId('ed-under-4').click();
  await page.getByTestId('ed-cell-11-11').dispatchEvent('pointerdown');
  await expect(dug).toHaveCount(32);
  expect(errors).toEqual([]);
});
