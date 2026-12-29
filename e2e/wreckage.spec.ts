import { expect } from '@playwright/test';
import { applyCommand, createEpicGame, redactState, type GameState, type HeroId } from '../packages/game-core/src/index';
import { fastSettings, idle, nextCommand, playUntilOver, test, view } from './helpers';

// Whole games of «De entre los restos» through the real client, with no debug shortcuts: carriage, Eliza's flight, the lair, her call.
const isOver = (s: GameState) => s.phase === 'victory' || s.phase === 'defeat';
const ending = (s: GameState) => s.outcomes?.find((o) => o.startsWith('wreckage:'))?.split(':')[1];
const lady = (s: GameState) => Object.values(s.units).find((u) => u.defId === 'lady_eliza');

/** The same game without a screen. */
function rehearse(seed: number, heroes: HeroId[]): GameState {
  let s = createEpicGame('basic', { seed, owners: Object.fromEntries(heroes.map((h) => [h, 'local'])), mapId: 'wreckage', heroes });
  for (let n = 0; !isOver(s) && n < 1200; n++) {
    const { acting, cmd } = nextCommand(redactState(s, { debug: true }));
    let r = applyCommand(s, 'local', cmd);
    if (!r.ok && acting) r = applyCommand(s, 'local', { type: 'endActivation', heroId: acting });
    if (!r.ok) throw new Error(`refused: ${JSON.stringify(cmd)}`);
    s = r.state;
  }
  return s;
}

for (const { heroes, end, told } of [
  { heroes: ['kael', 'sylra', 'eldric', 'maelis'], end: 'unmasked', told: 'Esta vez sangra' },
  { heroes: ['kael', 'sylra', 'eldric'], end: 'overrun', told: 'La llamada tiene respuesta' },
] as { heroes: HeroId[]; end: string; told: string }[]) {
  test(`de entre los restos, entera, con ${heroes.length} héroes: ${end}`, async ({ page }) => {
    let seed = 0, planned: GameState;
    do planned = rehearse(++seed, heroes); while (seed < 40 && ending(planned) !== end);
    expect(ending(planned), `a game that ends in ${end} within 40 seeds`).toBe(end);

    await fastSettings(page);
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.getByTestId('new-game').click();
    await page.waitForFunction(() => (window as any).__aoth?.game?.board);
    await page.evaluate(([seed, heroes]) => (window as any).__aoth.game.session.startLocal(seed, 'wreckage', 'basic', heroes), [seed, heroes] as const);
    const shots = new Set<string>();
    const shot = async (name: string, now: boolean) => { if (!now || shots.has(name)) return; shots.add(name); await page.screenshot({ path: `test-results/restos/${heroes.length}-${name}.jpg`, quality: 85, type: 'jpeg' }); };
    await expect(page.getByTestId('mission-intro')).toContainText('De entre los restos');
    await idle(page); // the plate drifts by and leaves on its own

    const { state, commands } = await playUntilOver([page], () => page, page, 1200, async (s) => {
      const lair = !!s.fired?.includes('lair_opens'), eliza = lady(s);
      await expect(page.getByTestId('gauge-call')).toHaveAttribute('aria-valuenow', String(s.gauges!['call']!.n));
      if (!lair) expect(s.objects['gate_32_23']!.state).toBe('closed'); // nobody opens the hill before she is gone into it
      const astray = await page.evaluate(() => {
        const { board, view } = (window as any).__aoth.game, s = view(), out: string[] = [];
        for (const u of Object.values(s.units) as any[]) {
          const p = board.units.get(u.id)?.mini.root.position;
          if (p && !u.dead && !u.hidden && !u.tail && Math.hypot(p.x - u.x - 0.5, p.z - u.y - 0.5) > 0.05) out.push(`${u.id}: on ${p.x.toFixed(1)},${p.z.toFixed(1)}, belongs on ${u.x},${u.y}`);
        }
        return out;
      });
      expect(astray).toEqual([]);
      await shot('1-inicio', true);
      await shot('2-eliza', !lair && !!eliza && eliza.y < 36);
      await shot('3-cubil', lair);
      await shot('4-sala', lair && Object.values(s.units).some((u) => u.side === 'hero' && !u.dead && u.x > 32 && u.y < 31));
      await shot('5-abismo', !!s.fired?.includes('merick_again'));
      await shot('6-aviso', !!s.fired?.includes('call_near'));
    });
    await expect(page.getByTestId('results')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('results')).toContainText(told);
    await shot('7-final', true);
    console.log(`[restos] ${heroes.length} héroes, semilla ${seed}: ${ending(state)}, ronda ${state.round}, órdenes ${commands}`);
    expect([ending(state), state.round, state.gauges!['call']!.n]).toEqual([end, planned.round, planned.gauges!['call']!.n]);
    expect((await view(page))!.fired).toContain('lair_opens');
    expect(errors).toEqual([]);
  });
}
