import { expect, type Page } from '@playwright/test';
import { ASHES_BOOK, UNIT_DEFS, chebyshev, computeReach, getMap, narrationHash, reachableCells, type BookProgress } from '../packages/game-core/src/index';
import { ITEMS } from '../packages/game-core/src/content/items';
import { entrance, fastSettings, idle, missingOwnerVoice, playUntilOver, send, skipChapter, view, test } from './helpers';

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
    let turned = false;
    for (const o of options) if (await o.count()) { turned = true; await o.first().click({ timeout: 1500 }).catch(() => {}); break; } // the page may be turning
    // SIMULATED: a skirmish on the way is won without playing it (the one played for real has its own test)
    if (!turned && b.phase !== 'mission' && await here.getByTestId('book-play').count()) await p.evaluate(() => (window as any).__aothBook.simulate('heroes'));
    await p.waitForTimeout(120);
  }
  throw new Error(`atascado en ${JSON.stringify(await prog(p)).slice(0, 300)}`);
}
/** At the entrance of the first dungeon every hero picks a class (REGLAMENTO §19): the first of each pair. */
async function enlist(p: Page) {
  await pages(p).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  for (const [hero, cls] of [['kael', 'bastion'], ['sylra', 'watcher'], ['eldric', 'sealwright'], ['maelis', 'lightwarden']]) {
    // a page that has just turned ignores clicks for a moment: retry until the step lands
    await expect(async () => {
      if ((await prog(p)).party[hero]?.cls !== cls) await pages(p).getByTestId(`class-${hero}-${cls}`).click({ timeout: 1000 });
      expect((await prog(p)).party[hero]?.cls).toBe(cls);
    }).toPass({ timeout: 20_000 });
  }
}
async function travel(p: Page, to: string) {
  await pages(p).getByTestId(`go-${to}`).click();
  await expect(async () => { // a page just opened ignores clicks for 350 ms (Desk.act)
    if ((await prog(p)).phase === 'map') await pages(p).getByTestId('set-out').click({ timeout: 1500 });
    expect((await prog(p)).phase).not.toBe('map');
  }).toPass({ timeout: 20_000 });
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
  expect(await entrance(page)).toEqual({ pending: false, held: 0, dressed: [] }); // the heroes can be seen
  const step = async (at: [number, number], to: [number, number], ...bag: string[]) => {
    await page.evaluate(([at, bag]) => {
      const { session } = (window as any).__aoth.game, s = structuredClone(session.localState);
      Object.assign(s.units.kael, { x: at[0], y: at[1], ap: 2, move: 5, activated: false, statuses: [] /* an omen may have rooted him */ }); s.units.kael.inventory.push(...bag); s.activeHeroId = 'kael';
      session.localState = s;
    }, [at, bag] as const);
    await send(page, { type: 'move', heroId: 'kael', to: { x: to[0], y: to[1] } } as never);
  };
  await step([14, 17], [15, 16], 'bronze_key');
  await page.getByTestId('go-on').click({ timeout: 150_000 }); // the ford's own ending is read first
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
    for (const [hero, cls] of Object.entries({ kael: 'bastion', sylra: 'watcher', eldric: 'sealwright', maelis: 'lightwarden' })) {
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
  expect((await prog(page)).party.kael.cls).toBe('bastion');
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
  await skipChapter(page);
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

// SIMULATED: how the party got to the crypt. What happens inside is done on the board.
async function atCrypt(page: Page, flags: string[]) {
  await fastSettings(page);
  await page.goto('/');
  await openBook(page);
  await skipChapter(page);
  await page.evaluate((f) => { const s = (window as any).__aothBook.service, b = s.prog(); s.save({ ...b, rev: b.rev + 1, flags: [...b.flags, ...f] }); }, flags);
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);
  await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await pages(page).getByTestId('book-play').click();
  await idle(page);
}

test('retirarse de la cripta por la escalera cierra la misión y el cuento lo cuenta en su propia página', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors = problems(page);
  await atCrypt(page, ['plan_relief', 'stair_scouted']);
  const s = (await view(page))!;
  expect([s.scouted, s.units['e1_hollow_guard']!.still, s.units['e1_hollow_guard']!.awake]).toEqual([['hall'], true, false]);
  await expect(page.getByTestId('withdraw')).toHaveCount(0);
  for (const [i, h] of Object.keys((await prog(page)).party).entries()) {
    await page.getByTestId(`party-${h}`).click();
    const u = (await view(page))!.units[h]!;
    await page.evaluate((c) => (window as any).__aoth.game.send(c), { type: 'move', heroId: h, to: { x: u.x, y: 16 } });
    await expect.poll(async () => (await view(page))!.units[h]!.y).toBe(16);
    await idle(page);
    if (i < 3) await page.evaluate((c) => (window as any).__aoth.game.send(c), { type: 'endActivation', heroId: h });
    await idle(page);
  }
  await page.getByTestId('withdraw').click();
  await page.getByTestId('confirm-withdraw').click();
  await expect(page.getByTestId('results')).toContainText('Nadie os persigue');
  await page.getByTestId('back-to-book').click();
  const after = await prog(page);
  expect([after.scene, after.results['crypt'], after.reports['crypt']!.withdrew, after.run ?? null]).toEqual(['c1_retreat', 'hollow', true, null]);
  await page.getByTestId('book-open').click();
  await expect(pages(page).getByTestId('scene')).toHaveAttribute('data-scene', 'c1_retreat');
  expect((await readUntil(page, (b) => b.phase === 'camp')).journal.flatMap((j) => (j.kind === 'scene' ? [j.scene] : []))).toEqual(expect.arrayContaining(['c1_retreat', 'c1_lost_relief', 'c1_smoke']));
  expect(errors).toEqual([]);
});

