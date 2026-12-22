// Lower levels (MapDef.roof): the crypt under the ground of La cripta del agua (saradyn_isle), reached down a stairwell beside the falls.
import { describe, expect, it } from 'vitest';
import { GameMap, HERO_IDS, applyCommand, createGame, findPathAStar, getMap, hasLineOfSight, levelGap, validateMapDef, type MapDef } from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));
const key = (c: { x: number; y: number; z?: number }) => `${c.x},${c.y},${c.z ?? 0}`;

describe('the level under the islet (Saradyn)', () => {
  const m = getMap('saradyn_isle');
  const fresh = () => {
    const s = createGame({ seed: 1, owners, mapId: 'saradyn_isle' });
    for (const u of Object.values(s.units)) if (u.side !== 'hero') u.dead = true; // an empty islet: only the terrain decides
    return s;
  };
  it('stacks the crypt under the walkable ground of the islet', () => {
    expect(m.hasRoof(10, 10)).toBe(true);
    expect(m.surfaces(10, 10)).toEqual([0, 1]);
    expect(m.surfaceLevel(10, 10, 0)).toBe(-3); // under the ground, not the ground raised round it
    expect(m.surfaceLevel(10, 10, 1)).toBe(1);
    expect(m.levelAt(2, 9)).toBe(1); // the islet's land at its own height
    expect(m.minLevel).toBe(-3);
    expect(m.floors()).toEqual([0, -1]);
    expect([m.floorOf(10, 10, 0), m.floorOf(10, 10, 1), m.floorOf(2, 9, 0)]).toEqual([-1, 0, 0]);
    expect(m.underground(10, 10, 0)).toBe(true);
    expect(m.underground(10, 10, 1)).toBe(false);
    expect(m.terrainAt(5, 6).kind).toBe('falls');
    expect(m.hasRoof(7, 5) || m.hasRoof(8, 6)).toBe(false); // the stairwell is open to the sky: seen from outside
  });
  it('is entered down the stairwell and along the passage behind the falls', () => {
    const s = fresh(), hero = s.units[HERO_IDS[0]!]!;
    Object.assign(hero, { x: 3, y: 3, z: 0 }); // on the bank
    const down = findPathAStar(s, m, hero, { x: 10, y: 10, z: 0 })!;
    expect(down).toBeTruthy();
    const keys = down.map(key);
    const stair = keys.findIndex((k) => /^[78],6,0$/.test(k));
    expect(stair).toBeGreaterThan(0);
    for (const k of ['5,5,0', '4,7,0', '7,9,0']) expect(keys).toContain(k); // passage, hall, arch
    expect(keys.slice(stair).every((k) => k.endsWith(',0'))).toBe(true); // from the stair down, all on the lower level
    // from the ground over the crypt there is no way down through the rock: round by the stairwell
    Object.assign(hero, { x: 10, y: 10, z: 1 });
    const round = findPathAStar(s, m, hero, { x: 10, y: 10, z: 0 })!;
    expect(round.length).toBeGreaterThan(6);
    expect(round.map(key).some((k) => /^[78],6,0$/.test(k))).toBe(true);
  });
  it('hides the crypt from the ground over it and keeps blades apart', () => {
    const s = fresh();
    const crypt = { x: 10, y: 10, z: 0 }, top = { x: 10, y: 10, z: 1 }, next = { x: 11, y: 10, z: 1 };
    expect(hasLineOfSight(s, m, crypt, top)).toBe(false);
    expect(hasLineOfSight(s, m, crypt, next)).toBe(false);
    expect(hasLineOfSight(s, m, top, { x: 12, y: 9, z: 0 })).toBe(true); // on the ground in the open
    expect(hasLineOfSight(s, m, crypt, { x: 8, y: 8, z: 0 })).toBe(true); // inside the crypt
    expect(levelGap(m, crypt, top)).toBe(Infinity);
    expect(m.canClimb(10, 10, 10, 10, 0, 1)).toBe(false);
  });
  it('a stair down ends at the rock over the lower level, not on top of it', () => {
    const def = m.def, roof = def.roof!.map((row, y) => (y === 5 ? row.slice(0, 8) + '1' + row.slice(9) : row));
    const elevation = def.elevation!.map((row, y) => (y === 5 ? row.slice(0, 8) + 'c' + row.slice(9) : row));
    const cut = new GameMap({ ...def, id: 'cut', roof, elevation }); // the pit under rock: the stair meets the lower level's ceiling
    expect(cut.canClimb(8, 6, 8, 5, 0, 0)).toBe(true); // down into the lower level
    expect(cut.canClimb(8, 6, 8, 5, 0, 1)).toBe(false); // not up two levels onto the rock
  });
  it('debug place drops a figure on either stacked level, only with debug on', () => {
    const s = fresh(), id = HERO_IDS[0]!, P = s.owners[id]!;
    const place = (cell: { x: number; y: number; z?: number }, debug = true) => applyCommand(s, P, { type: 'debug', op: 'place', unitId: id, cell }, { debug });
    expect(place({ x: 10, y: 10, z: 1 }, false).ok).toBe(false);
    const top = place({ x: 10, y: 10, z: 1 });
    expect(top.ok && top.state.units[id]).toMatchObject({ x: 10, y: 10, z: 1 });
    const crypt = place({ x: 10, y: 10 });
    expect(crypt.ok && crypt.state.units[id]!.z).toBeUndefined();
    expect(place({ x: 5, y: 6 }).ok).toBe(false); // the falls are not walkable
    const other = HERO_IDS[1]!;
    expect(applyCommand(crypt.state, P, { type: 'debug', op: 'place', unitId: other, cell: { x: 10, y: 10 } }, { debug: true }).ok).toBe(false); // taken
  });
  it('rejects a cell with both a deck and a roof', () => {
    const def = getMap('saradyn_isle').def;
    const bad: MapDef = { ...def, id: 'bad', deck: def.roof };
    expect(() => new GameMap(bad)).toThrow(/Deck and roof/);
    expect(validateMapDef(def)).toEqual([]);
  });
});
