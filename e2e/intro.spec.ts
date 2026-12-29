import { expect, test } from '@playwright/test';

test('la pantalla de carga de Gameria rompe su candado, se abre como un libro y solo sale una vez por visita', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  const intro = page.locator('aoth-intro');
  await expect(intro.locator('canvas').and(page.getByRole('img', { name: 'Gameria' }))).toBeVisible(); // the scene, not the plain cover it falls back to
  await expect(intro.getByRole('progressbar')).toBeVisible();
  await page.keyboard.press('Space'); // asked while it loads: it opens as soon as it can
  await expect(intro).toHaveClass(/open/);
  await expect(page.locator('aoth-menu-scene canvas')).toHaveCount(1); // the title waits under the cover
  await expect(intro).toHaveCount(0);
  await expect(page.getByTestId('sound-hint')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await expect(intro).toHaveCount(0);
  await page.getByTestId('new-game').click();
  await expect(page.locator('aoth-menu-scene')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('con teclado, movimiento reducido y recursos que fallan también se llega al menú', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/assets/models/**', (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('aoth-intro')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('aoth-intro')).toHaveCount(0);
  await expect(page.getByTestId('new-game')).toBeVisible();
});
