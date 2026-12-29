import { expect, type Page } from '@playwright/test';
import { fastSettings, idle, playUntilOver, send, test, view } from './helpers';
import type { GameState } from '../packages/game-core/src/index';

// Caladen through the real client. Figures are set by hand, as a table laid out for the case; what is asserted (buckets, fire, people
// brought out, the ending) happens through the ordinary rules and the buttons a player has.
const shot = (name: string) => ({ path: `docs/evidencias/cruce/${name}.jpg`, quality: 86, type: 'jpeg' as const });
const set = (page: Page, change: (s: GameState, arg: any) => void, arg?: unknown) => page.evaluate(([f, arg]) => {
  const { session } = (window as any).__aoth.game, s = structuredClone(session.localState);
  (0, eval)('(' + f + ')')(s, arg); session.localState = s; session.emitLocal([], undefined);
}, [change.toString(), arg] as const).then(() => idle(page));
const ready = (page: Page, id: string, x: number, y: number) => set(page, (s, [id, x, y]) => {
  const u = s.units[id]!; delete u.z; Object.assign(u, { x, y, ap: 2, move: 5, hp: u.maxHp, activated: false, statuses: [] }); s.activeHeroId = id;
}, [id, x, y]);
const look = async (page: Page, name: string, x: number, y: number, dist: number, pitch = .85) => {
  await page.evaluate(async ([x, y, dist, pitch]) => {
    const b = (window as any).__aoth.game.board;
    for (const end = performance.now() + 2600; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x, y }, true); b.dist = dist; b.pitch = pitch; }
  }, [x, y, dist, pitch]);
  await page.screenshot(shot(name));
};

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };
async function open(page: Page, map = 'cruce_1') {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('new-game').click({ timeout: 150_000 });
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate((map) => (window as any).__aoth.game.session.startLocal(7, map), map);
  await page.waitForFunction((map) => (window as any).__aoth?.game?.board?.map.def.id === map, map, { timeout: 150_000 });
  await idle(page);
}

test('la aldea en llamas: cubo del río, sofocar, apagar y sacar a la gente', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.evaluate(() => (window as any).__aoth.game.board.woodland.ready);
  await send(page, { type: 'debug', op: 'revealAll' }); await idle(page);
  await set(page, (s) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; s.fired!.push('more', 'ambush_cabana', 'ambush_casa'); });

  await expect(page.getByTestId('fire-cabana')).toContainText('0/7');
  await expect(page.getByTestId('fire-casa')).toContainText('0/12');
  await expect(page.getByTestId('buckets')).toContainText('4/4');
  await expect(page.getByTestId('help-casa')).toHaveCount(0); // nothing to take off yet
  await look(page, '01-arde', 9, 7, 17);

  // a bucket: only by walking into the water
  await ready(page, 'kael', 10, 22);
  await send(page, { type: 'move', heroId: 'kael', to: { x: 10, y: 23 } }); await idle(page);
  await expect(page.getByTestId('bucket-kael')).toBeVisible();
  await expect(page.getByTestId('buckets')).toContainText('3/4');
  await look(page, '02-cubo', 10, 22, 9);

  // the round closes: both burn by themselves, and the one at its limit loses somebody
  await set(page, (s) => { s.blaze!.sites['casa']!.ruin = 11; });
  await send(page, { type: 'endRound' }); await idle(page);
  expect((await view(page))!.blaze!.sites).toEqual({ cabana: { left: 2, ruin: 1 }, casa: { left: 1, ruin: 0 } });
  await expect(page.getByTestId('fire-casa')).toContainText('0/12');

  // the call for help takes it off one of them, once
  await set(page, (s) => { s.blaze!.sites['casa']!.ruin = 6; });
  const head = () => page.evaluate(() => { const b = (window as any).__aoth.game.board.helper.root; return b.getObjectByName('Head').matrixWorld.elements[13] - b.position.y; }); // the knight, behind his barricade
  await expect.poll(head, { timeout: 60_000 }).toBeGreaterThan(1.3);
  await look(page, '02b-osric', 7, 24, 8);
  await page.getByTestId('help-casa').click(); await idle(page);
  await expect.poll(head, { timeout: 30_000 }).toBeLessThan(1.1); // spent, on his knees
  await look(page, '02c-osric-rendido', 7, 24, 8);
  await set(page, (s) => { delete s.blaze!.helped; }); // the board outlives the game: in a new one he is back on his feet
  await expect.poll(head, { timeout: 30_000 }).toBeGreaterThan(1.3);
  await set(page, (s) => { s.blaze!.helped = true; }); // and in one taken up again he is still down
  await expect.poll(head, { timeout: 30_000 }).toBeLessThan(1.1);
  expect((await view(page))!.blaze!.sites['casa']!.ruin).toBe(3);
  await expect(page.getByTestId('help-casa')).toHaveCount(0);

  await ready(page, 'kael', 8, 7);
  await page.getByTestId('douse').click(); await idle(page);
  expect((await view(page))!.blaze!.sites['cabana']).toEqual({ left: 2, ruin: 1, out: true });
  await expect(page.getByTestId('bucket-kael')).toHaveCount(0);
  await expect(page.getByTestId('douse')).toBeDisabled(); // no water left on them
  await look(page, '03-sofocada', 9, 7, 17);

  await set(page, (s) => { s.units['kael']!.bucket = true; s.blaze!.buckets--; });
  await ready(page, 'kael', 8, 7);
  await page.getByTestId('douse').click();
  await page.waitForFunction(() => (window as any).__aoth.game.board.runaways.length === 2, null, { timeout: 60_000 }); // two people run out by the door
  await page.waitForFunction(() => { const [a] = (window as any).__aoth.game.board.runaways; return a.actor.root.position.z > 12.4; }, null, { timeout: 60_000 });
  await page.screenshot(shot('14-salen'));
  await idle(page);
  expect((await view(page))!.blaze).toMatchObject({ saved: 2, sites: { cabana: { left: 0 } } });
  expect((await view(page))!.objective).toMatchObject({ id: 'people', progress: 2, total: 4 });
  await look(page, '04-apagada', 9, 7, 17);
  await look(page, '05-la-otra-arde', 37, 7, 17);

  await set(page, (s) => { s.units['kael']!.bucket = true; s.blaze!.buckets--; Object.assign(s.blaze!.sites['casa']!, { left: 1, out: true }); });
  await ready(page, 'kael', 36, 6);
  await page.getByTestId('douse').click();
  await expect(page.getByText('Los que salieron')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.screenshot(shot('06-final'));
  expect((await page.evaluate(() => (window as any).__aoth.game.session.latest().outcomes)) ?? []).toContain('cruce_1:saved:3');
  expect(errors).toEqual([]);
});