test('«Dejad el nombre» se ofrece junto a Varkhul, una sola vez', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors = problems(page);
  await atCrypt(page, ['plan_relief']);
  await expect(page.getByTestId('leave-name')).toHaveCount(0);
  await page.evaluate(() => (window as any).__aoth.game.debug('skipToBoss'));
  await idle(page);
  // three steps away from him: one walks up
  const s = (await view(page))!, lord = Object.values(s.units).find((u) => u.defId === 'varkhul')!, map = getMap(s.mapId), hero = 'kael', u = s.units[hero]!;
  const to = reachableCells(s, map, u, computeReach(s, map, u, UNIT_DEFS[hero]!.movement)).find((c) => chebyshev(c, lord) === 1)!;
  await page.evaluate((c) => (window as any).__aoth.game.send(c), { type: 'move', heroId: hero, to });
  await expect.poll(async () => (await view(page))!.units[hero]!.x).toBe(to.x);
  await idle(page);
  await page.getByTestId(`party-${hero}`).click();
  await page.getByTestId('leave-name').click();
  await expect.poll(async () => (await view(page))!.flags['relief']).toBeUndefined();
  await idle(page);
  await expect(page.getByTestId('leave-name')).toHaveCount(0);
  await expect(page.getByText(/Venimos al relevo/).first()).toBeAttached();
  expect(errors).toEqual([]);
});

