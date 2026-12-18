import { expect } from '@playwright/test';
import { HERO_IDS } from '../packages/game-core/src/index';
import { fastSettings, idle, playUntilOver, view, test } from './helpers';

// The whole campaign in local mode, with NO debug shortcuts: three dungeons played command by command through the
// client, upgrades chosen by clicking the camp panel, and the local save surviving a reload between dungeons.
test('campaña completa en modo local: tres mazmorras, campamentos y guardado', async ({ page }) => {
  test.setTimeout(40 * 60_000);
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-campaign').click();
  await expect(page.getByTestId('campaign-step')).toHaveText('Mazmorra 1 de 3');

  const maps = ['crypt_of_ashes', 'drowned_forges', 'hollow_sanctum'];
  for (let i = 0; i < maps.length; i++) {
    let attempts = 0;
    for (;;) {
      attempts++;
      const t0 = Date.now();
      const { state, commands } = await playUntilOver([page], () => page, page, 1500);
      console.log(`[campaña] ${state.mapId} intento ${attempts}: ${state.phase} rondas=${state.round} comandos=${commands} ${Math.round((Date.now() - t0) / 1000)}s`);
      expect(state.mapId).toBe(maps[i]);
      await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
      if (state.phase === 'victory') break;
      expect(attempts, 'demasiadas derrotas seguidas').toBeLessThan(4);
      await page.getByTestId('retry-dungeon').click(); // same dungeon, party as it entered
      await idle(page);
    }
    if (i === maps.length - 1) break;

    await page.getByTestId('next-dungeon').click();
    await expect(page.getByTestId('camp')).toBeVisible();
    await expect(page.getByTestId('campaign-step')).toHaveText(`Mazmorra ${i + 2} de 3`);
    // the save survives a reload in the middle of the campaign
    await page.reload();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('camp')).toBeVisible();
    // each hero takes the first upgrade offered, chosen with a real click
    const sheet=page.getByTestId('actionbar');
    await sheet.getByTestId('camp-inventory').click();
    await expect(sheet.getByTestId('inventory')).toBeVisible();
    await expect(sheet.getByTestId('camp')).toBeVisible();
    await sheet.getByTestId('camp-inventory').click();
    for (const h of HERO_IDS) await sheet.getByTestId(`camp-${h}`).locator('.camp-choice').first().click();
    await expect(page.getByTestId('camp')).toBeHidden();
    const s = (await view(page))!;
    expect(s.mapId).toBe(maps[i + 1]);
    expect(s.phase).toBe('heroes');
    for (const h of HERO_IDS) {
      expect(s.units[h]!.level).toBe(i + 2);
      expect(s.units[h]!.upgrades).toHaveLength(i + 1);
    }
  }

  await expect(page.getByTestId('results')).toContainText('¡Campaña completada!');
  await page.screenshot({ path: 'docs/evidencias/07-campana-completada.png' });
  expect(await page.evaluate(() => localStorage.getItem('aoth.localSave.v1'))).toBeNull();
  expect(errors).toEqual([]);
});