test('el puente: la puerta se astilla, cuelga y cae, y los guardias obedecen', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'cruce_2');
  await page.evaluate(() => (window as any).__aoth.game.board.woodland.ready);
  await send(page, { type: 'debug', op: 'revealAll' }); await idle(page);
  const gate = page.getByTestId('bulwark'), max = (await view(page))!.bulwark!.max;
  await expect(gate).toContainText(`${max}/${max}`);
  await expect(gate).toHaveAttribute('data-stage', '0');
  await expect(page.getByTestId('next-wave')).toHaveText(/3/);
  await look(page, '08-puerta-entera', 22, 6.5, 8, .55);
  for (const [stage, share, name] of [[1, .6, '09-puerta-astillada'], [2, .3, '10-puerta-colgando'], [3, 0, '11-puerta-caida']] as const) {
    await set(page, (s, share) => { s.bulwark!.hp = Math.floor(s.bulwark!.max * share); }, share);
    await expect(gate).toHaveAttribute('data-stage', String(stage));
    await look(page, name, 22, 6.5, 8, .55);
  }
  expect(errors).toEqual([]);
});

test('el puente: los guardias obedecen, se salta al arroyo y los asaltantes golpean la puerta', async ({ page }) => {
  const errors = watch(page);
  await open(page, 'cruce_2');
  await send(page, { type: 'debug', op: 'revealAll' }); await idle(page);
  const click = (x: number, y: number) => page.evaluate(([x, y]) => (window as any).__aoth.game.onCellClick({ x, y }), [x, y]);
  const seq = async () => (await view(page))!;
  // three at the gate, and one guard by it
  await set(page, (s) => {
    const foes = Object.values(s.units).filter((u) => u.side === 'enemy'), at = [[22, 6], [22, 7], [23, 6]];
    foes.forEach((u, i) => (at[i] ? Object.assign(u, { x: at[i]![0], y: at[i]![1], hp: 60 }) : delete s.units[u.id]));
    const g = Object.values(s.units).filter((u) => u.levy); Object.assign(g[0]!, { x: 18, y: 6 });
  });
  await expect(page.getByTestId('guards-done')).toHaveCount(0); // not before a hero is done
  await ready(page, 'kael', 12, 5); await set(page, (s) => { Object.assign(s.units['kael']!, { ap: 0, move: 0 }); });
  await page.getByTestId('end-activation').click(); await idle(page);
  await expect(page.getByTestId('guards-done')).toHaveText('Más tarde');
  await page.getByTestId('guard-0').click();
  await look(page, '12-guardias', 19, 6.5, 12, .8);
  await click(20, 6); await idle(page);
  const g = () => seq().then((s) => Object.values(s.units).filter((u) => u.levy)[0]!);
  expect(await g()).toMatchObject({ x: 20, y: 6, ap: 1 });
  await click(22, 6); await idle(page); // through the gate, from beside it
  expect((await g()).ap).toBe(0);
  await expect(page.getByTestId('guards-done')).toHaveText('Ya está');
  await page.getByTestId('guards-done').click(); await idle(page);
  expect((await seq()).levy).toMatchObject({ spent: true });

  // the leap: told first, done at the second click
  await ready(page, 'sylra', 12, 9);
  await click(13, 12);
  await expect(page.locator('.toast').last()).toContainText('salto de verdad');
  await click(13, 12); await idle(page);
  expect(await seq().then((s) => s.units['sylra'])).toMatchObject({ x: 13, y: 12 });

  // everybody done: the Hollow at the gate
  await set(page, (s) => { for (const u of Object.values(s.units)) if (u.side === 'hero') u.activated = true; delete s.activeHeroId; });
  await page.evaluate(() => { const g = (window as any).__aoth.game, to = g.board.syncBulwark.bind(g.board); (window as any).blows = 0; g.board.syncBulwark = (s: unknown, now: boolean) => { if (!now) (window as any).blows++; to(s, now); }; });
  await send(page, { type: 'endRound' }); await idle(page);
  expect(await page.evaluate(() => (window as any).blows)).toBeGreaterThan(0);
  await look(page, '13-golpean', 21, 6.5, 13, .75);
  expect((await seq()).bulwark!.hp).toBeLessThan((await seq()).bulwark!.max);
  expect(errors).toEqual([]);
});