// SIMULATED: silent recordings stand in for the voices, which do not exist yet.
test('una línea con grabación propia se oye, y lleva a la siguiente', async ({ page }) => {
  const wav = Buffer.alloc(44 + 16000); // 1 s, 8 kHz, 16 bits
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + 16000, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(16000, 40);
  const beats = ASHES_BOOK.scenes['c1_lead']!.beats, cues = Object.fromEntries([0, 1, 3].map((i) => [beats[i]!.id!, { id: beats[i]!.id, lang: 'es', hash: narrationHash([beats[i]!]), profile: 'test', status: 'final', version: 1,
    src: 'take.wav', duration: 1, beats: [[0, 1]], direction: { kind: 'narrative-scene', mood: 'intimate', rate: 1, pause: 100, trigger: 'enter' }, engine: 'test' }]));
  await page.route('**/narration/ashes/es/manifest.json', (r) => r.fulfill({ json: { book: ASHES_BOOK.id, lang: 'es', cues } }));
  await page.route('**/narration/ashes/es/take.wav', (r) => r.fulfill({ body: wav, contentType: 'audio/wav' }));
  await fastSettings(page);
  await page.goto('/');
  await openBook(page);
  await page.evaluate(() => {
    const n = (window as any).__aothNarration, said: string[] = ((window as any).__said = []), play = n.play.bind(n);
    n.play = (cue: any) => { said.push(`${cue.id} ${document.querySelectorAll('.pages .text p').length}`); play(cue); };
    const s = (window as any).__aothBook.service, b = s.prog();
    s.save({ ...b, rev: b.rev + 1, scene: 'c1_lead', journal: [...b.journal, { kind: 'scene', scene: 'c1_lead' }] });
  });
  const said = () => page.evaluate(() => (window as any).__said.map((x: string) => x.split(' ')[0]));
  // the third line has no recording: it is read in its own time, and the voice comes back with the fourth
  await expect.poll(said, { timeout: 20_000 }).toEqual(['c1_lead.01', 'c1_lead.02', 'c1_lead.04']);
  await expect(pages(page).locator('.text p')).toHaveCount(4);
  await pages(page).getByTestId('tell-all').click();
  await page.evaluate(() => { (window as any).__said.length = 0; });
  await pages(page).getByTestId('replay').click();
  await expect.poll(said, { timeout: 20_000 }).toEqual(['c1_lead.01', 'c1_lead.02', 'c1_lead.04']);
});

test('una escaramuza jugada de verdad desde su página: sin clase, sin premios, y el cuento sigue según cómo fue', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await fastSettings(page);
  await seeded(page);
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  const before = await readUntil(page, (b) => b.scene === 'c1_e1', { c1_ridge: 'run' });
  await pages(page).getByTestId('tell-all').click({ timeout: 2000 }).catch(() => {});
  await expect(pages(page).getByTestId('book-play')).toHaveText(/Empezar el combate/);
  await expect(pages(page).locator('[data-testid^=class-], [data-testid=book-next]')).toHaveCount(0);
  await pages(page).getByTestId('book-play').click();
  await idle(page);
  expect((await view(page))!.mapId).toBe('c1_e1');
  const { state, commands } = await playUntilOver([page], () => page, page, 600);
  console.log(`[libro] c1_e1 jugada: ${state.phase}, rondas=${state.round}, comandos=${commands}`);
  await page.getByTestId('back-to-book').click({ timeout: 60_000 });
  const after = await prog(page);
  expect(after.scene).toBe(state.phase === 'victory' ? 'c1_ridge_won' : 'c1_ridge_lost');
  expect([after.phase, after.xp, after.purse, after.run ?? null]).toEqual([before.phase, before.xp, before.purse, null]);
  await page.getByTestId('book-open').click(); // it was left closed on the table, as after any mission
  expect((await readUntil(page, (b) => b.scene === 'c1_gate')).results).toEqual(after.results);
  expect(errors).toEqual([]);
});

