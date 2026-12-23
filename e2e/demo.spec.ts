import { expect } from '@playwright/test';
import { fastSettings, idle, send, test, view } from './helpers';
import type { Page } from '@playwright/test';

const report = (p: Page) => p.evaluate(() => (window as any).__aoth.game.report());
const orders = (p: Page, n: number) => p.waitForFunction((k) => (window as any).__aoth?.game?.report?.()?.orders >= k, n, { timeout: 90_000 });
const revision = async (p: Page) => (await p.evaluate(() => (window as any).__aoth.game.session.latest().revision)) as number;

test.describe('demostración de El Puente de Raíces', () => {
  test.beforeEach(async ({ page }) => {
    await fastSettings(page);
    await page.addInitScript(() => { const k = 'aoth.settings.v1'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), quality: 'low' })); });
  });

  test('arranca sola desde el menú, sin tocar la partida guardada del jugador', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('new-game').click();
    await idle(page);
    await page.getByTestId('back-to-menu').click();
    const saved = await page.evaluate(() => localStorage.getItem('aoth.localSave.v1'));
    expect(saved).toBeTruthy();
    await page.getByTestId('demo').click();
    await orders(page, 4);
    expect(await report(page)).toMatchObject({ map: 'root_gully', mode: 'auto' });
    expect(await page.evaluate(() => localStorage.getItem('aoth.localSave.v1'))).toBe(saved);
    // and a game of the player's own has no demonstration in it
    await page.getByTestId('demo-leave').click();
    await page.getByTestId('continue').click();
    await idle(page);
    await expect(page.getByTestId('demo-plate')).toHaveCount(0);
    expect((await report(page)).mode).toBe('player');
  });

  test('el primer toque da el mando sin hacer nada más, y a los 15 s sigue sola', async ({ page }) => {
    await page.goto('/?demo&seed=4242');
    await orders(page, 2);
    await page.waitForFunction(() => (window as any).__aoth.game.busy()); // in the middle of an action
    const before = await revision(page);
    const box = (await page.getByTestId('board').boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId('demo-plate')).toHaveAttribute('data-state', 'manual');
    await idle(page); // what was under way plays out
    expect(await revision(page)).toBe(before);
    // from here the controls are the usual ones
    await expect(page.getByTestId('actionbar')).toBeVisible();
    const s = (await view(page))!, hero = s.activeHeroId ?? Object.values(s.units).find((u) => u.side === 'hero' && !u.activated)!.id;
    await send(page, { type: 'endActivation', heroId: hero });
    await expect.poll(() => revision(page)).toBeGreaterThan(before);
    await idle(page);
    const mine = await revision(page);
    await page.mouse.move(box.x + 300, box.y + 300);
    await page.waitForTimeout(10_000);
    expect(await revision(page)).toBe(mine);
    await expect(page.getByTestId('demo-plate')).toHaveAttribute('data-state', 'auto', { timeout: 12_000 });
    await expect.poll(() => revision(page), { timeout: 30_000 }).toBeGreaterThan(mine);
  });

  test('una tecla en plena marcha tampoco actúa, y la reanudación se puede apagar', async ({ page }) => {
    await page.goto('/?demo&seed=7');
    await orders(page, 1);
    await page.keyboard.press('Space'); // would end the turn of the hero in play
    const after = await revision(page);
    await expect(page.getByTestId('demo-plate')).toHaveAttribute('data-state', 'manual');
    await page.getByTestId('demo-auto-resume').uncheck();
    await page.waitForTimeout(18_000);
    expect(await revision(page)).toBe(after);
    await expect(page.getByTestId('demo-plate')).toHaveAttribute('data-state', 'manual');
    await page.getByTestId('demo-resume').click();
    await expect.poll(() => revision(page), { timeout: 30_000 }).toBeGreaterThan(after);
  });

  test('al acabar enseña el resumen y empieza otra partida a los 15 s', async ({ page }) => {
    await page.goto('/?demo&seed=9');
    await orders(page, 1);
    const seed = (await report(page)).seed;
    await page.evaluate(() => (window as any).__aoth.game.debug('downParty'));
    await expect.poll(async () => (await report(page))?.map, { timeout: 60_000 }).toBe('sap_heart'); // losing the gully only leads to the heart at a disadvantage
    await orders(page, 1);
    await page.evaluate(() => (window as any).__aoth.game.debug('downParty'));
    await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
    expect((await report(page)).phase).toBe('defeat');
    await expect(page.getByTestId('demo-next')).toBeVisible();
    await expect(page.getByTestId('results')).toHaveCount(0, { timeout: 25_000 });
    await orders(page, 1);
    const next = await report(page);
    expect(next.seed).not.toBe(seed);
    expect(next).toMatchObject({ map: 'root_gully', round: 1, phase: 'heroes', mode: 'auto' });
  });
});