test('el creador de mundos abre la aldea, la guarda igual y deja cambiar el incendio', async ({ page }) => {
  const errors = watch(page);
  await fastSettings(page);
  await page.goto('/');
  await page.evaluate(() => { localStorage.removeItem('aoth.editor.v1'); localStorage.removeItem('aoth.editor.maps.v1'); });
  await page.getByTestId('open-editor').click();
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('aoth.editor.v1')!));
  await page.getByTestId('ed-load').selectOption('cruce_1');
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  const before = await draft(), text = await page.locator('.ed-json').inputValue();
  await page.getByTestId('ed-load').selectOption('__blank');
  await page.locator('input[type=file][accept*=json]').setInputFiles({ name: 'cruce_1.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect.poll(draft).toEqual(before);
  await page.getByTestId('ed-mode-mission').click();
  const fire = page.getByTestId('ed-sec-blaze'), sites = page.getByTestId('ed-sec-sites');
  await fire.locator('summary').first().click();
  await fire.getByLabel('Ruina que quita').fill('4'); await fire.getByLabel('Ruina que quita').blur();
  await sites.locator('summary').first().click();
  await page.getByTestId('ed-item-sites-casa').locator('summary').first().click();
  await page.getByTestId('ed-item-sites-casa').getByLabel('Ruina que pierde a una').fill('10'); await page.keyboard.press('Tab');
  await page.screenshot(shot('07-creador'));
  const { blaze } = (await draft()).mission.encounter;
  expect([blaze.help.less, blaze.sites[1].limit]).toEqual([4, 10]);
  await expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  await fire.getByRole('button', { name: 'Quitar incendio' }).click();
  await expect.poll(async () => (await draft()).mission.encounter.blaze).toBeUndefined(); // the draft is saved a moment after the click
  expect(errors).toEqual([]);
});

test('el creador de mundos abre el puente, lo guarda igual y deja cambiar la barricada y los guardias', async ({ page }) => {
  const errors = watch(page);
  await fastSettings(page);
  await page.goto('/');
  await page.evaluate(() => { localStorage.removeItem('aoth.editor.v1'); localStorage.removeItem('aoth.editor.maps.v1'); });
  await page.getByTestId('open-editor').click();
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('aoth.editor.v1')!)), valid = () => expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');
  await page.getByTestId('ed-load').selectOption('cruce_2');
  await valid();
  const before = await draft(), text = await page.locator('.ed-json').inputValue();
  await page.getByTestId('ed-load').selectOption('__blank');
  await page.locator('input[type=file][accept*=json]').setInputFiles({ name: 'cruce_2.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect.poll(draft).toEqual(before);
  await page.getByTestId('ed-mode-mission').click();
  const gate = page.getByTestId('ed-sec-bulwark'), levy = page.getByTestId('ed-sec-levy');
  await gate.locator('summary').first().click();
  await gate.getByLabel('Vida', { exact: true }).fill('14'); await page.keyboard.press('Tab');
  await levy.locator('summary').first().click();
  await levy.getByLabel('Si no se jugó, cuántos').fill('3'); await page.keyboard.press('Tab');
  await page.screenshot(shot('15-creador-puente'));
  const { bulwark, levy: post } = (await draft()).mission.encounter;
  expect([bulwark.hp, post.otherwise]).toEqual([14, 3]);
  await valid();
  await levy.getByRole('button', { name: 'Quitar guardias' }).click();
  await gate.getByRole('button', { name: 'Quitar barricada' }).click();
  await expect.poll(async () => { const { bulwark, levy } = (await draft()).mission.encounter; return [bulwark, levy]; }).toEqual([undefined, undefined]); // the draft is saved a moment after the click
  expect(errors).toEqual([]);
});

