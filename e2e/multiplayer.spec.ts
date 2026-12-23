import { expect, type Browser, type Page } from '@playwright/test';
import { expectSameRevision, fastSettings, idle, liveBoss, playUntilOver, send, view, skipIntro, test } from './helpers';

const HEROES = ['kael', 'sylra', 'eldric', 'maelis'] as const;
const NICKS = ['Ana', 'Bruno', 'Carla', 'Darío'];
const shots = 'docs/evidencias';

async function newPlayer(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } }); // independent storage/session
  await skipIntro(ctx);
  const page = await ctx.newPage();
  await fastSettings(page);
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  return page;
}

test('4 jugadores: sala privada → partida sincronizada → reconexión → victoria → revancha', async ({ browser }) => {
  const players: Page[] = [];
  let code = '';

  await test.step('1. Cuatro navegadores independientes abren el menú', async () => {
    for (let i = 0; i < 4; i++) players.push(await newPlayer(browser));
    await Promise.all(players.map((p) => p.goto('/')));
    for (const p of players) await expect(p.getByTestId('create-room')).toBeVisible();
  });
  const [host, p2, p3, p4] = players as [Page, Page, Page, Page];
  const owner = (h: string) => players[HEROES.indexOf(h as (typeof HEROES)[number])]!;

  await test.step('2. El anfitrión crea una sala privada', async () => {
    await host.getByTestId('create-room').click();
    await host.getByTestId('nickname').fill(NICKS[0]!);
    await host.getByTestId('submit-room').click();
    await expect(host.getByTestId('lobby-code')).toHaveText(/^[A-Z0-9]{4,6}$/);
    code = (await host.getByTestId('lobby-code').textContent())!.trim();
  });

  await test.step('3. Jugador 2 se une con el código', async () => {
    await p2.getByTestId('join-room').click();
    await p2.getByTestId('nickname').fill(NICKS[1]!);
    await p2.getByTestId('room-code').fill(code);
    await p2.getByTestId('submit-room').click();
    await expect(p2.getByTestId('lobby-code')).toHaveText(code);
  });

  await test.step('4. Jugador 3 se une con el enlace de invitación', async () => {
    await p3.goto(`/?sala=${code}`);
    await expect(p3.getByTestId('room-code')).toHaveValue(code);
    await p3.getByTestId('nickname').fill(NICKS[2]!);
    await p3.getByTestId('submit-room').click();
    await expect(p3.getByTestId('lobby-code')).toHaveText(code);
  });

  await test.step('5. Jugador 4 se une y todos ven a los 4 jugadores', async () => {
    await p4.getByTestId('join-room').click();
    await p4.getByTestId('nickname').fill(NICKS[3]!);
    await p4.getByTestId('room-code').fill(code);
    await p4.getByTestId('submit-room').click();
    for (const p of players) await expect(p.getByTestId('lobby-player')).toHaveCount(4);
  });

  await test.step('6. Cada jugador elige un héroe distinto', async () => {
    for (let i = 0; i < 4; i++) await players[i]!.getByTestId(`claim-${HEROES[i]}`).click();
    for (const p of players) for (let i = 0; i < 4; i++) await expect(p.getByTestId(`hero-${HEROES[i]}`)).toContainText(NICKS[i]!);
  });

  await test.step('7. Inicio bloqueado hasta que todos están listos', async () => {
    // the host is implicitly ready; the three guests must confirm
    await expect(host.getByTestId('start')).toBeDisabled();
    for (const p of [p2, p3]) await p.getByTestId('ready').click();
    await expect(host.getByTestId('start')).toBeDisabled();
    await p4.getByTestId('ready').click();
    await expect(host.getByTestId('start')).toBeEnabled();
    await host.screenshot({ path: `${shots}/01-sala-4-jugadores.png` });
  });

  await test.step('8. El anfitrión inicia: los 4 ven el tablero en la ronda 1', async () => {
    await host.getByTestId('start').click();
    for (const p of players) { await expect(p.getByTestId('board')).toBeVisible(); await expect(p.getByTestId('round')).toContainText('1'); await idle(p); }
    await expectSameRevision(players);
  });

  await test.step('9. Propiedad: un jugador no puede mover el héroe de otro', async () => {
    const before = (await view(p2))!;
    const kael = before.units['kael']!;
    await send(p2, { type: 'move', heroId: 'kael', to: { x: kael.x, y: kael.y - 1 } });
    await expect(p2.getByTestId('toast')).toBeVisible();
    await p2.waitForTimeout(500);
    expect((await view(p2))!.units['kael']).toMatchObject({ x: kael.x, y: kael.y });
    expect((await view(p2))!.revision).toBe(before.revision);
  });

  await test.step('10. El anfitrión mueve a Kael y todos lo ven moverse', async () => {
    const cells: { x: number; y: number }[] = await host.evaluate(() => (window as any).__aoth.game.reachCells());
    const k = (await view(host))!.units['kael']!;
    const to = cells.sort((a, b) => Math.hypot(b.x - k.x, b.y - k.y) - Math.hypot(a.x - k.x, a.y - k.y))[0]!;
    await host.evaluate((c) => (window as any).__aoth.game.onCellClick(c, 0), to);
    for (const p of players) await expect.poll(async () => { const u = (await view(p))!.units['kael']!; return `${u.x},${u.y}`; }).toBe(`${to.x},${to.y}`);
    for (const p of players) await idle(p);
    await host.screenshot({ path: `${shots}/02-partida-anfitrion.png` });
    await p3.screenshot({ path: `${shots}/03-partida-jugador3.png` });
  });

  await test.step('11. Estado y revisión idénticos en los 4 clientes', async () => {
    await expectSameRevision(players);
    const a = JSON.stringify((await view(host))!.units), b = JSON.stringify((await view(p4))!.units);
    expect(b).toBe(a);
  });

  await test.step('12. Desconexión y reconexión del jugador 4 (recarga del navegador)', async () => {
    const rev = (await view(host))!.revision;
    await p4.reload();
    await expect(p4.getByTestId('continue')).toBeEnabled();
    await p4.getByTestId('continue').click();
    await expect(p4.getByTestId('board')).toBeVisible({ timeout: 90_000 }); // its materials are compiled again while three other boards hold the GPU
    await idle(p4);
    expect((await view(p4))!.revision).toBeGreaterThanOrEqual(rev);
    await expect(p4.getByTestId('party-maelis')).toHaveClass(/mine/);
  });

  await test.step('13. Cada jugador termina su activación y se resuelve la ronda enemiga', async () => {
    for (let i = 0; i < 4; i++) {
      const p = players[i]!;
      await idle(p);
      await p.getByTestId('end-activation').click();
      await p.getByTestId('confirm-end').click();
      // the last activation closes the hero phase automatically (enemy + environment phases follow)
      await expect.poll(async () => { const s = (await view(p))!; return s.round > 1 || s.units[HEROES[i]]!.activated; }).toBe(true);
    }
    for (const p of players) await expect(p.getByTestId('round')).toContainText('2', { timeout: 60_000 });
    await expectSameRevision(players);
  });

  await test.step('14. Combate con dados físicos: Sylra dispara a Varkhul', async () => {
    await host.getByTestId('debug-toggle').click();
    await host.getByTestId('dbg-skip').click();
    await host.getByTestId('debug-toggle').click();
    for (const p of players) await idle(p, 120_000);
    const boss = liveBoss((await view(p2))!)!;
    expect(boss).toBeTruthy();
    const hpBefore = boss.hp;
    const logBefore = (await view(p2))!.log.length;
    await p2.getByTestId('ab-precise_shot').click();
    await p2.evaluate((c) => (window as any).__aoth.game.onCellClick(c, 0), { x: boss.x, y: boss.y });
    await expect(p2.getByTestId('breakdown')).toBeVisible({ timeout: 30_000 });
    await p2.screenshot({ path: `${shots}/04-combate-dados.png` });
    for (const p of players) await idle(p);
    await expectSameRevision(players);
    const after = (await view(p3))!;
    expect(after.log.length).toBeGreaterThan(logBefore);
    expect(after.units[boss.id]!.hp).toBeLessThanOrEqual(hpBefore);
  });

  await test.step('15. Cada jugador juega su propio héroe hasta derrotar al jefe', async () => {
    await host.getByTestId('debug-toggle').click();
    await host.getByTestId('dbg-bosslow').click();
    await host.getByTestId('debug-toggle').click();
    const { state } = await playUntilOver(players, owner, host, 400);
    expect(state.phase).toBe('victory');
    for (const p of players) await expect(p.getByTestId('results')).toBeVisible({ timeout: 60_000 });
    await host.screenshot({ path: `${shots}/05-victoria.png` });
  });

  await test.step('16. Revancha y regreso a la sala', async () => {
    await host.getByTestId('play-again').click();
    for (const p of players) { await expect(p.getByTestId('results')).toBeHidden({ timeout: 30_000 }); await expect(p.getByTestId('round')).toContainText('1'); }
    await idle(host);
    await host.getByTestId('game-menu').click();
    await host.getByRole('button', { name: 'Volver a la sala' }).click();
    for (const p of players) await expect(p.getByTestId('lobby-code')).toHaveText(code, { timeout: 30_000 });
  });

  for (const p of players) await p.context().close();
});