// SIMULATED: how the party got to this page, and its gold.
test('en una escena se compra, se equipa y se sigue leyendo; lo agotado no vuelve', async ({ page }) => {
  await fastSettings(page);
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  await page.evaluate(() => {
    const s = (window as any).__aothBook.service, b = s.prog();
    s.save({ ...b, rev: b.rev + 1, scene: 'c1_market', flags: ['market_saved'], purse: { gold: 200, xp: 0 }, journal: [...b.journal, { kind: 'scene', scene: 'c1_market' }] });
  });
  await expect(pages(page).getByTestId('scene')).toHaveAttribute('data-scene', 'c1_market');
  await expect(async () => {
    await pages(page).getByTestId('tell-all').click({ timeout: 500 }).catch(() => {});
    // a slow click can open the market and still time out
    if (!(await pages(page).getByRole('heading', { name: 'El mercado de noche' }).count())) await pages(page).getByTestId('book-shop').click({ timeout: 500 });
  }).toPass({ timeout: 15_000 });
  await expect(pages(page).getByRole('heading', { name: 'El mercado de noche' })).toBeVisible();
  await expect(pages(page).locator('[data-testid^=ware-]')).toHaveCount(5);
  // class gear waits for the class; a potion can be sold
  await pages(page).getByTestId('worn-kael-guard_blade').click();
  await expect(pages(page).getByTestId('sell-kael')).toHaveCount(0);
  await expect(async () => {
    if ((await prog(page)).purse.gold === 200) {
      if (!(await pages(page).getByTestId('buy-kael').count())) await pages(page).getByTestId('ware-reinforced_shield').click({ timeout: 1000 });
      await pages(page).getByTestId('buy-kael').click({ timeout: 1000 });
    }
    expect((await prog(page)).purse.gold).toBe(50);
  }).toPass({ timeout: 15_000 });
  await expect(pages(page).getByTestId('ware-reinforced_shield')).toHaveCount(0);
  await expect(async () => {
    if (!(await pages(page).getByTestId('equip-kael').count())) await pages(page).getByTestId('item-kael-reinforced_shield').click({ timeout: 1000 });
    await pages(page).getByTestId('equip-kael').click({ timeout: 1000 });
    expect((await prog(page)).party.kael.equipment.offhand).toBe('reinforced_shield');
  }).toPass({ timeout: 15_000 });
  // back to the story, and in again after a reload: the shield is still sold out
  await expect(async () => { await pages(page).getByTestId('book-next').click({ timeout: 1000 }); await expect(pages(page).getByTestId('scene')).toBeVisible({ timeout: 1500 }); }).toPass({ timeout: 15_000 });
  expect((await prog(page)).scene).toBe('c1_market');
  await page.reload();
  await openBook(page);
  await expect(async () => {
    await pages(page).getByTestId('tell-all').click({ timeout: 500 }).catch(() => {});
    // a slow click can open the market and still time out
    if (!(await pages(page).getByRole('heading', { name: 'El mercado de noche' }).count())) await pages(page).getByTestId('book-shop').click({ timeout: 500 });
  }).toPass({ timeout: 15_000 });
  await expect(pages(page).locator('[data-testid^=ware-]')).toHaveCount(4);
  await page.getByTestId('page-back').click();
  await expect(pages(page).getByTestId('book-shop')).toBeVisible();
  await readUntil(page, (b) => b.scene === 'c1_eve');
  expect(errors).toEqual([]);
});

