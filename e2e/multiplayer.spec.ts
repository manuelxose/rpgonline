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
    await expect(p4.getByTestId('board')).toBeVisible();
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
