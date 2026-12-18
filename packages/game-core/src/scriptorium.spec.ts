// El Scriptorium Sumergido (MISIONES II-2a): the Tomes, the sluices and the backflow, the mirrors and Seradyn's Echo.
import { describe, expect, it } from 'vitest';
import { applyCommand, cellCost, createGame, getMap, HERO_IDS, redactState, type GameCommand, type GameState } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** A section with every monster gone but those asked for. */
const quiet = (mapId: string, keep: string[] = [], seed = 4) => {
  const s = createGame({ seed, owners, mapId, act: 2 });
  for (const u of Object.values(s.units)) if (u.side === 'enemy' && !keep.includes(u.defId)) u.dead = true;
  s.revealedAreas = getMap(mapId).def.areas.map((a) => a.id);
  return s;
};
const tome = (s: GameState, x: number, y: number) => Object.values(s.objects).find((o) => o.x === x && o.y === y)!;
const mirrors = (s: GameState) => Object.values(s.units).filter((u) => u.defId === 'echo_mirror');

describe('El Scriptorium Sumergido', () => {
  it('a Tome searched from the flooded water costs 1 fatigue; three Tomes win the section and break both false mirrors', () => {
    let s = quiet('drowned_archives');
    Object.assign(s.units.kael!, { x: 6, y: 2 }); // in the water beside the Tome at (7,2)
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: tome(s, 7, 2).id });
    expect(s.units.kael!.fatigue).toBe(1);
    expect(s.flags['tomes']).toBe(1);
    s = ok(s, { type: 'endActivation', heroId: 'kael' });
    Object.assign(s.units.sylra!, { x: 20, y: 1 });
    s = ok(s, { type: 'interact', heroId: 'sylra', objectId: tome(s, 20, 2).id });
    expect(s.units.sylra!.fatigue).toBe(0); // dry floor
    s = ok(s, { type: 'endActivation', heroId: 'sylra' });
    Object.assign(s.units.eldric!, { x: 6, y: 9 });
    s = ok(s, { type: 'interact', heroId: 'eldric', objectId: tome(s, 7, 9).id });
    expect(s.mapId).toBe('echo_chamber');
    expect(mirrors(s).filter((u) => u.dead)).toHaveLength(2);
    expect(mirrors(s).find((u) => !u.dead)!.trueMirror).toBe(true);
  });

  it('a section lost with one Tome found still breaks one false mirror', () => {
    let s = quiet('drowned_archives');
    Object.assign(s.units.sylra!, { x: 20, y: 1 });
    s = ok(s, { type: 'interact', heroId: 'sylra', objectId: tome(s, 20, 2).id });
    s.clock!.progress = s.clock!.limit - 1;
    s = ok(s, { type: 'endRound' });
    expect(s.mapId).toBe('echo_chamber');
    expect(mirrors(s).filter((u) => u.dead)).toHaveLength(1);
    expect(mirrors(s).find((u) => u.dead)!.trueMirror).toBeFalsy();
  });

  it('any lever drains the flooded wing, and pulling one again floods it', () => {
    let s = quiet('drowned_archives');
    const map = getMap('drowned_archives');
    expect(cellCost(s, map, 6, 5)).toBe(2);
    Object.assign(s.units.kael!, { x: 3, y: 5 });
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'lever_4_5' });
    expect(s.flags['drained']).toBe(true);
    expect(cellCost(s, map, 6, 5)).toBe(1);
    expect(s.objects.lever_18_5!.state).toBe('pulled'); // every lever shows the wing's state
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'lever_4_5' });
    expect(s.flags['drained']).toBe(false);
  });

  it('a drained wing floods back at the end of a Hollow turn unless the crimson die shows ♥', () => {
    let s = quiet('drowned_archives');
    let flooded = 0, held = 0;
    for (let i = 0; i < 60 && s.phase === 'heroes'; i++) { // the die is blank one time in six
      s.flags['drained'] = true;
      s.clock!.progress = 0;
      s = ok(s, { type: 'endRound' });
      if (s.flags['drained']) held++; else flooded++;
    }
    expect(flooded).toBeGreaterThan(0);
    expect(held).toBeGreaterThan(0);
  });

  it('Seradyn takes no damage while her true mirror stands; once it breaks she can be hurt', () => {
    let s = quiet('echo_chamber', ['seradyn_echo', 'echo_mirror']);
    const echo = Object.values(s.units).find((u) => u.defId === 'seradyn_echo')!;
    const strike = (st: GameState) => {
      st.units.kael!.ap = 2;
      st.units.kael!.cooldowns = {};
      return ok(st, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: echo.id } });
    };
    Object.assign(s.units.kael!, { x: echo.x, y: echo.y + 1 });
    for (let i = 0; i < 6; i++) s = strike(s);
    expect(s.units[echo.id]!.hp).toBe(s.units[echo.id]!.maxHp);
    for (const u of mirrors(s)) if (u.trueMirror) { u.hp = 0; u.dead = true; }
    for (let i = 0; i < 8 && s.units[echo.id]!.hp === s.units[echo.id]!.maxHp; i++) s = strike(s);
    expect(s.units[echo.id]!.hp).toBeLessThan(s.units[echo.id]!.maxHp);
  });

  it('which mirror holds Seradyn is secret to the players', () => {
    const s = createGame({ seed: 4, owners, mapId: 'echo_chamber', act: 2 });
    expect(mirrors(s).filter((u) => u.trueMirror)).toHaveLength(1);
    expect(Object.values(redactState(s).units).some((u) => u.trueMirror)).toBe(false);
  });
});
