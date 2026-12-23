import { expect, type Page } from '@playwright/test';
import type { BookProgress } from '../packages/game-core/src/index';
import { ITEMS } from '../packages/game-core/src/content/items';
import { fastSettings, idle, missingOwnerVoice, playUntilOver, send, view, test } from './helpers';

const prog = (p: Page): Promise<BookProgress> => p.evaluate(() => (window as any).__aothBook.service.prog());
const pages = (p: Page) => p.locator('.pages');

/** Same roads on every run. */
const seeded = (p: Page) => p.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
const problems = (p: Page) => {
  const out: string[] = [];
  p.on('pageerror', (e) => out.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !missingOwnerVoice(m)) out.push(m.text()); });
  return out;
};
async function openBook(p: Page) {
  await p.getByTestId('campaign-book').click();
  await p.getByTestId('book-open').click();
  await expect(p.getByTestId('mark-now')).toBeVisible();
  await expect(p.locator('.leaf')).toHaveCount(0);
}
/** Reads on with real clicks until `done`. `prefer` picks a choice in a scene; otherwise the first open one. */
async function readUntil(p: Page, done: (b: BookProgress) => boolean, prefer: Record<string, string> = {}) {
  for (let i = 0; i < 400; i++) {
    const b = await prog(p);
    if (done(b)) return b;
    const here = pages(p);
    const want = b.scene && !b.chosen ? prefer[b.scene] : undefined;
    const options = [
      here.getByTestId('tell-all'),
      want ? here.getByTestId(`choose-${want}`) : here.locator('[data-testid^=choose-]:enabled'),
      here.getByTestId('book-next'),
    ];
    for (const o of options) if (await o.count()) { await o.first().click({ timeout: 1500 }).catch(() => {}); break; } // the page may be turning
    await p.waitForTimeout(120);
  }
  throw new Error(`atascado en ${JSON.stringify(await prog(p)).slice(0, 300)}`);
}
/** At the entrance of the first dungeon every hero picks a class (REGLAMENTO §19): the first of each pair. */
async function enlist(p: Page) {
  await pages(p).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  for (const [hero, cls] of [['kael', 'bulwark'], ['sylra', 'arrow'], ['eldric', 'pyromancer'], ['maelis', 'warden']]) {
    await pages(p).getByTestId(`class-${hero}-${cls}`).click();
    await expect.poll(async () => (await prog(p)).party[hero]?.cls).toBe(cls);
  }
}
async function travel(p: Page, to: string) {
  await pages(p).getByTestId(`go-${to}`).click();
  await pages(p).getByTestId('set-out').click();
}

test('la biblioteca conserva cada volumen y su mapa', async ({ page }) => {
  await fastSettings(page);
  const errors = problems(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  for (const [id, first] of [['vigilia', 'paso'], ['sangre', 'rellegar'], ['vigilia', 'paso']]) {
    await page.getByTestId('volume-' + id).click();
    await expect(page.locator('.cover .out')).toHaveAttribute('src', 'assets/campaign/cover-' + id + '.webp');
    await page.getByTestId('book-open').click();
    await expect(page.getByTestId('mark-now')).toBeVisible();
    expect((await prog(page)).bookId).toBe(id);
    await readUntil(page, b => b.phase === 'map');
    await pages(page).getByTestId('go-' + first).click();
    await expect(pages(page).getByTestId('set-out')).toBeVisible();
    await page.getByTestId('close-book').click();
  }
  expect(errors).toEqual([]);
});

test('la compañía se presenta en el cruce y entra por el bosque del Paso del Cuervo', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-vigilia').click();
  await page.getByTestId('book-open').click();
  await expect(page.getByTestId('mark-now')).toBeVisible();
  const party = await readUntil(page, b => b.phase === 'map');
  expect(party.met).toEqual(Object.keys(party.party));
  await travel(page, 'paso');
  await readUntil(page, b => b.phase === 'mission');
  await enlist(page);
  await expect(pages(page).getByTestId('book-play')).toHaveText('Iniciar la misión');
  await pages(page).getByTestId('book-play').click();
  await idle(page);
  expect((await view(page))!.mapId).toBe('raven_pass');
});