test('2 jugadores en los archivos de Rellegar: bajan la escalinata, disparan entre alturas y cierran la ronda con el mismo estado', async ({ browser }) => {
  const [host, guest] = [await newPlayer(browser), await newPlayer(browser)], both = [host, guest];
  await Promise.all(both.map((p) => p.goto('/')));
  await host.getByTestId('create-room').click();
  await host.getByTestId('nickname').fill('Ana');
  await host.getByTestId('submit-room').click();
  await expect(host.getByTestId('lobby-code')).toHaveText(/^[A-Z0-9]{4,6}$/);
  await guest.getByTestId('join-room').click();
  await guest.getByTestId('nickname').fill('Bruno');
  await guest.getByTestId('room-code').fill((await host.getByTestId('lobby-code').textContent())!.trim());
  await guest.getByTestId('submit-room').click();
  for (const h of ['kael', 'eldric']) await host.getByTestId(`claim-${h}`).click();
  for (const h of ['sylra', 'maelis']) await guest.getByTestId(`claim-${h}`).click();
  await guest.getByTestId('ready').click();
  await expect(host.getByTestId('start')).toBeEnabled();
  await host.getByTestId('start').click();
  for (const p of both) await idle(p);
  // the lobby has no choice of map; a debug server takes one with a restart
  await host.evaluate(() => (window as any).__aoth.game.session.lobbyAction({ action: 'restart', seed: 7, mapId: 'rellegar_archives' }));
  for (const p of both) { await p.waitForFunction(() => (window as any).__aoth?.game?.board?.map.def.id === 'rellegar_archives' && (window as any).__aoth.game.board.vault, null, { timeout: 150_000 }); await idle(p); }
  await expectSameRevision(both);

  // two boards on one GPU can take a while to show what the server has already done
  const place = async (unitId: string, x: number, y: number) => {
    await send(host, { type: 'debug', op: 'place', unitId, cell: { x, y } } as never);
    for (const p of both) { await expect.poll(async () => { const u = (await view(p))!.units[unitId]; return u && [u.x, u.y].join(); }, { timeout: 150_000 }).toBe([x, y].join()); await idle(p); }
  };
  await place('kael', 8, 15);
  await send(host, { type: 'move', heroId: 'kael', to: { x: 8, y: 19 } });
  const height = (p: Page) => p.evaluate(() => (window as any).__aoth.game.board.units.get('kael').mini.root.position.y as number);
  const top = 3.5;
  for (const p of both) { await expect.poll(async () => (await view(p))!.units['kael']!.y, { timeout: 150_000 }).toBe(19); await idle(p); expect(await height(p)).toBeLessThan(top - 1.5); }
  await send(host, { type: 'endActivation', heroId: 'kael' } as never);
  for (const p of both) { await expect.poll(async () => (await view(p))!.units['kael']!.activated, { timeout: 150_000 }).toBe(true); await idle(p); }

  // the guest's archer, on the terrace, shoots at one of the enemies down on the quay
  await send(host, { type: 'debug', op: 'revealAll' } as never); // the server keeps to itself what is in the dark
  await expect.poll(async () => Object.values((await view(guest))!.units).some((u) => u.side === 'enemy' && !u.dead), { timeout: 150_000 }).toBe(true);
  for (const p of both) await idle(p);
  const foe = Object.values((await view(guest))!.units).find((u) => u.side === 'enemy' && !u.dead)!.id;
  await place('sylra', 11, 15); await place(foe, 10, 21);
  const log = (await view(guest))!.log.length;
  await send(guest, { type: 'ability', heroId: 'sylra', abilityId: 'precise_shot', target: { unitId: foe } } as never);
  await expect.poll(async () => (await view(guest))!.log.length, { timeout: 150_000 }).toBeGreaterThan(log);
  for (const p of both) await idle(p);
  await expectSameRevision(both);
  expect(await guest.evaluate(() => JSON.stringify((window as any).__aoth.game.view().units))).toBe(await host.evaluate(() => JSON.stringify((window as any).__aoth.game.view().units)));
  await guest.evaluate(async () => { const b = (window as any).__aoth.game.board; await new Promise((r) => setTimeout(r, 700)); b.focusOn({ x: 9, y: 18 }, true, 20); await new Promise((r) => setTimeout(r, 1200)); });
  await guest.screenshot({ path: `${shots}/rellegar/multijugador.jpg`, type: 'jpeg', quality: 88 });
  for (const p of both) await p.context().close();
});
