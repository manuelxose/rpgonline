import { expect } from '@playwright/test';
import { applyCommand, createEpicGame, redactState, reliefStatus, rescueGold, type GameState, type HeroId } from '../packages/game-core/src/index';
import { fastSettings, idle, nextCommand, playUntilOver, test, view } from './helpers';

// Whole games of «El acólito de Saradyn» through the real client, with no debug shortcuts: every command goes through the
// board, and after each one the mission strip and the place of every figure are held against the rules.
const isOver = (s: GameState) => s.phase === 'victory' || s.phase === 'defeat';

/** What a position comes down to: whose turn, the raid, the lifted, and where everyone stands and how hurt. */
const position = (s: GameState) => JSON.stringify([s.round, s.activeHeroId ?? '', s.clock!.progress, s.rescuedIds ?? [], Object.values(s.units).filter((u) => !u.dead).map((u) => `${u.id}@${u.x},${u.y}:${u.hp}`).sort()]);

/** The same game without a screen, and the position and command of every step. */
function rehearse(seed: number, heroes: HeroId[]): { end: GameState; steps: { at: string; cmd: string }[] } {
  const steps: { at: string; cmd: string }[] = [];
  let s = createEpicGame('basic', { seed, owners: Object.fromEntries(heroes.map((h) => [h, 'local'])), mapId: 'saradyn_escort', heroes });
  for (let n = 0; !isOver(s) && n < 900; n++) {
    const { acting, cmd } = nextCommand(redactState(s, { debug: true }));
    steps.push({ at: position(s), cmd: JSON.stringify(cmd) });
    let r = applyCommand(s, 'local', cmd);
    if (!r.ok && acting) r = applyCommand(s, 'local', { type: 'endActivation', heroId: acting });
    if (!r.ok) throw new Error(`refused: ${JSON.stringify(cmd)}`);
    s = r.state;
  }
  return { end: s, steps };
}

for (const { heroes, end } of [
  { heroes: ['kael', 'maelis'], end: 'defeat' },
  { heroes: ['kael', 'sylra', 'maelis'], end: 'victory' },
  { heroes: ['kael', 'sylra', 'eldric', 'maelis'], end: 'victory' },
] as { heroes: HeroId[]; end: 'victory' | 'defeat' }[]) {
  test(`la caravana, entera, con ${heroes.length} héroes: ${end === 'victory' ? 'victoria' : 'derrota por saqueo'}`, async ({ page }) => {
    // the first seed that ends so, with somebody lifted and the wagons touched: every rule of the mission gets its turn
    let seed = 0, planned: GameState, steps: { at: string; cmd: string }[];
    do ({ end: planned, steps } = rehearse(++seed, heroes)); while (seed < 80 && !(planned.phase === end && planned.rescuedIds?.length && planned.clock!.progress > 0));
    expect(planned.phase, `a ${end} within 80 seeds`).toBe(end);

    await fastSettings(page);
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.getByTestId('new-game').click();
    await page.waitForFunction(() => (window as any).__aoth?.game?.board);
    await page.evaluate(([seed, heroes]) => (window as any).__aoth.game.session.startLocal(seed, 'saradyn_escort', 'basic', heroes), [seed, heroes] as const);
    await page.getByTestId('mission-intro-skip').click();
    await idle(page);
    expect((await view(page))!.mapId).toBe('saradyn_escort');
    await page.waitForFunction(() => (window as any).__aoth.game.board.escort?.actor.root.visible); // the first picture after the film brings him in with his hero

    let step = 0;
    const shots = new Set<string>();
    const shot = async (name: string, now: boolean) => { if (!now || shots.has(name)) return; shots.add(name); await page.screenshot({ path: `test-results/escort/${heroes.length}-${name}.jpg`, quality: 85, type: 'jpeg' }); };
    const { state, commands } = await playUntilOver([page], () => page, page, 300, async (s) => {
      expect(position(s), `step ${step}, after ${steps[step - 1]?.cmd}`).toBe(steps[step]?.at); step++; // the screen plays the very game the rules played
      const r = reliefStatus(s)!;
      await expect(page.getByTestId('relief-raid')).toContainText(`${r.raid.progress}/7`);
      await expect(page.getByTestId('relief-wounded')).toContainText(`${r.rescued.length}/${heroes.length}`);
      await expect(page.getByTestId('relief-beasts')).toContainText(`${r.beasts.left}/${r.beasts.total}`);
      const astray = await page.evaluate(() => {
        const { board, view } = (window as any).__aoth.game, s = view(), out: string[] = [];
        for (const u of Object.values(s.units) as any[]) {
          const v = board.units.get(u.id), p = v?.mini.root.position;
          if (u.dead || u.hidden || u.tail) continue;
          if (!p) out.push(`${u.id}: no figure`);
          else if (Math.hypot(p.x - u.x - 0.5, p.z - u.y - 0.5) > 0.05) out.push(`${u.id}: on ${p.x.toFixed(1)},${p.z.toFixed(1)}, belongs on ${u.x},${u.y}`);
        }
        const lead = (Object.values(s.units) as any[]).find((u) => u.inventory.includes('ward_token')), a = board.escort?.actor.root;
        if (lead && !a?.visible) out.push('no acolyte beside the escort');
        return out;
      });
      expect(astray).toEqual([]);
      await shot('1-inicio', true);
      await shot('2-herido', r.rescued.length > 0);
      await shot('3-saqueo', r.raid.held);
      await shot('4-bestia', r.beasts.left < r.beasts.total);
      await shot('5-ronda-3', s.round >= 3);
    });
    await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('results')).toContainText(end === 'victory' ? 'el camino queda libre' : 'La caravana ha quedado vacía');
    const lifted = state.rescuedIds?.length ?? 0;
    await expect(page.getByTestId('results-relief')).toHaveText(`Heridos recogidos: ${lifted} de ${heroes.length} · Oro por ellos: ${rescueGold(end === 'victory' ? 'heroes' : 'hollow', lifted)}`);
    await shot('6-final', true);
    console.log(`[caravana] ${heroes.length} héroes, semilla ${seed}: ${state.phase}, ronda ${state.round}, saqueo ${state.clock!.progress}/7, heridos ${state.rescuedIds?.length ?? 0}, órdenes ${commands}`);
    expect([state.phase, state.round, state.clock!.progress, state.rescuedIds]).toEqual([planned.phase, planned.round, planned.clock!.progress, planned.rescuedIds]);
    expect(errors).toEqual([]);
  });
}