test('Rellegar desde el libro abre con su cinemática, y al salir con el Registro se cobra lo prometido', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-sangre').click();
  await page.getByTestId('book-open').click();
  await expect(page.getByTestId('mark-now')).toBeVisible();
  await readUntil(page, b => b.phase === 'map');
  await travel(page, 'rellegar');
  await readUntil(page, b => b.phase === 'mission');
  await enlist(page);
  await pages(page).getByTestId('book-play').click({ timeout: 150_000 }); // the click returns once the board is up
  await expect(page.getByTestId('mission-intro')).toContainText('Acto I · Herederos de Sangre');
  await expect(page.getByTestId('mission-intro')).toHaveCount(0, { timeout: 60_000 }); // left to end by itself; mission-intro.spec.ts skips it
  expect((await view(page))!.mapId).toBe('rellegar_ford');
  // both ways out are walked with a real step; what the party would have found on the way is put in its hands
  await idle(page);
  const step = async (at: [number, number], to: [number, number], ...bag: string[]) => {
    await page.evaluate(([at, bag]) => {
      const { session } = (window as any).__aoth.game, s = structuredClone(session.localState), rest = ['sylra', 'eldric', 'maelis'];
      Object.assign(s.units.kael, { x: at[0], y: at[1], ap: 2, move: 5, activated: false }); s.units.kael.inventory.push(...bag); s.activeHeroId = 'kael';
      if (s.mapId === 'rellegar_ford') { s.objects.gate_14_13.state = 'open'; s.flags.by_key = 1; rest.forEach((h, i) => Object.assign(s.units[h], { x: 14 + (i % 2), y: 15 + (i >> 1) })); }
      session.localState = s;
    }, [at, bag] as const);
    await send(page, { type: 'move', heroId: 'kael', to: { x: to[0], y: to[1] } } as never);
  };
  await step([14, 14], [15, 14]);
  await expect.poll(async () => (await view(page))?.mapId, { timeout: 60_000 }).toBe('rellegar_archives');
  await idle(page);
  await step([19, 22], [19, 23], 'sleepers_register', 'sunk_lantern');
  await expect(page.getByTestId('ending')).toHaveText('El archivo, en pie', { timeout: 60_000 });
  await expect(page.getByTestId('prizes').locator('li')).toHaveText([/1 PE para cada héroe/, /25 de oro por héroe/, /Farol de Rellegar, para los héroes/, /Farrow/]);
  await page.screenshot({ path: 'docs/evidencias/rellegar/recompensas.jpg', type: 'jpeg', quality: 88 });
  const b = await prog(page);
  expect(Object.values(b.party).some((h) => h.inventory.includes('rellegar_lantern'))).toBe(true);
  expect(b.hollow?.relics).toContain('farrow_seal');
  expect(b.xp).toEqual({ kael: 1, sylra: 1, eldric: 1, maelis: 1, hollow: 1 }); // both sides learn, whoever wins
  expect(b.purse.gold).toBe(100);
});

