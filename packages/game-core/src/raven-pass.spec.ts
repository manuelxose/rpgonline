// El Paso del Cuervo (Hito 06): the outdoor map on several heights plays end to end.
import { describe, expect, it } from 'vitest';
import { HERO_IDS, MAPS, autoplay, createGame, findPathAStar, getMap, hasLineOfSight, validateMapDef } from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));

describe('El Paso del Cuervo', () => {
  const m = getMap('raven_pass');
  it('is valid, tiered and keeps its bridge and lookout as decks', () => {
    expect(validateMapDef(MAPS.raven_pass!)).toEqual([]);
    expect(m.maxLevel).toBe(9);
    expect(m.surfaces(17, 11)).toEqual([0, 1]);
    expect(m.surfaceLevel(17, 11, 1)).toBe(3);
    expect(m.surfaces(25, 3)).toEqual([0, 1]);
  });
  it('the bridge guard and the lookout archer start on their decks', () => {
    const s = createGame({ seed: 1, owners, mapId: 'raven_pass' });
    const on = Object.values(s.units).filter((u) => u.z === 1).map((u) => `${u.defId}@${u.x},${u.y}`);
    expect(on.sort()).toEqual(['grave_archer@25,3', 'hollow_guard@18,11']);
  });
  it('the falls hide the ledge behind them, and the ledge crosses the river', () => {
    const s = createGame({ seed: 1, owners, mapId: 'raven_pass' });
    expect(m.terrainAt(17, 4).kind).toBe('falls');
    expect(hasLineOfSight(s, m, { x: 20, y: 7 }, { x: 18, y: 3 })).toBe(false); // from the pool, through the curtain
    expect(hasLineOfSight(s, m, { x: 13, y: 9 }, { x: 17, y: 3 })).toBe(false); // the archer on the west bank
    expect(hasLineOfSight(s, m, { x: 15, y: 3 }, { x: 20, y: 3 })).toBe(true); // along the ledge
    const hero = s.units[HERO_IDS[0]!]!;
    Object.assign(hero, { x: 12, y: 2, z: 0 });
    const path = findPathAStar(s, m, hero, { x: 23, y: 2 });
    expect(path?.every((c) => c.y <= 3)).toBe(true); // behind the falls, not round by the bridge
  });
  it.each([1, 2, 3])('bots cross it, light both beacons and take the fort (seed %i)', (seed) => {
    const r = autoplay(createGame({ seed, owners, mapId: 'raven_pass' }), { maxCommands: 6000 });
    expect(r.state.phase).toBe('victory');
    expect(r.state.revealedAreas).toEqual(expect.arrayContaining(['camp', 'forest', 'fort', 'valley', 'village', 'woodland']));
    expect(r.events.some((e) => e.type === 'moved' && e.path.some((c) => c.z))).toBe(true); // someone crossed on the bridge or the lookout
    // every figure ends on a surface that exists
    for (const u of Object.values(r.state.units)) if (!u.dead) expect(m.surfaces(u.x, u.y), u.id).toContain(u.z ?? 0);
  });
});
