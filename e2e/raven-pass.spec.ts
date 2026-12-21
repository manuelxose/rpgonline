import { expect } from '@playwright/test';
import { fastSettings, idle, playUntilOver, test, view } from './helpers';

// The first outdoor scenario through the real client: chosen from the atlas, a hero moved with a click on the heightfield,
// then a whole game with no debug shortcuts (bots choose, the client sends; local mode is the server's simulation).
test('El Paso del Cuervo: clic sobre el terreno y partida completa sin atajos', async ({ page }) => {
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('pick-map').click();
  await page.locator('.chapter', { hasText: 'El Paso del Cuervo' }).click();
  await expect(page.getByTestId('board')).toBeVisible();
  await idle(page);
  expect((await view(page))!.mapId).toBe('raven_pass');

  // a click on a terrain cell, found through the camera like a player's pointer, moves the hero there
  const target = { x: 4, y: 20 };
  const at = await page.evaluate((c) => {
    const b = (window as any).__aoth.board;
    b.setOverlay([]);
    const v = b.cellWorld(c).project(b.camera), r = b.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }, target);
  await page.mouse.move(at.x, at.y);
  expect(await page.evaluate(() => { const b = (window as any).__aoth.board; return b.hoverCell; })).toMatchObject(target);
  await page.mouse.click(at.x, at.y);
  await idle(page);
  const s1 = (await view(page))!;
  expect(Object.values(s1.units).some((u) => u.side === 'hero' && u.x === target.x && u.y === target.y)).toBe(true);
  await page.screenshot({ path: 'docs/evidencias/09-paso-del-cuervo-inicio.png' });

  // climbing into the tower plays its cinematic, with the tower's own title card, over the new board
  const towerCinematic = page.getByTestId('mission-intro').filter({ hasText: 'La Torre del Cuervo' })
    .waitFor({ state: 'attached', timeout: 600_000 }).then(() => true, () => false);
  const { state, commands } = await playUntilOver([page], () => page, page, 1500);
  if (state.mapId.startsWith('raven_tower_')) expect(await towerCinematic).toBe(true);
  if (state.phase === 'victory') expect(state.mapId).toBe('raven_tower_3');
  console.log(`[raven] resultado=${state.phase} rondas=${state.round} comandos=${commands} áreas=${state.revealedAreas.length}`);
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: `docs/evidencias/10-paso-del-cuervo-${state.phase}.png` });
  expect(errors).toEqual([]);
  expect(['victory', 'defeat']).toContain(state.phase);
});