test('la misión entera se juega hasta el final sin atascarse', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await playUntilOver([page], () => page, page, 1200);
  const s = (await view(page))!;
  expect(['victory', 'defeat']).toContain(s.phase);
  expect(s.outcomes![0]).toMatch(/^cruce_1:/);
  expect(s.outcomes!.some((o) => o.startsWith('cruce_2:'))).toBe(true); // the bridge is played as well
  expect(errors).toEqual([]);
});

test('desde el libro: el camino, la portada, los dos encuentros y lo que se cobra', async ({ page }) => {
  const errors = watch(page), on = (id: string) => page.waitForFunction((id) => (window as any).__aoth?.game?.board?.map.def.id === id, id, { timeout: 150_000 });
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
    for (const to of ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia']) { service.act({ type: 'go', to }); advance(['mission']); simulate('heroes'); advance(['map']); }
  });
  await page.getByTestId('book-open').click();
  await page.locator('.pages').getByTestId('go-caladen').click();
  await page.waitForTimeout(1500);
  await page.screenshot(shot('16-libro-mapa'));
  await page.locator('.pages').getByTestId('set-out').click();
  await page.waitForTimeout(2500);
  await page.screenshot(shot('17-libro-camino'));
  await page.evaluate(() => { const { service } = (window as any).__aothBook; for (let i = 0; i < 10 && service.prog().phase !== 'mission'; i++) service.act(service.prog().scene === 'caladen_road' && !service.prog().chosen ? { type: 'choose', choice: 'who' } : { type: 'next' }); });
  await page.waitForTimeout(2500);
  await page.locator('.pages').getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot(shot('18-libro-mision'));
  const purse = () => page.evaluate(() => { const p = (window as any).__aothBook.service.prog(); return { gold: p.purse.gold as number, xp: { ...p.xp } as Record<string, number>, flags: p.flags as string[], done: p.results as Record<string, string> }; });
  const before = await purse();
  await page.locator('.pages').getByTestId('book-play').click({ timeout: 150_000 });
  await expect(page.getByTestId('mission-intro')).toContainText('El cruce de Caladen', { timeout: 60_000 });
  await page.waitForTimeout(1800);
  await page.screenshot(shot('19-portada'));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 20_000 });
  await on('cruce_1'); await idle(page);
  await send(page, { type: 'debug', op: 'revealAll' }); await idle(page);

  // the last person of the last house: three were out already
  await set(page, (s) => {
    for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id];
    s.fired!.push('more', 'ambush_cabana', 'ambush_casa'); s.units['kael']!.bucket = true;
    Object.assign(s.blaze!, { saved: 3, buckets: 3 }); Object.assign(s.blaze!.sites['cabana']!, { left: 0 }); Object.assign(s.blaze!.sites['casa']!, { left: 1, out: true });
  });
  await ready(page, 'kael', 36, 6);
  await page.getByTestId('douse').click();
  await page.getByTestId('go-on').click({ timeout: 150_000 });
  await on('cruce_2');
  await page.keyboard.press('Escape'); // the bridge's own opening
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 20_000 });
  await idle(page);
  expect(Object.values((await view(page))!.units).filter((u) => u.levy)).toHaveLength(4); // a guard for each of them

  // the night runs out with the gate standing
  await set(page, (s) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; s.clock!.progress = s.clock!.limit - 1; for (const u of Object.values(s.units)) if (u.side === 'hero') u.activated = true; delete s.activeHeroId; });
  await send(page, { type: 'endRound' });
  await expect(page.getByTestId('ending')).toHaveText('Amanece por el lado bueno', { timeout: 60_000 });
  const paid = await purse();
  expect(paid.done['caladen']).toBe('heroes');
  expect(paid.gold - before.gold).toBe(100); // 25 each
  expect(paid.xp['kael']! - before.xp['kael']!).toBe(1);
  expect(paid.flags).toEqual(expect.arrayContaining(['cruce_1:saved', 'cruce_1:saved:4', 'cruce_2:held', 'caladen_tyrus']));
  await page.screenshot(shot('20-recompensas'));
  expect(errors).toEqual([]);
});
