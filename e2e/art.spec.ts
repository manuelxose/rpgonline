import { expect } from '@playwright/test';
import {fastSettings, idle, view, test } from './helpers';

test('ilustraciones locales, plano de exploración, rotación y mochila', async ({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400 && r.url().includes('/art/')) errors.push(r.url())});
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await idle(page);
  const atlas=page.getByTestId('atlas');
  await expect(atlas.locator('circle')).toHaveCount(4);
  await expect(atlas.locator('path')).toHaveCount(0);
  await expect.poll(()=>page.locator('.party img').evaluateAll(imgs=>imgs.filter(i=>(i as HTMLImageElement).naturalWidth>300).length)).toBe(4);
  const rev=(await view(page))!.revision;
  await atlas.locator('rect').nth(3).click();
  await page.keyboard.press('q');
  await page.getByTestId('act-inventory').click();
  const sheet=page.getByTestId('actionbar');
  const pack=sheet.getByTestId('inventory');
  await expect(pack).toBeVisible();
  await expect(page.locator('.scrim,[role=dialog]')).toHaveCount(0);
  await expect(sheet.locator('.folio h2')).toContainText('Kael');
  await pack.getByText('Sylra',{exact:true}).click();
  await expect(sheet.locator('.folio h2')).toContainText('Sylra');
  await expect(sheet.locator('.hand')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pack).toBeHidden();
  expect((await view(page))!.revision).toBe(rev);
  expect(errors).toEqual([]);
});

test('el selector carga las Forjas como partida independiente', async ({page})=>{
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('pick-map').click();
  // shelved by book and act, every dungeon with its picture
  await expect(page.getByTestId('shelf-ashes')).toContainText('Acto I');
  await expect(page.getByTestId('shelf-sangre')).toContainText('Herederos de Sangre');
  await expect.poll(()=>page.locator('.chapter-pick img').evaluateAll(imgs=>imgs.filter(i=>(i as HTMLImageElement).naturalWidth>300).length)).toBeGreaterThanOrEqual(4);
  await page.getByTestId('chapter-ashes-i1').click();
  await idle(page);
  expect((await view(page))!.mapId).toBe('drowned_forges');
  await expect(page.getByTestId('atlas')).toContainText('Las Forjas Anegadas');
});