test('Rellegar en el libro: cada final tiene sus páginas, y Merick escribe a quien no lo hizo retroceder', async ({ page }) => {
  await fastSettings(page);
  const errors = problems(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-sangre').click();
  await page.getByTestId('book-open').click();
  await expect(page.getByTestId('mark-now')).toBeVisible();
  const shot = async (name: string) => { await expect(page.locator('.leaf')).toHaveCount(0); await page.waitForTimeout(700); await page.screenshot({ path: `docs/evidencias/rellegar/libro-${name}.jpg`, type: 'jpeg', quality: 82 }); };
  /** Reads the pages one by one, keeping the title of each scene met before `until`. */
  const told = async (until: string, shots: string[] = []) => {
    const seen: string[] = [];
    await readUntil(page, (b) => { if (b.scene && seen.at(-1) !== b.scene) seen.push(b.scene); return b.phase === until || shots.includes(b.scene ?? ''); }, { rellegar_road: 'bell' });
    while (shots.length && shots.includes((await prog(page)).scene ?? '')) {
      const scene = (await prog(page)).scene!;
      await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
      await shot(scene);
      await readUntil(page, (b) => b.phase === until || b.scene !== scene);
      const b = await prog(page); if (b.scene) seen.push(b.scene);
      if (b.phase === until) break;
      if (!shots.includes(b.scene ?? '')) await readUntil(page, (x) => { if (x.scene && seen.at(-1) !== x.scene) seen.push(x.scene); return x.phase === until || shots.includes(x.scene ?? ''); });
    }
    return seen;
  };
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'rellegar');
  await told('mission', ['rellegar_road']);
  await enlist(page);
  await shot('rellegar');
  const start = await page.evaluate(() => { const { service } = (window as any).__aothBook; service.act({ type: 'start', seed: 5 }); return JSON.stringify(service.prog()); });
  // the same report the dungeon sends, once per ending (the dungeon itself is played in rellegar-ruins.spec.ts)
  const end = (by: string, outcomes: string[]) => page.evaluate(([json, by, outcomes]) => {
    const { service } = (window as any).__aothBook, p = JSON.parse(json as string);
    service.prog.set(p);
    service.act({ type: 'resolve', report: { seed: 5, mapId: 'rellegar_ford', by, rounds: 9, kills: 7, party: p.party, hp: {}, outcomes } });
  }, [start, by, outcomes] as const);
  await end('hollow', ['rellegar_ford:forced', 'rellegar_archives:buried']);
  expect(await told('camp', ['rellegar_buried'])).toEqual(expect.arrayContaining(['rellegar_lost', 'rellegar_buried']));
  await end('hollow', ['rellegar_ford:forced', 'rellegar_archives:hollow']);
  expect(await told('camp', ['rellegar_written'])).toContain('rellegar_written');
  await end('heroes', ['rellegar_ford:splig', 'rellegar_archives:ruined']);
  expect(await told('camp', ['rellegar_ruined'])).toContain('rellegar_ruined');
  await end('heroes', ['rellegar_ford:key', 'rellegar_ford:goal:caravan', 'rellegar_archives:preserved', 'rellegar_archives:goal:testimony']);
  expect(await told('camp', ['rellegar_whole', 'rellegar_copyist'])).toEqual(expect.arrayContaining(['rellegar_won', 'rellegar_whole', 'rellegar_names', 'rellegar_caravan', 'rellegar_copyist']));
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'acolito');
  await readUntil(page, (b) => b.phase === 'mission');
  await page.evaluate(() => (window as any).__aothBook.simulate('heroes'));
  await readUntil(page, (b) => b.scene === 'merick_letter');
  await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await expect(pages(page).getByTestId('choose-daughter')).toBeEnabled(); // open only for whoever found the copyist's confession
  await shot('merick_letter');
  expect(errors).toEqual([]);
});

test('el ciclo de Saradyn conserva las clases al continuar y respeta el Acto I guardado', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await page.getByTestId('volume-vigilia').click();
  await page.evaluate(() => {
    const { service, simulate } = (window as any).__aothBook;
    service.begin();
    for (const [hero, cls] of Object.entries({ kael: 'bulwark', sylra: 'arrow', eldric: 'pyromancer', maelis: 'warden' })) {
      service.act({ type: 'class', hero, cls });
    }
    const advance = (until: string[]) => {
      for (let i = 0; i < 10; i++) {
        const p = service.prog();
        if (until.includes(p.phase)) return;
        service.act(p.scene === 'memoria_road' && !p.chosen ? { type: 'choose', choice: 'scribe' } : { type: 'next' });
      }
      throw new Error(service.prog().phase);
    };
    advance(['map']);
    for (const to of ['paso', 'memoria', 'cathori', 'tamilir', 'caliz']) {
      service.act({ type: 'go', to });
      advance(['mission']);
      simulate('heroes');
      advance(['map', 'end']);
    }
  });
  await page.getByTestId('next-volume').click();
  await expect(page.getByTestId('mark-now')).toBeVisible();
  expect((await prog(page)).party.kael.cls).toBe('bulwark');
  await readUntil(page, b => b.phase === 'map');
  await page.getByTestId('close-book').click();
  await page.getByTestId('volume-vigilia').click();
  await page.getByTestId('next-volume').click();
  await expect(pages(page).getByTestId('go-rellegar')).toBeVisible();
  await expect(pages(page).getByTestId('go-restos')).toHaveCount(0);
});

