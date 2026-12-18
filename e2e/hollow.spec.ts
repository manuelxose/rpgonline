import { expect } from '@playwright/test';
import { fastSettings, idle, send, view, test } from './helpers';

// Hito 04: the Hollow wins a mission by its objective (the clock), not only by felling every hero.
test('el Hueco gana la Cripta cuando su reloj se cumple', async ({ page }) => {
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await idle(page);
  await expect(page.getByTestId('hollow-clock')).toHaveText('0/16');
  await expect(page.getByTestId('hollow-hand')).toHaveText('4');

  await send(page, { type: 'debug', op: 'clockNear' });
  await send(page, { type: 'endRound' });
  await idle(page);

  const s = (await view(page))!;
  expect(s.phase).toBe('defeat');
  expect(s.clock).toEqual({ progress: 16, limit: 16 });
  // not by felling the party: heroes are still standing
  expect(Object.values(s.units).filter((u) => u.side === 'hero' && !u.downed).length).toBeGreaterThan(0);
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]);
});
