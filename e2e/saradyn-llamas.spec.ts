import { expect } from '@playwright/test';
import { fastSettings, idle, send, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// Saradyn in flames as the last mission of Herederos de Sangre, through the real client. The crypt is laid out by hand, as a table set for the
// last turn; leaving with Tyrus, the prize and what the book then tells happen through the ordinary rules.
const shot = (name: string) => ({ path: `docs/evidencias/saradyn/${name}.jpg`, quality: 86, type: 'jpeg' as const });
const MAP = 'saradyn_monastery';

test('desde el libro: el camino, la misión, la salida con Tyrus y el final del tomo', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-sangre').click();
  await page.evaluate(() => {
    const { service, simulate } = (window as any).__aothBook;
    service.begin();
    const advance = (until: string[]) => { for (let i = 0; i < 20; i++) { const b = service.prog(); if (until.includes(b.phase)) return; const c = b.scene && service.book().scenes[b.scene].choices; service.act(c && !b.chosen ? { type: 'choose', choice: c[0].id } : { type: 'next' }); } };
    for (const [hero, cls] of Object.entries({ kael: 'bastion', sylra: 'watcher', eldric: 'sealwright', maelis: 'lightwarden' })) service.act({ type: 'class', hero, cls });
    advance(['map']);
    for (const to of ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia', 'torre', 'faro', 'crisol', 'caladen']) { service.act({ type: 'go', to }); advance(['mission']); simulate('heroes'); advance(['map']); }
  });
  await page.getByTestId('book-open').click();
  await page.locator('.pages').getByTestId('go-abadia').click();
  await page.locator('.pages').getByTestId('set-out').click();
  await expect(page.locator('.pages')).toContainText('De cerca no son las ventanas', { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.screenshot(shot('libro-camino'));
  await page.evaluate(() => { const { service } = (window as any).__aothBook; for (let i = 0; i < 10 && service.prog().phase !== 'mission'; i++) service.act({ type: 'next' }); });
  await page.waitForTimeout(2500);
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot(shot('libro-mision'));
  await page.locator('.pages').getByTestId('book-play').click({ timeout: 150_000 });
  await expect(page.getByTestId('mission-intro')).toContainText('Saradyn en llamas', { timeout: 60_000 });
  await page.waitForTimeout(1800);
  await page.screenshot(shot('portada'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 20_000 });
  await idle(page);
  expect((await view(page))!.mapId).toBe(MAP);

  // a fight left half-way on the board this mission used to borrow starts again; one on its own board goes on
  expect(await page.evaluate(() => {
    const { service } = (window as any).__aothBook, key = service.runKey as string, saved = localStorage.getItem(key)!;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(saved), mapId: 'crypt_of_ashes' }));
    const old = service.resumable(); localStorage.setItem(key, saved);
    return [old, service.resumable()];
  })).toEqual([false, true]);

  await page.evaluate(() => {
    const { session, map } = (window as any).__aoth.game, s = structuredClone(session.localState) as GameState;
    s.revealedAreas = map.def.areas.map((a: { id: string }) => a.id);
    for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id];
    for (const o of Object.values(s.objects)) if (o.kind === 'gate') o.state = 'open';
    s.goals = { key: 1, eliza: 1 };
    [[27, 20], [29, 22], [26, 23], [30, 24]].forEach(([x, y], i) => Object.assign(Object.values(s.units).filter((u) => u.side === 'hero')[i]!, { x, y, tokens: i ? [] : ['white', 'red'] })); // Helena was found out on the way down
    session.localState = s; session.emitLocal([], undefined);
  });
  await idle(page);
  const gold = await page.evaluate(() => (window as any).__aothBook.service.prog().purse.gold as number);
  await send(page, { type: 'move', heroId: Object.values((await view(page))!.units).find((u) => u.side === 'hero')!.id, to: { x: 27, y: 18 } } as never);
  await expect(page.getByTestId('ending')).toHaveText('Tyrus está a salvo', { timeout: 60_000 });
  const prog = () => page.evaluate(() => { const p = (window as any).__aothBook.service.prog(); return { gold: p.purse.gold as number, flags: (p.flags as string[]).filter((f) => f.startsWith('saradyn_')), done: p.results['abadia'] as string, phase: p.phase as string }; });
  expect(await prog()).toMatchObject({ gold: gold + 100, done: 'heroes', flags: ['saved', 'goal:key', 'goal:eliza', 'shown:green'].map((f) => `${MAP}:${f}`) });
  await page.waitForTimeout(1500);
  await page.screenshot(shot('recompensas'));

  await page.getByTestId('back-to-book').click({ timeout: 60_000 });
  await page.getByTestId('book-open').click(); // it was left closed on the table, as after any mission
  await page.waitForTimeout(2500);
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await expect(page.locator('.pages')).toContainText('Helena se lo había metido ahí'); // and not the line where she takes it out herself
  await expect(page.locator('.pages')).not.toContainText('Helena espera');
  await page.waitForTimeout(800);
  await page.screenshot(shot('libro-final'));
  await page.evaluate(() => (window as any).__aothBook.service.act({ type: 'next' }));
  await expect(page.locator('.pages')).toContainText('Una firma pendiente');
  expect((await prog()).phase).toBe('end');
  expect(errors).toEqual([]);
});
