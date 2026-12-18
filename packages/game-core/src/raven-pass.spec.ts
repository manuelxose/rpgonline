// El Paso del Cuervo (Hito 06): the outdoor map on several heights plays end to end.
import { describe, expect, it } from 'vitest';
import { HERO_IDS, MAPS, autoplay, createGame, getMap, validateMapDef } from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));

describe('El Paso del Cuervo', () => {
  const m = getMap('raven_pass');
  it('is valid, tiered and keeps its bridge and lookout as decks', () => {
    expect(validateMapDef(MAPS.raven_pass!)).toEqual([]);
    expect(m.maxLevel).toBe(6);
    expect(m.surfaces(17, 11)).toEqual([0, 1]);
    expect(m.surfaceLevel(17, 11, 1)).toBe(3);
    expect(m.surfaces(25, 3)).toEqual([0, 1]);
  });
  it('the bridge guard and the lookout archer start on their decks', () => {
    const s = createGame({ seed: 1, owners, mapId: 'raven_pass' });
    const on = Object.values(s.units).filter((u) => u.z === 1).map((u) => `${u.defId}@${u.x},${u.y}`);
    expect(on.sort()).toEqual(['grave_archer@25,3', 'hollow_guard@18,11']);
  });
  it.each([1, 2, 3])('bots cross it, light both beacons and take the fort (seed %i)', (seed) => {
    const r = autoplay(createGame({ seed, owners, mapId: 'raven_pass' }), { maxCommands: 6000 });
    expect(r.state.phase).toBe('victory');
    expect(r.state.revealedAreas.sort()).toEqual(['camp', 'forest', 'fort', 'valley', 'village', 'woodland']);
    expect(r.events.some((e) => e.type === 'moved' && e.path.some((c) => c.z))).toBe(true); // someone crossed on the bridge or the lookout
    // every figure ends on a surface that exists
    for (const u of Object.values(r.state.units)) if (!u.dead) expect(m.surfaces(u.x, u.y), u.id).toContain(u.z ?? 0);
  });
});