// SIMULATED: only the results of the boards. Every page of the chapter is read with real clicks.
test('el Capítulo I se lee entero: del camino a la cripta y de la cripta al campamento', async ({ page }) => {
  await fastSettings(page);
  await seeded(page);
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  const day = { c1_hub: 'vigil', c1_vigil: 'promise', c1_hub_late: 'tower', c1_plan: 'relief' };
  // a page longer than the sheet follows its text: what comes of the decision is written in sight
  await readUntil(page, (b) => b.scene === 'c1_lead' && b.chosen === 'table', day);
  await expect(pages(page).getByText('Bien. Entonces vamos juntos hasta la puerta.')).toBeInViewport({ ratio: 0.9 });
  await expect(pages(page).getByText('Conozco ese dibujo.')).toHaveCount(0); // Nilo's line, and he is not in this party
  const bag = await readUntil(page, (b) => b.phase === 'map', day);
  expect(bag.flags).toEqual(expect.arrayContaining(['lead_shown', 'went_vigil', 'went_tower', 'plan_relief']));
  expect(bag.met).toEqual(expect.arrayContaining(['bastian', 'lope', 'jimena', 'candela', 'garran']));
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);
  await page.evaluate(() => (window as any).__aothBook.simulate('heroes'));
  await page.getByTestId('mark-now').click();
  const after = await readUntil(page, (b) => b.phase === 'camp');
  const told = after.journal.flatMap((j) => (j.kind === 'scene' ? [j.scene] : []));
  expect(told.slice(told.indexOf('crypt_won'))).toEqual(['crypt_won', 'c1_won_full', 'c1_won_relief', 'c1_anselmo', 'c1_noa_lamp', 'c1_dawn']);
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
  await skipChapter(page);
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
  await skipChapter(page);
  await readUntil(page, (b) => b.phase === 'map');
  await travel(page, 'crypt');
  await readUntil(page, (b) => b.phase === 'mission');
  await enlist(page);
  await page.evaluate(() => (window as any).__aothBook.simulate('heroes', ['iron_sword', 'enchanted_bow']));
  await page.getByTestId('mark-now').click();
  await readUntil(page, (b) => b.phase === 'camp', { night_watch: 'sylra' });

  // camp: every hero earned 1 XP; Kael buys a card of his specialization
  // a page that has just turned ignores clicks for a moment: retry until the step lands
  await expect(async () => {
    if ((await prog(page)).party.kael.skills?.length === 0) await pages(page).getByTestId('learn-kael-interception').click({ timeout: 1000 });
    expect((await prog(page)).party.kael.skills).toEqual(['interception']);
  }).toPass({ timeout: 15_000 });
  await expect(pages(page).getByTestId('learn-kael-firm_footing')).toBeDisabled(); // no XP left
  await readUntil(page, (b) => b.phase === 'shop', { night_watch: 'sylra' });

  // market: the loot became 125 gold, plus the Crypt's prize of 25 per hero; buy the cheapest card laid out, then resell Kael's shield
  let b = await prog(page);
  expect(b.purse.gold).toBe(225);
  await expect(page.locator('.leaf, .inked')).toHaveCount(0);
  await page.screenshot({ path: 'docs/evidencias/13-mercado.jpg', quality: 80 });
  // the five longest cards of the act still fit on the page
  const over = await page.evaluate(async (long) => {
    const s = (window as any).__aothBook.service, was = structuredClone(s.prog());
    s.save({ ...was, market: { ...was.market, shown: long } });
    await new Promise((r) => setTimeout(r, 300));
    const stall = document.querySelector('.pages .stall')!.getBoundingClientRect(), most = Math.max(...[...document.querySelectorAll('.pages .stall li')].map((x) => x.getBoundingClientRect().bottom));
    s.save(was);
    return Math.round(most - stall.bottom);
  }, Object.values(ITEMS).filter((i) => i.market === 1).sort((x, y) => (y.name + y.description).length - (x.name + x.description).length).slice(0, 5).map((i) => i.id));
  expect(over).toBeLessThanOrEqual(1);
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
  await skipChapter(page);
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

/** SIMULATED: opens the book on this scene, whatever happened before, with the page told up to a line. */
async function turnTo(p: Page, scene: string, lines?: number) {
  await p.evaluate((id) => { const s = (window as any).__aothBook.service, b = s.prog(); s.save({ ...b, rev: b.rev + 1, scene: id, chosen: undefined, journal: [...b.journal, { kind: 'scene', scene: id }] }); }, scene);
  await expect(pages(p).getByTestId('scene')).toHaveAttribute('data-scene', scene);
  await expect(p.locator('.leaf, .inked')).toHaveCount(0);
  await p.evaluate((n) => { const c = (window as any).ng.getComponent(document.querySelector('.pages aoth-scene-page')); c.paused.set(true); c.count.set(n ?? c.beats().length); }, lines);
}
/** What the page has asked the sound for: these are private, and there is nothing else to look at. */
const sound = (p: Page) => p.evaluate(() => { const a = (window as any).ng.getComponent(document.querySelector('.pages aoth-scene-page')).desk.audio; return [a.scene, a.musicMood]; });

test('la página puesta en escena: dos retratos, planos, zonas, plano de Brasal, el Hueco y lo escondido', async ({ page }) => {
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  const plane = pages(page).locator('.picture:not(.over) .plane');

  await turnTo(page, 'c1_lead', 7); // Maelis speaks and somebody listens
  const cast = pages(page).getByTestId('cast').locator('img');
  await expect(cast).toHaveCount(2);
  await expect(pages(page).locator('.cast .speaks')).toHaveAttribute('data-who', 'maelis');
  await expect(pages(page).locator('.cast .listens')).toHaveCount(1);
  expect(await sound(page)).toEqual(['water', 'watch']);
  const first = await plane.evaluate((e) => getComputedStyle(e).transform);
  await turnTo(page, 'c1_lead', 9); // the lead is thrown: closer, and everything else falls to black
  await expect(pages(page).locator('.picture:not(.over)')).toHaveAttribute('data-light', 'black');
  await expect.poll(() => plane.evaluate((e) => getComputedStyle(e).transform)).not.toBe(first);

  // the zone of a choice, with the pointer and with the keyboard
  await turnTo(page, 'c1_fork');
  await pages(page).getByTestId('choose-ridge').hover();
  await expect(pages(page).locator('.zone.on')).toHaveAttribute('data-zone', 'ridge');
  await pages(page).getByTestId('choose-wheel').focus();
  await expect(pages(page).locator('.zone.on')).toHaveAttribute('data-zone', 'wheel');

  // the square goes quiet, and it is written down
  await turnTo(page, 'c1_gate', 3);
  await expect(pages(page).locator('.sound')).toHaveCount(0);
  expect((await sound(page))[0]).toBe('market');
  await turnTo(page, 'c1_gate', 4);
  await expect(pages(page).locator('.sound')).toHaveText('(Silencio)');
  await expect.poll(async () => (await sound(page))[0]).toBeNull();
  await turnTo(page, 'c1_gate');
  await expect.poll(async () => (await sound(page))[0]).toBe('market');

  // something hidden: reached with Tab, told in words, and it gives nothing
  const before = await prog(page), find = pages(page).getByTestId('find');
  await pages(page).focus();
  await page.keyboard.press('Tab');
  await expect(find).toBeFocused();
  await expect(find).toHaveAccessibleName('El sol tallado en la fuente');
  await page.keyboard.press('Enter');
  await expect(pages(page).locator('.slip')).toHaveText('Tiene el centro gastado. De dedos.');
  expect(await prog(page)).toEqual(before);

  // the Hollow has no name and no face, and writes like whoever said it first
  await turnTo(page, 'c1_supper', 1);
  const hand = (l: string) => pages(page).locator(l).first().evaluate((e) => { const c = getComputedStyle(e); return [c.fontFamily, c.fontStyle]; });
  const bastian = await hand('.line');
  await turnTo(page, 'c1_voice_promise', 2);
  await expect(pages(page).locator('.hollow')).toHaveText('Siéntense, por favor. Han venido de muy lejos.');
  expect(await hand('.hollow')).toEqual(bastian);
  await expect(pages(page).locator('.who')).toHaveCount(0);

  // the plan of the town: the signals are the buttons, and choosing on it is choosing
  await turnTo(page, 'c1_hub');
  await expect(pages(page).locator('.signal:not(.spent)')).toHaveCount(3);
  await pages(page).getByTestId('choose-vigil').focus();
  await expect(pages(page).locator('.signal.on text')).toHaveText('Cereros');
  await pages(page).locator('aoth-town-plan svg').evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished))); // what is not drawn yet cannot be touched
  await pages(page).locator('.signal', { hasText: 'La torre' }).locator('.flame').click({ force: true, timeout: 5000 }); // it flickers: never "stable"
  await expect.poll(async () => (await prog(page)).scene).toBe('c1_tower');
  expect(errors).toEqual([]);
});

