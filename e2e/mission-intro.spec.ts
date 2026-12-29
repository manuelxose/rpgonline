import { expect, type Page } from '@playwright/test';
import { fastSettings, test, view } from './helpers';

/** A slow machine may take longer to build the board than the film lasts. */
const slowFilm = (page: Page) => page.addInitScript(() => addEventListener('play', (e) => { (e.target as HTMLVideoElement).playbackRate = 0.2; }, true));
const rellegar = async (page: Page) => {
  await page.goto('/');
  await page.getByTestId('pick-map').click();
  await page.locator('.chapter', { hasText: 'El acólito de Saradyn' }).first().click();
};

test('la cinemática de la isleta cubre la carga del tablero y se puede saltar', async ({ page }) => {
  await fastSettings(page);
  await rellegar(page);
  const intro = page.getByTestId('mission-intro');
  await expect(intro).toBeVisible();
  await expect(intro).toContainText('El acólito de Saradyn');
  await expect(intro).toContainText('Misión');
  await expect(intro).toContainText('Acaba con los barghests');
  await expect.poll(() => page.locator('[data-testid="mission-intro"] video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.5);
  await page.getByTestId('mission-intro-skip').click();
  await expect(intro).toHaveCount(0);
  await expect(page.getByTestId('board')).toBeVisible();
  expect((await view(page))!.mapId).toBe('saradyn_escort');
});

test('bajo la cinemática el tablero no se dibuja, y vuelve en cuanto se quita', async ({ page }) => {
  await fastSettings(page);
  await slowFilm(page);
  await rellegar(page);
  await expect(page.getByTestId('mission-intro')).toBeVisible();
  // unseen frames built the shaders one by one and froze the film; the entrance's rehearsals are drawn with no time passing
  await page.evaluate(() => { const b = (window as any).__aoth.board, draw = b.draw; b.frames = 0; b.draw = function (dt: number) { if (dt) this.frames++; draw.call(this, dt); }; });
  const frames = () => page.evaluate(() => (window as any).__aoth.board.frames as number);
  await expect.poll(() => page.locator('[data-testid="mission-intro"] video').evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 60_000 }).toBeGreaterThan(4);
  expect(await frames()).toBe(0);
  await page.getByTestId('mission-intro-skip').click();
  await expect.poll(frames).toBeGreaterThan(0);
});

for (const [mapId, title] of [['raven_tower_1', 'La Torre del Cuervo — El Cuerpo de Guardia'], ['broken_tower', 'El asedio de la Torre Celestial']] as const) test(`${title} abre con su cinemática y su cartela`, async ({ page }) => {
  await fastSettings(page);
  await slowFilm(page);
  await page.goto('/');
  await page.getByTestId('pick-map').click();
  await page.locator('.chapter button', { hasText: title }).or(page.locator(`button[title="${title}"]`)).first().click();
  const intro = page.getByTestId('mission-intro');
  await expect(intro).toBeVisible();
  await expect(intro).toContainText(title);
  await expect.poll(() => page.locator('[data-testid="mission-intro"] video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.5);
  await page.keyboard.press('Escape');
  await expect(intro).toHaveCount(0);
  expect((await view(page))!.mapId).toBe(mapId);
});

test('con movimiento reducido la misión empieza sin cinemática', async ({ page }) => {
  await fastSettings(page);
  await page.addInitScript(() => {
    const k = 'aoth.settings.v1';
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), reducedMotion: true }));
  });
  await rellegar(page);
  await expect(page.getByTestId('board')).toBeVisible();
  await expect(page.getByTestId('mission-intro')).toHaveCount(0);
});
