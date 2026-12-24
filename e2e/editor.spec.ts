import { expect } from '@playwright/test';
import { fastSettings, idle, test } from './helpers';

test('el estilo subterráneo se reutiliza sin copiar las posiciones y se prueba en el tablero real', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('open-editor').click();
  await page.locator('summary').filter({ hasText: 'Entorno subterráneo' }).click();
  await page.getByTestId('ed-ug-preset').selectOption('mother_vein');
  await page.getByTestId('ed-parallax').fill('0.4');
  await page.getByTestId('ed-foreground').selectOption('forge');
  await page.getByLabel('Importar Fondo', { exact: true }).setInputFiles({
    name: 'caverna.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
  });
  await expect(page.getByAltText('Fondo', { exact: true })).toHaveAttribute('src', /^data:image\/png/);
  await page.getByTestId('ed-brush').click();
  await page.getByTestId('ed-cell-1-1').click();
  await expect(page.getByRole('heading', { name: 'Módulos del contorno · 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Copiar estilo' }).click();
  await page.getByTestId('ed-load').selectOption('drowned_forges');
  await page.getByRole('button', { name: 'Pegar estilo' }).click();
  const json = page.locator('.ed-json');
  await expect(json).toHaveValue(/"preset": "mother_vein"/);
  expect(JSON.parse(await json.inputValue()).underground.overrides).toBeUndefined();
  await page.getByTestId('ed-load').selectOption('crypt_of_ashes');
  await page.getByRole('button', { name: 'Pegar estilo' }).click();
  await page.getByTestId('ed-brush').click();
  await page.getByTestId('ed-cell-1-1').click();
  await expect(json).toHaveValue(/"overrides": \[/);
  const env = JSON.parse(await json.inputValue()).underground;
  expect(env).toMatchObject({ preset: 'mother_vein', theme: 'mine', foreground: 'forge', parallax: 0.4,
    overrides: [{ x: 1, y: 1, face: 'N', module: 'crypt' }] });
  await page.reload();
  await page.getByTestId('open-editor').click();
  expect(JSON.parse(await json.inputValue()).underground).toEqual(env);
  await page.getByTestId('ed-play').click();
  await idle(page);
  expect(await page.evaluate(() => (window as any).__aoth.board.map.def.underground)).toEqual(env);
});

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

  // Restore one door and add an enemy.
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

test('el editor asigna bolsas a los cofres y simula la campaña sin tocar ninguna partida', async ({ page }) => {
  await page.addInitScript(() => { localStorage.removeItem('aoth.editor.v1'); localStorage.removeItem('aoth.campaign-settings.v1'); });
  await page.goto('/');
  await page.getByTestId('open-editor').click();
  await page.getByTestId('ed-load').selectOption('crypt_of_ashes');
  await page.getByTestId('ed-pool-1,1').selectOption('chest_crypt');
  await page.getByTestId('ed-chest-1,1').locator('summary').click();
  const odds = await page.getByTestId('ed-odds-1,1').locator('td:last-child').allInnerTexts();
  expect(odds.reduce((n, x) => n + parseFloat(x), 0)).toBeCloseTo(100, 0);
  await expect(page.getByTestId('ed-problems')).toContainText('Mazmorra válida.');
  await page.getByTestId('ed-loot-try').click();
  await expect(page.getByTestId('ed-loot-result').locator('li').first()).toContainText('Anillo arcano');

  await page.getByTestId('ed-campaign').click();
  await expect(page.getByTestId('cp-issues')).toHaveText('Ajustes válidos');
  await page.getByTestId('cp-run').click();
  await expect(page.getByTestId('cp-result').locator('li').last()).toContainText('El Último Fuego');
  await page.screenshot({ path: 'docs/evidencias/11-editor-campana.jpg', quality: 80 });
  const saves = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('aoth.book') || k === 'aoth.localSave.v1'));
  expect(await saves()).toEqual([]);
  // settings out of bounds are named and cannot be played
  await page.getByTestId('cp-extra-1').fill('9'); await page.getByTestId('cp-extra-1').blur();
  await expect(page.getByTestId('cp-issues')).toHaveText('1 problemas');
  await expect(page.getByTestId('cp-run')).toBeDisabled();

  await page.getByTestId('ed-armoury').click();
  await page.getByTestId('arm-relics').click();
  await expect(page.locator('aoth-editor-armoury aoth-item-card')).toHaveCount(60);
  await page.screenshot({ path: 'docs/evidencias/12-reliquias-dos-caras.jpg', quality: 80 });
});

// The mustered group (§15): placed as one mark, it becomes creatures of that place when the game starts.
test('el grupo según el lugar reúne criaturas de ese bioma en el tablero', async ({ page }) => {
  await fastSettings(page);
  await page.addInitScript(() => localStorage.removeItem('aoth.editor.v1'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('open-editor').click();
  await page.getByTestId('ed-biome').selectOption('marsh');
  await page.getByTestId('ed-tool-muster').click();
  await page.getByTestId('ed-cell-4-6').click();
  await expect(page.getByTestId('ed-cell-4-6')).toContainText('⚔');
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  await page.getByTestId('ed-play').click();
  await idle(page);
  const s = await page.evaluate(() => (window as any).__aoth.game.session.localState);
  const crypt = new Set(['hollow_guard', 'crypt_brute', 'rat_tide', 'odrana']);
  const group = Object.values(s.units).filter((u: any) => u.side === 'enemy' && !crypt.has(u.defId)) as any[];
  expect(group.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
