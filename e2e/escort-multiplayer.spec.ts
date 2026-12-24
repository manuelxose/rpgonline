import { expect, type Page } from '@playwright/test';
import { createGame, getMap, isWalkable, woundedBeside } from '../packages/game-core/src/index';
import { expectSameRevision, fastSettings, idle, send, skipIntro, test, view } from './helpers';

// The caravan with two people at two machines: what one does the other sees, and whoever drops out comes back to the same escort.
test('la caravana entre dos: traspaso visto por ambos, reconexión y rescate de quien vuelve', async ({ browser }) => {
  const players: Page[] = [], errors: string[] = [];
  for (const nick of ['Ana', 'Bruno']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await skipIntro(ctx);
    const p = await ctx.newPage(); await fastSettings(p); p.on('pageerror', (e) => errors.push(e.message)); players.push(p);
    await p.goto('/'); await p.getByTestId(nick === 'Ana' ? 'create-room' : 'join-room').click(); await p.getByTestId('nickname').fill(nick);
    if (nick === 'Bruno') await p.getByTestId('room-code').fill((await players[0]!.getByTestId('lobby-code').textContent())!.trim());
    await p.getByTestId('submit-room').click(); await expect(p.getByTestId('lobby-code')).toHaveText(/^[A-Z0-9]{4,6}$/);
  }
  const [ana, bruno] = players as [Page, Page];
  await ana.getByTestId('lobby-mission').selectOption('saradyn_escort');
  await expect(bruno.getByTestId('lobby-mission')).toContainText('El acólito de Saradyn');
  await ana.getByTestId('claim-kael').click(); await bruno.getByTestId('claim-sylra').click(); await bruno.getByTestId('ready').click();
  await ana.getByTestId('start').click();
  const enter = async (p: Page) => { const skip = p.getByTestId('mission-intro-skip'); await expect(skip.or(p.getByTestId('relief-raid')).first()).toBeVisible(); if (await skip.isVisible()) await skip.click(); await expect(p.getByTestId('board')).toBeVisible(); await idle(p); };
  await Promise.all(players.map(enter));
  await expectSameRevision(players);

  // both beside a wounded cleric: the walk is not what is being tried here
  const probe = createGame({ seed: 1, owners: {}, mapId: 'saradyn_escort' }), map = getMap('saradyn_escort'), kael = probe.units['kael']!;
  const all = Array.from({ length: map.width * map.height }, (_, i) => ({ x: i % map.width, y: Math.floor(i / map.width) })).filter((c) => isWalkable(probe, map, c.x, c.y));
  const cell = all.find((c) => { Object.assign(kael, c); return woundedBeside(probe, 'kael').length === 1; })!, by = all.find((c) => Math.max(Math.abs(c.x - cell.x), Math.abs(c.y - cell.y)) === 1)!;
  await send(ana, { type: 'debug', op: 'place', unitId: 'sylra', cell }); await send(ana, { type: 'debug', op: 'place', unitId: 'kael', cell: by }); await idle(ana);
  await send(ana, { type: 'activate', heroId: 'kael' }); await idle(ana);
  await send(ana, { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' });
  for (const p of players) await expect(p.getByTestId('relief-escort')).toContainText('Sylra');
  await send(ana, { type: 'endActivation', heroId: 'kael' }); await idle(ana);

  // Bruno's browser goes away and comes back: still Sylra, still with the acolyte, and he is the one who lifts the cleric
  await bruno.reload(); await expect(bruno.getByTestId('continue')).toBeEnabled(); await bruno.getByTestId('continue').click(); await enter(bruno);
  await expect(bruno.getByTestId('relief-escort')).toContainText('Sylra');
  await expectSameRevision(players);
  await send(bruno, { type: 'activate', heroId: 'sylra' }); await idle(bruno);
  await send(bruno, { type: 'endActivation', heroId: 'sylra' }); await idle(bruno);
  for (const p of players) { await expect(p.getByTestId('relief-wounded')).toContainText('1/4'); await expect(p.getByTestId('relief-gold')).toContainText('25'); }
  const [a, b] = await Promise.all(players.map(async (p) => (await view(p))!.rescuedIds)); expect(a).toHaveLength(1); expect(b).toEqual(a);
  expect(errors).toEqual([]);
  await Promise.all(players.map((p) => p.context().close())); // left open they keep drawing under the next test
});
