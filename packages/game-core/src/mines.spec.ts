// Las Minas del Lingote (MISIONES II-1a): the Vein Map, Tavia, the cave-ins, the powder charges and the blast.
import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, findPathAStar, getMap, HERO_IDS, type GameCommand, type GameState } from './index';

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
  return s;
};
const planChests = (s: GameState) => getMap(s.mapId).def.mission!.plan!.chests.map((c) => Object.values(s.objects).find((o) => o.x === c.x && o.y === c.y)!);

describe('Las Minas del Lingote', () => {
  it('one of the three foremen’s chests hides the Vein Map; taking it out by the exit wins the section with the charges close by', () => {
    let s = quiet('ingot_galleries');
    const chests = planChests(s);
    expect(chests.filter((o) => o.plan)).toHaveLength(1);
    const chest = chests.find((o) => o.plan)!;
    const side = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: chest.x + dx!, y: chest.y + dy! })).find((c) => getMap(s.mapId).terrainAt(c.x, c.y).walk)!;
    Object.assign(s.units.kael!, side);
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: chest.id });
    expect(s.units.kael!.inventory).toContain('vein_map');
    Object.assign(s.units.kael!, { x: 20, y: 10, ap: 2, move: 0 });
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 20, y: 11 } });
    expect(s.mapId).toBe('mother_vein');
    expect(s.objects.charge_0).toMatchObject({ x: 4, y: 1, state: 'loose' });
    expect(s.units.npc_tavia).toBeUndefined(); // Tavia stays in the galleries
  });

  it('if the Hollow wins the galleries, the charges wait in the far end of the cavern', () => {
    let s = quiet('ingot_galleries');
    s.clock!.progress = s.clock!.limit - 1;
    s = ok(s, { type: 'endRound' });
    expect(s.mapId).toBe('mother_vein');
    expect(s.objects.charge_0).toMatchObject({ x: 17, y: 10, state: 'loose' });
  });

  it('Tavia walks up to the party and reads the plan chest within 3 cells', () => {
    let s = quiet('ingot_galleries');
    const chest = planChests(s).find((o) => o.x === 8 && o.y === 3)!;
    Object.assign(s.units.npc_tavia!, { x: 6, y: 4 });
    Object.assign(s.units.kael!, { x: 6, y: 5 });
    s = ok(s, { type: 'endRound' });
    expect(s.objects[chest.id]!.known).toBe(true);
  });

  it('each Hollow turn the galleries cave in on the heroes’ way, never sealing it', () => {
    let s = quiet('ingot_galleries');
    s = ok(s, { type: 'endRound' });
    const fallen = Object.values(s.objects).filter((o) => o.kind === 'bramble' && o.state === 'fallen');
    expect(fallen).toHaveLength(1);
    const map = getMap(s.mapId);
    for (const c of planChests(s)) expect(findPathAStar(s, map, s.units.kael!, c, true)).toBeTruthy();
  });

  it('a charge is taken from beside it and set standing on a rune; the third one lights a three-round fuse', () => {
    let s = quiet('mother_vein');
    Object.assign(s.units.kael!, { x: 4, y: 2 });
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'charge_0' });
    expect(s.units.kael!.inventory).toContain('powder_charge');
    s.revealedAreas.push('vein');
    Object.assign(s.units.kael!, { x: 3, y: 5, ap: 2 }); // beside the rune at (3,6) is not enough
    expect(applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'socket_1' }, { debug: true }).ok).toBe(false);
    s.objects.socket_0!.state = 'set';
    s.objects.socket_2!.state = 'set';
    Object.assign(s.units.kael!, { x: 3, y: 6 });
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'socket_1' });
    expect(s.flags['blast']).toBe(s.round + 3);
    expect(s.clock).toBeUndefined();
  });

  it('when the fuse burns out, everyone north of the door wins; anyone left in the cavern loses', () => {
    const lit = () => {
      const s = quiet('mother_vein');
      for (const id of ['socket_0', 'socket_1', 'socket_2']) s.objects[id]!.state = 'set';
      delete s.clock;
      s.flags['blast'] = s.round;
      return s;
    };
    expect(ok(lit(), { type: 'endRound' }).phase).toBe('victory'); // the party starts on the landing
    const s = lit();
    Object.assign(s.units.eldric!, { x: 5, y: 6 });
    expect(ok(s, { type: 'endRound' }).phase).toBe('defeat');
    const gone = lit(), k = gone.units.eldric!; // a vanished hero counts where the token lies
    Object.assign(k, { hidden: { x: k.x, y: k.y }, x: -99, y: -99 });
    expect(ok(gone, { type: 'endRound' }).phase).toBe('victory');
  });
});
