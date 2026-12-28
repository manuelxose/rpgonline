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
async function open(page: Page) {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('new-game').click({ timeout: 150_000 });
  await page.waitForFunction(() => (window as any).__aoth?.game?.board);
  await page.evaluate(() => (window as any).__aoth.game.session.startLocal(7, 'cruce_1'));
  await page.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'cruce_1', null, { timeout: 150_000 });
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
  await page.getByTestId('help-casa').click(); await idle(page);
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
  await page.getByTestId('douse').click(); await idle(page);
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
  expect((await draft()).mission.encounter.blaze).toBeUndefined();
  expect(errors).toEqual([]);
});

test('la misión entera se juega hasta el final sin atascarse', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await playUntilOver([page], () => page, page, 1200);
  const s = (await view(page))!;
  expect(['victory', 'defeat']).toContain(s.phase);
  expect(s.outcomes![0]).toMatch(/^cruce_1:/);
  expect(errors).toEqual([]);
});
