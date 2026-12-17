import { expect, test, type Page } from '@playwright/test';

/** Every play and pause of the title theme, in order (the player is not in the page). */
const theme = (page: Page) => page.evaluate(() => (window as unknown as { __theme: string[] }).__theme);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { __theme: string[] }).__theme = []);
    for (const name of ['play', 'pause'] as const) {
      const original = HTMLMediaElement.prototype[name] as () => unknown;
      (HTMLMediaElement.prototype as unknown as Record<string, unknown>)[name] = function (this: HTMLMediaElement) {
        if (this.src.endsWith('/title.ogg')) log.push(name);
        return original.call(this);
      };
    }
  });
});

test('la portada se mueve y su música suena hasta entrar en la partida', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('aoth-menu-scene canvas.ready')).toBeVisible();
  await page.waitForTimeout(1500); // the fade from the still painting
  const cape = { x: 600, y: 640, width: 260, height: 260 };
  const before = await page.screenshot({ clip: cape });
  await page.waitForTimeout(700);
  expect(before.equals(await page.screenshot({ clip: cape }))).toBe(false);

  expect(await theme(page)).toEqual([]); // silent until the player touches something
  await page.keyboard.press('Tab');
  await expect.poll(() => theme(page)).toEqual(['play']);
  await page.getByTestId('new-game').click();
  await expect(page.locator('aoth-menu-scene')).toHaveCount(0);
  await expect.poll(() => theme(page)).toEqual(['play', 'pause']);
  expect(errors).toEqual([]);
});

test('con movimiento reducido queda la ilustración fija', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await expect(page.locator('aoth-menu-scene')).toHaveCount(0);
});
