// Lower levels (MapDef.roof): the cave under the crag of El acólito de Saradyn, reached behind the falls.
import { describe, expect, it } from 'vitest';
import { GameMap, HERO_IDS, applyCommand, createGame, findPathAStar, getMap, hasLineOfSight, levelGap, validateMapDef, type MapDef } from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));

describe('cave under the crag (Saradyn)', () => {
  const m = getMap('saradyn_isle');
  const fresh = () => {
    const s = createGame({ seed: 1, owners, mapId: 'saradyn_isle' });
    for (const u of Object.values(s.units)) if (u.side !== 'hero') u.dead = true; // an empty islet: only the terrain decides
    return s;
  };
  it('stacks the cave floor under walkable rock', () => {
    expect(m.hasRoof(6, 10)).toBe(true);
    expect(m.surfaces(6, 10)).toEqual([0, 1]);
    expect(m.surfaceLevel(6, 10, 0)).toBe(0);
    expect(m.surfaceLevel(6, 10, 1)).toBe(5);
    expect(m.underground(6, 10, 0)).toBe(true);
    expect(m.underground(6, 10, 1)).toBe(false);
    expect(m.terrainAt(5, 5).kind).toBe('falls');
  });
  it('is entered only through the tunnel behind the falls', () => {
    const s = fresh(), hero = s.units[HERO_IDS[0]!]!;
    Object.assign(hero, { x: 3, y: 3, z: 0 }); // on the bank, in front of the falls
    const down = findPathAStar(s, m, hero, { x: 6, y: 9, z: 0 })!;
    expect(down).toBeTruthy();
    const keys = down.map((c) => `${c.x},${c.y},${c.z ?? 0}`);
    expect(keys).toContain('7,6,0'); // the ledge at the back of the falls
    expect(keys).toContain('5,7,0'); // the tunnel
    expect(down.every((c) => !c.z)).toBe(true);
    // from the crag's top there is no way down through the rock: the path goes round by the stair and the ledge
    Object.assign(hero, { x: 6, y: 10, z: 1 });
    const round = findPathAStar(s, m, hero, { x: 6, y: 10, z: 0 })!;
    expect(round.length).toBeGreaterThan(6);
    expect(round.map((c) => `${c.x},${c.y},${c.z ?? 0}`)).toContain('5,7,0');
  });
  it('hides the cave from the rock over it and keeps blades apart', () => {
    const s = fresh();
    const cave = { x: 6, y: 10, z: 0 }, top = { x: 6, y: 10, z: 1 }, next = { x: 7, y: 10, z: 1 };
    expect(hasLineOfSight(s, m, cave, top)).toBe(false);
    expect(hasLineOfSight(s, m, cave, next)).toBe(false);
    expect(hasLineOfSight(s, m, top, { x: 8, y: 7, z: 0 })).toBe(true); // over the crag in the open
    expect(hasLineOfSight(s, m, cave, { x: 5, y: 11, z: 0 })).toBe(true); // inside the cave
    expect(levelGap(m, cave, top)).toBe(Infinity);
    expect(m.canClimb(5, 9, 5, 9, 0, 1)).toBe(false);
  });
  it('debug place drops a figure on either stacked level, only with debug on', () => {
    const s = fresh(), id = HERO_IDS[0]!, P = s.owners[id]!;
    const place = (cell: { x: number; y: number; z?: number }, debug = true) => applyCommand(s, P, { type: 'debug', op: 'place', unitId: id, cell }, { debug });
    expect(place({ x: 6, y: 10, z: 1 }, false).ok).toBe(false);
    const top = place({ x: 6, y: 10, z: 1 });
    expect(top.ok && top.state.units[id]).toMatchObject({ x: 6, y: 10, z: 1 });
    const cave = place({ x: 6, y: 10 });
    expect(cave.ok && cave.state.units[id]!.z).toBeUndefined();
    expect(place({ x: 5, y: 5 }).ok).toBe(false); // the falls are not walkable
    const other = HERO_IDS[1]!;
    expect(applyCommand(cave.state, P, { type: 'debug', op: 'place', unitId: other, cell: { x: 6, y: 10 } }, { debug: true }).ok).toBe(false); // taken
  });
  it('rejects a cell with both a deck and a roof', () => {
    const def = getMap('saradyn_isle').def;
    const bad: MapDef = { ...def, id: 'bad', deck: def.roof };
    expect(() => new GameMap(bad)).toThrow(/Deck and roof/);
    expect(validateMapDef(def)).toEqual([]);
  });
});
