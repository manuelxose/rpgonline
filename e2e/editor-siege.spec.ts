import { expect, type Page } from '@playwright/test';
import { fastSettings, idle, test } from './helpers';

const KEY = 'aoth.editor.v1';
/** The editor writes its draft down on the next turn of the interface, not inside the click. */
const draft = (page: Page) => page.evaluate((k) => new Promise<any>((done) => requestAnimationFrame(() => setTimeout(() => done(JSON.parse(localStorage.getItem(k)!))))), KEY);
const open = async (page: Page) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('open-editor').click();
};

// A designer makes an upright siege from an empty map with the tools alone: no JSON, no source.
test('creador de mundos: un asedio con plantas, conexiones, puertas, refuerzos y sucesos sin tocar código', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript((k) => { if (!sessionStorage.getItem('clean')) { localStorage.removeItem(k); localStorage.removeItem('aoth.editor.maps.v1'); sessionStorage.setItem('clean', '1'); } }, KEY);
  await open(page);
  const id = (t: string) => page.getByTestId(t), cell = (x: number, y: number) => id(`ed-cell-${x}-${y}`);
  await id('ed-load').selectOption('__blank');

  // the way out, and a wall with the gap the gate will close
  await id('ed-tool-Z').click();
  await cell(22, 9).click();
  await id('ed-tool-#').click();
  await cell(12, 8).click();
  await cell(12, 10).click();

  // a storey over the ground and the ladder up to it
  await id('ed-mode-floors').click();
  await id('ed-add-storey').click();
  await id('ed-radius').fill('1');
  await cell(6, 6).click();
  await id('ed-radius').fill('0');
  await id('ed-rule-fallLevels').fill('4');
  await id('ed-rule-fallLevels').blur();
  await id('ed-mode-links').click();
  await id('ed-add-link').click();
  await cell(4, 6).click();
  await id('ed-floor').selectOption('2');
  await cell(5, 6).click();

  // a lever up there works the gate down here
  await id('ed-mode-things').click();
  await id('ed-object-lever').click();
  await cell(7, 6).click();
  await id('ed-floor').selectOption('0');
  await id('ed-object-gate').click();
  await cell(12, 9).click();
  await id('ed-decor-catapult').click();
  await cell(17, 4).click();

  await id('ed-mode-siege').click();
  await id('ed-siege-on').check();
  await id('ed-siege-clock').fill('5');
  await id('ed-siege-clock').blur();
  await id('ed-add-gate').click();
  await page.getByText('Los que salgan por Z').click();
  await id('ed-breach-limit').fill('4');
  await id('ed-breach-limit').blur();

  await id('ed-mode-events').click();
  await id('ed-add-spawner').click();
  await cell(20, 3).click();
  await id('ed-add-event').click();
  await id('ed-add-effect-0').selectOption('collapse');
  await id('ed-floor').selectOption('2');
  await cell(6, 5).click();

  await expect(id('ed-problems')).toHaveText('Mazmorra válida.');
  const d = await draft(page);
  expect(d.links).toEqual([{ kind: 'ladder', cells: [{ x: 4, y: 6 }, { x: 5, y: 6, z: 2 }], cost: 2 }]);
  expect(d.objects).toEqual([{ kind: 'lever', x: 7, y: 6, z: 2 }, { kind: 'gate', x: 12, y: 9, rotation: 0 }]);
  expect(d.mission.siege).toMatchObject({ gates: { levers: ['lever_7_6_2'], groups: [{ objects: ['gate_12_9'] }] }, breach: { limit: 4 } });
  expect(d.mission.events[0].effects).toEqual([{ type: 'collapse', cells: [{ x: 6, y: 5, z: 2 }] }]);

  await id('ed-play').click();
  await idle(page);
  const s = await page.evaluate(() => (window as any).__aoth.game.session.localState);
  expect(Object.keys(s.siege.levers)).toEqual(['lever_7_6_2']);
  expect(await page.evaluate(() => (window as any).__aoth.board.map.surfaces(6, 6))).toEqual([0, 2]);
});

test('creador de mundos: la Torre Celestial se abre, se duplica, se modifica y se vuelve a abrir igual', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript((k) => { if (!sessionStorage.getItem('clean')) { localStorage.removeItem(k); localStorage.removeItem('aoth.editor.maps.v1'); sessionStorage.setItem('clean', '1'); } }, KEY);
  await open(page);
  await page.getByTestId('ed-load').selectOption('broken_tower');
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  const original = await draft(page);
  await page.getByTestId('ed-duplicate').click();
  await page.getByTestId('ed-mode-siege').click();
  await page.getByTestId('ed-breach-limit').fill('12');
  await page.getByTestId('ed-breach-limit').blur();
  await page.getByTestId('ed-save').click();
  // a click on the 3D view adds the cell under it, on the surface that shows
  await page.getByTestId('ed-rescue').click();
  await page.getByTestId('ed-view3d').click();
  await page.locator('.ed-view3d canvas').first().waitFor({ timeout: 60_000 });
  const before = (await draft(page)).mission.siege.rescue.length;
  await expect(async () => {
    const box = (await page.locator('.ed-view3d canvas').first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect((await draft(page)).mission.siege.rescue.length).not.toBe(before);
  }).toPass({ timeout: 60_000 });
  await page.reload();
  await page.getByTestId('open-editor').click();
  await page.getByTestId('ed-load').selectOption('saved:broken_tower_copia');
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  const copy = await draft(page);
  original.id = 'broken_tower_copia';
  original.name += ' (copia)';
  original.mission.siege.breach.limit = 12;
  expect(copy).toEqual(original);
});