// PLAYED FOR REAL: no debug command and no simulated result.
test('libro → cripta jugada de verdad → libro, saliendo y recargando por el camino', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  await fastSettings(page);
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);

  // the same page is waiting after a reload
  const before = await prog(page);
  await page.reload();
  await openBook(page);
  expect(await prog(page)).toEqual(before);

  await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await pages(page).getByTestId('book-play').click();
  await idle(page);
  const run = (await prog(page)).run!;
  expect((await view(page))!.mapId).toBe('crypt_of_ashes');

  // leaving half-way decides nothing, and the same game goes on
  await page.getByTestId('game-menu').click();
  await page.getByTestId('leave-game').click();
  await expect(page.locator('.desktop')).toBeVisible();
  expect((await prog(page)).results).toEqual({});
  expect((await prog(page)).run).toEqual(run);
  await expect(page.getByTestId('book-open').or(pages(page)).first()).toBeVisible(); // the book is still coming back
  if (await page.getByTestId('book-open').isVisible()) await page.getByTestId('book-open').click();
  await pages(page).getByTestId('book-play').click();

  const { state, commands } = await playUntilOver([page], () => page, page, 1500);
  console.log(`[libro] cripta jugada: ${state.phase}, rondas=${state.round}, comandos=${commands}`);
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('back-to-book').click();
  await expect(page.locator('.desktop')).toBeVisible();

  const after = await prog(page);
  expect(after.results['crypt']).toBe(state.phase === 'victory' ? 'heroes' : 'hollow');
  expect(after.run ?? null).toBeNull();
  // the same report again changes nothing
  const twice = await page.evaluate(({ seed, by }) => {
    const s = (window as any).__aothBook.service, was = JSON.stringify(s.prog());
    const ok = s.act({ type: 'resolve', report: { seed, mapId: 'crypt_of_ashes', by, rounds: 1, kills: 0, party: s.prog().party, hp: {} } });
    return { ok, same: JSON.stringify(s.prog()) === was };
  }, { seed: run.seed, by: after.results['crypt'] });
  expect(twice).toEqual({ ok: false, same: true });

  await page.reload();
  await openBook(page);
  expect((await prog(page)).results).toEqual(after.results);
  const next = await readUntil(page, (b) => b.phase === 'map');
  await expect(pages(page).getByTestId('go-i1')).toBeVisible();
  expect(Object.values(next.xp)).toEqual([1, 1, 1, 1, 1]); // every hero and the Hollow, whoever won
  expect(errors).toEqual([]);
});

// SIMULATED: the crypt's result is written by `simulate` (development only) to reach Act I quickly.
test('decisiones, consulta del diario y retirada ante el Bosque (resultado de la cripta simulado)', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  await fastSettings(page);
  await seeded(page);
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);
  await page.evaluate(() => (window as any).__aothBook.simulate('heroes'));
  await page.getByTestId('mark-now').click();
  await readUntil(page, (b) => b.phase === 'shop', { night_watch: 'sylra' });
  await expect(pages(page).getByTestId('gold')).toBeVisible();
  await pages(page).getByTestId('book-next').first().click();
  await readUntil(page, (b) => b.phase === 'map');

  // Sylra's watch found the short way: two routes to the forges, one of them new
  await pages(page).getByTestId('go-i1').click();
  await expect(pages(page).getByRole('radio')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(pages(page).getByRole('radio')).toHaveCount(0);
  await expect(page.locator('.desktop')).toHaveClass(/open/); // Escape dropped the route, not the book

  await travel(page, 'i3');
  await readUntil(page, (b) => b.scene === 'village_mirna');
  await expect(pages(page).getByTestId('choose-escort')).toBeVisible();
  await readUntil(page, (b) => b.scene === 'village_escort', { village_mirna: 'escort' }); // this choice opens a scene of its own
  const decided = await prog(page);

  // looking things up never changes the campaign, and the decision survives a reload
  await expect(page.locator('.leaf')).toHaveCount(0);
  await page.getByTestId('mark-chronicle').click();
  await pages(page).getByTestId('chronicle-next').click();
  await pages(page).locator('[data-testid^=reread-]').first().click();
  await page.getByTestId('mark-map').click();
  await expect(page.locator('.leaf')).toHaveCount(0);
  expect(await prog(page)).toEqual(decided);
  await page.reload();
  await openBook(page);
  expect(await prog(page)).toEqual(decided);
  await expect(pages(page).getByTestId('choose-well')).toHaveCount(0);

  // the forest has its dungeon now: it can be entered, or left for later
  await readUntil(page, (b) => b.phase === 'mission');
  await expect(pages(page).getByTestId('book-play')).toBeVisible();
  await expect(pages(page).getByTestId('dungeon-pending')).toHaveCount(0);
  await pages(page).getByTestId('retreat').click();
  await expect.poll(async () => (await prog(page)).phase).toBe('map');
  expect((await prog(page)).results).toEqual({ crypt: 'heroes' });
  expect(errors).toEqual([]);
});

