import { expect } from '@playwright/test';
import { fastSettings, idle, view, test } from './helpers';

// An English-language browser gets the English UI; the board is playable by keyboard alone; colorblind mode swaps the palette.
test.use({ locale: 'en-US' });

test('inglés, control por teclado del tablero y modo daltónico', async ({ page }) => {
  await fastSettings(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toContainText('New game');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByTestId('new-game').click();
  await idle(page);
  await expect(page.getByTestId('round')).toHaveText('Round 1');
  await expect(page.getByTestId('log')).toContainText('You descend into the Crypt of Ashes');

  // keyboard only: focus the board, move the cursor next to Kael and press Enter to walk there
  const before = (await view(page))!.units['kael']!;
  await page.getByTestId('board').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('cursor-desc')).toContainText(`Square ${before.x + 1}, ${before.y - 1}`);
  await expect(page.getByTestId('cursor-desc')).toContainText('Move:');
  await page.keyboard.press('Enter');
  await idle(page);
  const after = (await view(page))!.units['kael']!;
  expect([after.x, after.y]).toEqual([before.x + 1, before.y - 1]);

  // options: colorblind palette on the board, then switch to Spanish live
  await page.getByTestId('game-menu').click();
  await page.getByRole('button', { name: 'Options' }).click();
  await page.getByTestId('colorblind').check();
  await expect.poll(() => page.evaluate(() => (window as any).__aoth.board.palette.reach)).toBe(0x56b4e9);
  await page.getByTestId('lang-es').click();
  await expect(page.getByTestId('round')).toHaveText('Ronda 1');
  await expect(page.getByTestId('log')).toContainText('Desciendes a la Cripta de las Cenizas');
  expect(errors).toEqual([]);
});
