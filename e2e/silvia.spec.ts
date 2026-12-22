import { expect } from '@playwright/test';
import { fastSettings, idle, test, view } from './helpers';

test('Silvia ocupa el sitio de otro héroe en partida individual', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.text().includes('procedural miniature') || /TypeError/.test(m.text())) errors.push(m.text()); });
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('company').click();
  await page.getByTestId('release-maelis').click();
  await page.getByTestId('claim-silvia').click();
  await page.locator('.company .icon-btn').first().click();
  await page.getByTestId('pick-map').click();
  await page.locator('[data-testid^="shelf-"] .chapter-caption').first().click();
  await idle(page);
  const s = (await view(page))!;
  expect(Object.values(s.units).filter((u) => u.side === 'hero').map((u) => u.id)).toEqual(['kael', 'sylra', 'eldric', 'silvia']);
  await page.locator('.hero-slot[data-hero="silvia"]').click();
  await expect(page.getByTestId('ab-tide_lash')).toBeVisible();
  await expect.poll(() => page.locator('.party img').evaluateAll((l) => l.filter((i) => (i as HTMLImageElement).naturalWidth > 300).length)).toBe(4);
  expect(errors).toEqual([]);
});

test('la sala deja elegir a Silvia y no admite un quinto héroe', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('create-room').click();
  await page.getByTestId('nickname').fill('Silvia');
  await page.getByTestId('submit-room').click();
  for (const h of ['silvia', 'kael', 'sylra', 'eldric']) await page.getByTestId('claim-' + h).click();
  await expect(page.getByTestId('claim-eldric')).toHaveCount(0);
  await expect(page.getByTestId('claim-maelis')).toBeDisabled();
  await page.getByTestId('start').click();
  await idle(page);
  expect(Object.keys((await view(page))!.owners)).toEqual(['kael', 'sylra', 'eldric', 'silvia']);
});
