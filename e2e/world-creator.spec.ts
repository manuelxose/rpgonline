import { expect } from '@playwright/test';
import { fastSettings, idle, test } from './helpers';

// World creator on an outdoor scenario: heights, ground, decks, undo and redo, the environment and the reach overlay.
test('creador de mundos: alturas, suelo, tableros, deshacer y entorno sobre El Paso del Cuervo', async ({ page }) => {
  await fastSettings(page);
  await page.addInitScript(() => localStorage.removeItem('aoth.editor.v1'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('open-editor').click();
  await page.getByTestId('ed-load').selectOption('raven_pass');
  const problems = page.getByTestId('ed-problems'), draft = () => page.evaluate(() => new Promise<any>((done) => requestAnimationFrame(() => setTimeout(() => done(JSON.parse(localStorage.getItem('aoth.editor.v1')!))))));
  await expect(problems).toHaveText('Mazmorra válida.');

  await page.getByTestId('ed-mode-height').click();
  await page.getByTestId('ed-sculpt-raise').click();
  await page.getByTestId('ed-cell-6-9').click();
  expect((await draft()).elevation[9][6]).toBe('4');
  await page.getByTestId('ed-undo').click();
  expect((await draft()).elevation[9][6]).toBe('3');
  await page.getByTestId('ed-redo').click();
  expect((await draft()).elevation[9][6]).toBe('4');

  await page.getByTestId('ed-mode-ground').click();
  await page.getByTestId('ed-ground-m').click();
  await page.getByTestId('ed-cell-5-20').click();
  expect((await draft()).ground[20][5]).toBe('m');

  // a deck nobody can climb onto is caught live, and marked in orange by the reach overlay
  await page.getByTestId('ed-mode-deck').click();
  await page.getByTestId('ed-deck-5').click();
  await page.getByTestId('ed-cell-30-20').click();
  await expect(problems).toContainText('quedan aisladas');
  await page.getByTestId('ed-show-reach').check();
  await expect(page.getByTestId('ed-cell-30-20')).toHaveAttribute('style', /255, 140, 0/);
  await page.keyboard.press('Control+z');
  await expect(problems).toHaveText('Mazmorra válida.');

  await page.getByTestId('ed-mode-env').click();
  await page.getByTestId('ed-preset').selectOption('forest_night');
  expect((await draft()).environment.sky.zenith).toBe('#0b1230');

  await page.getByTestId('ed-play').click();
  await idle(page);
  const s = await page.evaluate(() => (window as any).__aoth.game.session.localState);
  expect(s.mapId).toBe('editor_draft');
  expect(await page.evaluate(() => (window as any).__aoth.board.map.def.environment.sky.zenith)).toBe('#0b1230');
  expect(errors).toEqual([]);
});