test('la apertura se enciende una vez, la tinta lleva a la ruta elegida y el tablero sale de la página rasgada', async ({ page }) => {
  const errors = problems(page);
  await page.goto('/');
  await openBook(page);
  await expect(page.locator('.leaf')).toHaveCount(0);
  await turnTo(page, 'c1_lead');
  const dark = pages(page).getByTestId('opening');
  await expect(dark).toHaveCount(1);
  await dark.evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  await page.getByTestId('mark-map').click();
  await expect(page.locator('.leaf')).toHaveCount(0);
  await page.getByTestId('mark-now').click(); // the same page again: it is already lit
  await expect(pages(page).getByTestId('scene')).toHaveAttribute('data-scene', 'c1_lead');
  await expect(dark).toHaveCount(0);

  await turnTo(page, 'c1_lost_seal', 5); // asked for while the sheet is still falling: it waits, and it lands too. The blast: nothing on the paper for a second
  await expect(page.locator('.pages aoth-scene-page')).toHaveClass(/blank/);

  await turnTo(page, 'c1_hub');
  await page.waitForTimeout(400); // a page just turned ignores the first 350 ms
  await pages(page).getByTestId('choose-tower').click();
  await expect(page.locator('.inked')).toHaveCount(1);
  await expect(page.locator('.leaf')).toHaveCount(0);
  expect(parseFloat(await page.locator('.inked').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--at')))).toBeCloseTo(29, 0); // the tower, on the plan
  await expect(page.locator('.inked')).toHaveCount(0);
  await expect(pages(page).getByTestId('scene')).toHaveAttribute('data-scene', 'c1_tower');

  await turnTo(page, 'c1_e1');
  await page.waitForTimeout(400);
  await pages(page).getByTestId('book-play').dblclick(); // twice in a hurry: it goes down once
  await expect(page.locator('.torn')).toHaveCount(1);
  await page.waitForFunction(() => !!(window as any).__aoth?.game, undefined, { timeout: 30_000 });
  await expect(page.locator('aoth-book')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('móvil apaisado', () => {
  test.use({ viewport: { width: 844, height: 390 } });
  test('el libro entero cabe en la pantalla y todo se puede pulsar', async ({ page }) => {
    await page.goto('/');
    await openBook(page);
    /** Buttons of the page cut off by the screen, once each has been scrolled to inside the page. */
    const lost = () => page.evaluate(() => {
      const desktop = document.querySelector('.desktop')!, out = [desktop.scrollHeight - desktop.clientHeight > 1 && 'la mesa se desplaza'];
      for (const b of document.querySelectorAll<HTMLElement>('.pages button:not(.find), .marks button, .pages select')) {
        b.scrollIntoView({ block: 'nearest' });
        const r = b.getBoundingClientRect();
        if (r.width && (r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1)) out.push(b.dataset['testid'] ?? b.textContent);
      }
      return out.filter(Boolean);
    });
    for (const id of ['c1_lead', 'c1_fork', 'c1_hub', 'c1_gate', 'c1_market', 'c1_supper', 'crypt', 'act1']) {
      await turnTo(page, id);
      expect(await lost(), id).toEqual([]);
      expect(await pages(page).locator('.text p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), id).toBeGreaterThanOrEqual(10.9);
    }
    await turnTo(page, 'c1_market');
    await page.waitForTimeout(400);
    await pages(page).getByTestId('book-shop').click();
    await expect(page.locator('.leaf')).toHaveCount(0);
    expect(await lost(), 'la tienda').toEqual([]);
  });
});

test('la puesta en escena respeta el movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await openBook(page);
  await turnTo(page, 'c1_lead');
  await expect(pages(page).getByTestId('opening')).toHaveCount(0);
  await turnTo(page, 'c1_dawn'); // seven blows, and the page does not shake
  await expect(page.locator('.pages aoth-scene-page')).toHaveClass(/calm/);
  await expect(page.locator('.pages aoth-scene-page')).not.toHaveClass(/tremble/);
  const plane = pages(page).locator('.picture:not(.over) .plane');
  expect(await plane.evaluate((e) => [parseFloat(getComputedStyle(e).transitionDuration) < .001, getComputedStyle(e).getPropertyValue('--z')])).toEqual([true, '1']);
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
  await skipChapter(page);
  for (let i = 0; i < 12 && (await prog(page)).phase !== 'map'; i++) { await page.waitForTimeout(450); await page.keyboard.press('ArrowRight'); }
  expect((await prog(page)).phase).toBe('map');
  await page.waitForTimeout(400); // a page just turned ignores the first 350 ms
  await expect(pages(page).getByTestId('go-crypt')).toBeVisible();
  const reach = async (to: string, within: number) => {
    for (let i = 0; i < within && !(await page.evaluate((t) => document.activeElement?.getAttribute('data-testid') === t, to)); i++) await page.keyboard.press('Tab');
    await expect(pages(page).getByTestId(to)).toBeFocused();
  };
  const card = pages(page).getByTestId('route-card');
  await reach('go-crypt', 25);
  await page.keyboard.press('Enter');
  await expect(card).toBeFocused(); // the note takes the focus, and gives it back to the place when it is put away
  await page.keyboard.press('Escape');
  await expect(pages(page).getByTestId('go-crypt')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(card).toBeFocused();
  await reach('set-out', 4);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await prog(page)).target).toBe('crypt');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('book-open')).toBeVisible();
  expect(errors).toEqual([]);
});
