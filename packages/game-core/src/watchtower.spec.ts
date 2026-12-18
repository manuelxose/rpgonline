// La Torre del Vigía (MISIONES II-3a): the wind on the outer stair, the climb, and the night held at the lantern.
import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, getMap, HERO_IDS, type GameCommand, type GameState } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** A section with every monster gone. */
const quiet = (mapId: string, seed = 4) => {
  const s = createGame({ seed, owners, mapId, act: 2 });
  for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
  s.revealedAreas = getMap(mapId).def.areas.map((a) => a.id);
  return s;
};
const pit = (s: GameState, x: number, y: number) => getMap(s.mapId).terrainAt(x, y).kind === 'pit';

describe('La Torre del Vigía', () => {
  it('at the start of a round the wind may throw a hero beside a pit into it; one away from the pits stays put', () => {
    let gusts = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let s = quiet('outer_stair', seed);
      Object.assign(s.units.kael!, { x: 2, y: 3 }); // beside the pit at (1,3)
      Object.assign(s.units.sylra!, { x: 7, y: 6 }); // no pit around
      s = ok(s, { type: 'endRound' });
      expect(s.units.sylra).toMatchObject({ x: 7, y: 6 });
      const k = s.units.kael!;
      if (pit(s, k.x, k.y)) { gusts++; expect(k.hp).toBe(12); } else expect(k).toMatchObject({ x: 2, y: 3 });
    }
    expect(gusts).toBeGreaterThan(0);
  });

  it('every standing hero at the top of the stair wins the section', () => {
    let s = quiet('outer_stair');
    Object.assign(s.units.kael!, { x: 5, y: 1 });
    Object.assign(s.units.sylra!, { x: 6, y: 1 });
    Object.assign(s.units.eldric!, { x: 7, y: 1 });
    Object.assign(s.units.maelis!, { x: 8, y: 3 });
    s = ok(s, { type: 'move', heroId: 'maelis', to: { x: 8, y: 1 } });
    expect(s.mapId).toBe('great_lantern');
    expect(s.units.npc_ennis).toMatchObject({ x: 8, y: 4, side: 'npc' });
    expect(Object.values(s.units).filter((u) => u.side === 'enemy')).toHaveLength(0);
  });

  it('nine rounds on the stair lose it, and at the lantern the Hollow plays before the heroes', () => {
    let s = quiet('outer_stair');
    s.clock!.progress = 8;
    s = ok(s, { type: 'endRound' });
    expect(s.mapId).toBe('great_lantern');
    expect(s.phase).toBe('heroes');
    expect(s.clock!.progress).toBe(1); // the lost turn went by
    expect(Object.values(s.units).filter((u) => u.side === 'enemy' && !u.dead).length).toBeGreaterThan(0);
  });

  it('a skin of oil is taken with an action and poured into the lantern, bringing the dawn one round closer', () => {
    let s = quiet('great_lantern');
    Object.assign(s.units.kael!, { x: 10, y: 4 });
    expect(applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'lantern' }).ok).toBe(false);
    Object.assign(s.units.kael!, { x: 8, y: 2 });
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'oil_0' });
    expect(s.units.kael!.inventory).toContain('lamp_oil');
    expect(s.objects['oil_0']).toBeUndefined();
    Object.assign(s.units.kael!, { x: 10, y: 4 });
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'lantern' });
    expect(s.units.kael!.inventory).not.toContain('lamp_oil');
    expect(s.clock!.progress).toBe(1);
  });

  it('the clock running out at the lantern is the dawn, and the heroes win', () => {
    let s = quiet('great_lantern');
    s.clock!.progress = 7;
    s = ok(s, { type: 'endRound' });
    expect(s.phase).toBe('victory');
  });

  it('if Ennis falls, the Hollow wins', () => {
    let s = quiet('great_lantern');
    s = ok(s, { type: 'endRound' }); // the first monsters climb in
    s.units.npc_ennis!.hp = 1;
    HERO_IDS.forEach((h, i) => Object.assign(s.units[h]!, { x: 11 + i, y: 9 })); // away from her
    const foe = Object.values(s.units).find((u) => u.side === 'enemy' && !u.dead)!;
    Object.assign(foe, { x: 8, y: 3 });
    for (let i = 0; i < 6 && s.phase === 'heroes'; i++) s = ok(s, { type: 'endRound' });
    expect(s.phase).toBe('defeat');
    expect(s.units.npc_ennis!.dead).toBe(true);
  });
});
