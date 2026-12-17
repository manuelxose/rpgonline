import { test, expect } from '@playwright/test';
import { fastSettings, playUntilOver, view } from './helpers';

// A complete game from the first room to the Ashen Throne, with NO debug shortcuts:
// every command goes through the real client (local mode = same simulation as the server).
test('partida completa en modo local sin atajos de depuración', async ({ page }) => {
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('board')).toBeVisible();
  const t0 = Date.now();
  const { state, commands } = await playUntilOver([page], () => page, page, 1200);
  console.log(`[playthrough] resultado=${state.phase} rondas=${state.round} comandos=${commands} duración=${Math.round((Date.now() - t0) / 1000)}s`);
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: `docs/evidencias/06-partida-completa-${state.phase}.png` });
  const final = (await view(page))!;
  const revealed = new Set(final.revealedAreas);
  console.log(`[playthrough] áreas exploradas: ${[...revealed].join(', ')}`);
  expect(errors).toEqual([]);
  expect(['victory', 'defeat']).toContain(state.phase);
});
