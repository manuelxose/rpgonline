import { expect } from '@playwright/test';
import { createGame, getMap, isWalkable, woundedBeside } from '../packages/game-core/src/index';
import { fastSettings, idle, send, test, view } from './helpers';

// «El acólito de Saradyn» through the real client: the escort strip, handing the acolyte over, and choosing which wounded to lift.
test('la escolta del acólito: franja de la misión, traspaso y elección del herido', async ({ page }) => {
  await fastSettings(page);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('pick-map').click();
  await page.locator('.chapter', { hasText: 'El acólito de Saradyn' }).first().click();
  await page.getByTestId('mission-intro-skip').click();
  await expect(page.getByTestId('board')).toBeVisible();
  await idle(page);
  await expect(page.getByTestId('relief-raid')).toContainText('0/7');
  await expect(page.getByTestId('relief-wounded')).toContainText('0/4');
  await expect(page.getByTestId('relief-escort')).toContainText('Kael');

  // beside two wounded the turn does not close until the player says which
  const probe = createGame({ seed: 1, owners: {}, mapId: 'saradyn_escort' }), map = getMap('saradyn_escort'), kael = probe.units['kael']!;
  const cell = map.def.areas.flatMap((a) => Array.from({ length: map.width * map.height }, (_, i) => ({ x: i % map.width, y: Math.floor(i / map.width) })).filter((c) => map.areaAt(c.x, c.y) === a.id))
    .find((c) => { if (!isWalkable(probe, map, c.x, c.y)) return false; Object.assign(kael, c); return woundedBeside(probe, 'kael').length > 1; });
  expect(cell, 'a cell within reach of two wounded').toBeTruthy();
  const beside = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: cell!.x + x!, y: cell!.y + y! })).find((c) => isWalkable(probe, map, c.x, c.y))!;
  await send(page, { type: 'debug', op: 'place', unitId: 'sylra', cell: cell! });
  await send(page, { type: 'debug', op: 'place', unitId: 'kael', cell: beside });
  await idle(page);

  // the acolyte changes hands: an action of Kael's, and the strip names the new escort
  await send(page, { type: 'activate', heroId: 'kael' }); await idle(page);
  await send(page, { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' }); await idle(page);
  await expect(page.getByTestId('relief-escort')).toContainText('Sylra');
  await send(page, { type: 'endActivation', heroId: 'kael' }); await idle(page);
  expect((await view(page))!.rescuedIds ?? []).toEqual([]); // no longer his to lift

  await send(page, { type: 'activate', heroId: 'sylra' }); await idle(page);
  await page.getByTestId('end-activation').click(); await page.getByTestId('confirm-end').click();
  await expect(page.getByTestId('pick-wounded')).toBeVisible();
  const last = page.getByTestId('pick-wounded').locator('[data-testid^="lift-"]').last(), id = (await last.getAttribute('data-testid'))!.slice(5);
  await last.click(); await idle(page);
  expect((await view(page))!.rescuedIds).toEqual([id]);
  await expect(page.getByTestId('relief-wounded')).toContainText('1/4');
  await expect(page.getByTestId('relief-gold')).toContainText('25');
  expect(errors).toEqual([]);
});