// SIMULATED: the crypt's result (with two loot cards) is written by `simulate`; the campaign phase is played with real clicks.
test('fase de campaña: carta de clase, compra, reventa y elección de misión', async ({ page }) => {
  test.setTimeout(6 * 60_000);
  await fastSettings(page);
  await seeded(page);
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);
  await page.evaluate(() => (window as any).__aothBook.simulate('heroes', ['iron_sword', 'enchanted_bow']));
  await page.getByTestId('mark-now').click();
  await readUntil(page, (b) => b.phase === 'camp', { night_watch: 'sylra' });

  // camp: every hero earned 1 XP; Kael buys a card of his class
  // a page that has just turned ignores clicks for a moment: retry until the step lands
  await expect(async () => {
    if ((await prog(page)).party.kael.skills?.length === 0) await pages(page).getByTestId('learn-kael-interception').click({ timeout: 1000 });
    expect((await prog(page)).party.kael.skills).toEqual(['interception']);
  }).toPass({ timeout: 15_000 });
  await expect(pages(page).getByTestId('learn-kael-challenge')).toBeDisabled(); // no XP left
  await readUntil(page, (b) => b.phase === 'shop', { night_watch: 'sylra' });

  // market: the loot became 125 gold, plus the Crypt's prize of 25 per hero; buy the cheapest card laid out, then resell Kael's shield
  let b = await prog(page);
  expect(b.purse.gold).toBe(225);
  const ware = [...b.market!.shown].sort((x, y) => ITEMS[x].price! - ITEMS[y].price!)[0];
  await expect(async () => {
    if ((await prog(page)).purse.gold === 225) {
      if (!(await pages(page).getByTestId('buy-sylra').count())) await pages(page).getByTestId(`ware-${ware}`).click({ timeout: 1000 });
      await pages(page).getByTestId('buy-sylra').click({ timeout: 1000 });
    }
    expect((await prog(page)).market!.shown).not.toContain(ware);
  }).toPass({ timeout: 15_000 });
  expect((await prog(page)).party.sylra.inventory.filter((i) => i === ware)).toHaveLength(b.party.sylra.inventory.filter((i) => i === ware).length + 1);
  expect((await prog(page)).purse.gold).toBe(225 - ITEMS[ware].price!);
  await pages(page).getByTestId('worn-kael-guard_shield').click();
  await pages(page).getByTestId('sell-kael').click();
  await expect.poll(async () => (await prog(page)).purse.gold).toBe(250 - ITEMS[ware].price!);
  expect((await prog(page)).party.kael.equipment.offhand).toBeUndefined();

  // next mission: the party chooses the Forges
  await pages(page).getByTestId('book-next').click();
  await readUntil(page, (x) => x.phase === 'map');
  await travel(page, 'i1');
  await expect.poll(async () => (await prog(page)).target).toBe('i1');
  expect(errors).toEqual([]);
});

test('un libro guardado con la versión anterior se abre donde estaba', async ({ page }) => {
  await fastSettings(page);
  await page.addInitScript(() => localStorage.setItem('aoth.book.v1', JSON.stringify({ bookId: 'ashes', stop: 0, drawn: [], rngState: 3, results: { crypt: 'heroes' }, phase: 'map' })));
  await page.goto('/');
  await openBook(page);
  expect(await prog(page)).toMatchObject({ phase: 'map', results: { crypt: 'heroes' } });
  await expect(pages(page).getByTestId('go-i2')).toBeVisible();
});

