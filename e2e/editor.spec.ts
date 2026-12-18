import { expect } from '@playwright/test';
import { fastSettings, idle, test } from './helpers';

// Dev-only world creator: live validation with the same rules as the map tests, and the draft played on the real board.
test('creador de mundos: validación en vivo y prueba del borrador en el tablero', async ({ page }) => {
  await fastSettings(page);
  await page.addInitScript(() => localStorage.removeItem('aoth.editor.v1'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('open-editor').click();
  const problems = page.getByTestId('ed-problems');
  await expect(problems).toHaveText('Mazmorra válida.'); // the crypt, as shipped

  // wall over both entrance doors: everything beyond becomes unreachable and the draft cannot be played
  await page.getByTestId('ed-tool-#').click();
  await page.getByTestId('ed-cell-3-11').click();
  await expect(problems).toHaveText('Mazmorra válida.'); // one door is enough: the hall is still reached via the ritual chamber
  await page.getByTestId('ed-cell-7-14').click();
  await expect(problems).toContainText('No se puede llegar al área «hall»');
  await expect(page.getByTestId('ed-play')).toBeDisabled();

  // put one door back and add a guard to the hall
  await page.getByTestId('ed-tool-D').click();
  await page.getByTestId('ed-cell-7-14').click();
  // a kind the crypt has none of: the crypt already fields as many hollow guards as a group allows (§15), a sixth would be left out
  await page.locator('.ed-tools select').first().selectOption('ash_hound');
  await page.getByTestId('ed-tool-enemy').click();
  await page.getByTestId('ed-cell-4-6').click();
  await expect(problems).toHaveText('Mazmorra válida.');

  await page.getByTestId('ed-play').click();
  await idle(page);
  const s = await page.evaluate(() => (window as any).__aoth.game.session.localState);
  expect(s.mapId).toBe('editor_draft');
  expect(Object.values(s.units).some((u: any) => u.defId === 'ash_hound' && u.x === 4 && u.y === 6)).toBe(true);
  // drafts are never written over the real local save
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aoth.localSave.v1') ?? 'null')?.mapId ?? null)).not.toBe('editor_draft');
  expect(errors).toEqual([]);
});
