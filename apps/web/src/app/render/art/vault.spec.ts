import { describe, expect, it } from 'vitest';
import { getMap } from '@aoth/game-core';
import { sculptedPlan } from './sculpted';
import { terrainShape } from './terrain';
import { vaultPlaces } from './vault';

describe('vault', () => {
  // a thing asked for where it does not fit is left out without a word: the maps of the crucible must ask for none
  it.each(['crucible_observatory', 'crucible_chamber'])('%s: every opening, carpet and creeper it asks for is built', (id) => {
    const map = getMap(id), places = vaultPlaces(map, terrainShape(map)), asked = (...kinds: string[]) => map.def.decor.filter((d) => kinds.includes(d.kind)).length, built = (...kinds: string[]) => kinds.reduce((n, k) => n + (places[k]?.length ?? 0), 0);
    for (const kind of ['undercroft_a', 'undercroft_b', 'undercroft_c', 'weir']) expect(built(kind), kind).toBe(asked(kind));
    expect(built('runner', 'runner_end', 'runner_step')).toBe(asked('runner'));
    expect(built('creeper_a', 'creeper_b')).toBe(asked('creeper'));
    expect(asked('runner')).toBeGreaterThan(0);
  });

  it('leaves out an opening where there is no face to open', () => {
    const map = getMap('crucible_observatory'), at = { kind: 'undercroft_a' as const, x: 16, y: 20, face: 'S' as const };
    map.def.decor.push(at);
    try { expect(vaultPlaces(map, terrainShape(map))['undercroft_a']!.some((p) => p.z > 20 && p.x > 16)).toBe(false); } finally { map.def.decor.pop(); }
  });

  // a work is only shown while the map is the plan it was cut from: change one without the other and the board falls back to the masons' kit in silence
  it.each(['caldera_threshold', 'caldera_archive', 'wreckage'])('%s: its sculpted work is still that map', (id) => expect(sculptedPlan(getMap(id))?.name).toBe(id));
});