test('la mazmorra del libro no toca la partida local, y abandonarla pide confirmación', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await openBook(page);
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);
  await page.evaluate(() => localStorage.setItem('aoth.localSave.v1', 'otra partida'));
  await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await pages(page).getByTestId('book-play').click();
  await idle(page);
  await page.getByTestId('game-menu').click();
  await page.getByTestId('leave-game').click();
  await expect(page.getByTestId('book-open').or(pages(page)).first()).toBeVisible(); // the book is still coming back
  if (await page.getByTestId('book-open').isVisible()) await page.getByTestId('book-open').click();
  const slots = () => page.evaluate(() => [localStorage.getItem('aoth.localSave.v1'), !!localStorage.getItem('aoth.bookRun.v1')]);
  expect(await slots()).toEqual(['otra partida', true]);
  await pages(page).getByTestId('retreat').click();
  expect((await prog(page)).phase).toBe('mission'); // asked, not done
  await pages(page).getByTestId('retreat-yes').click();
  await expect.poll(async () => (await prog(page)).phase).toBe('map');
  expect(await slots()).toEqual(['otra partida', false]);
});

test('un libro guardado que no se puede leer se conserva y deja empezar de nuevo', async ({ page }) => {
  await fastSettings(page);
  const errors = problems(page);
  const bad = JSON.stringify({ v: 2, bookId: 'ashes', phase: 'event', scene: 'ya_no_existe' });
  await page.addInitScript((s) => { if (!localStorage.getItem('aoth.book.v2')) localStorage.setItem('aoth.book.v2', s); }, bad);
  await page.goto('/');
  await page.getByTestId('campaign-book').click();
  await expect(page.getByText('no se puede leer', { exact: false })).toBeVisible();
  await page.getByTestId('book-open').click();
  await expect.poll(async () => (await prog(page))?.phase).toBe('prologue');
  expect(await page.evaluate(() => localStorage.getItem('aoth.book.damaged'))).toBe(bad);
  expect(errors).toEqual([]);
});

test('un doble clic pasa una sola página', async ({ page }) => {
  await fastSettings(page);
  await page.goto('/');
  await openBook(page);
  await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  const next = pages(page).getByTestId('book-next');
  await expect(next).toBeVisible();
  await page.waitForTimeout(400);
  const was = await prog(page), box = (await next.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  expect((await prog(page)).rev).toBe(was.rev + 1);
});

test('solo con teclado y con movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // followed while the player has saved no settings of their own
  await page.routeWebSocket(new RegExp(`^ws://localhost:${process.env['ASHES_PORT'] || '4200'}/`), () => {});
  const errors = problems(page);
  await page.goto('/');
  await page.getByTestId('campaign-book').focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('book-open').focus();
  await page.keyboard.press('Enter');
  await expect(pages(page).getByTestId('book-next')).toBeVisible({ timeout: 3000 }); // no waiting for the text to be told
  await expect(page.locator('.leaf')).toHaveCount(0);
  await page.getByTestId('mark-map').focus();
  await page.keyboard.press('Enter');
  await expect(pages(page).getByTestId('inspect-map')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('book-open')).toBeVisible();

  // the focus is still on the book: open it, turn pages and travel without touching the mouse
  await page.keyboard.press('Enter');
  await expect(pages(page).getByTestId('book-next')).toBeVisible({ timeout: 3000 });
  for (let i = 0; i < 12 && (await prog(page)).phase !== 'map'; i++) { await page.waitForTimeout(450); await page.keyboard.press('ArrowRight'); }
  expect((await prog(page)).phase).toBe('map');
  await page.waitForTimeout(400); // a page just turned ignores the first 350 ms
  for (const to of ['go-crypt', 'set-out']) {
    for (let i = 0; i < 25 && !(await page.evaluate((t) => document.activeElement?.getAttribute('data-testid') === t, to)); i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
  }
  await expect.poll(async () => (await prog(page)).target).toBe('crypt');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('book-open')).toBeVisible();
  expect(errors).toEqual([]);
});
