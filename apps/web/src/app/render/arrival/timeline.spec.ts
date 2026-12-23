import { describe, expect, it } from 'vitest';
import { ARRIVAL } from '@aoth/game-core';
import { CLIPS } from '../art/clips';
import { ARRIVALS } from './profiles';
import { beat, CLIP_HIT, RELEASED } from './timeline';

describe('arrival timeline', () => {
  it.each(Object.entries(ARRIVALS))('%s falls without going back up and is whole when it touches the slab', (_, p) => {
    let last = beat(0, p.float);
    expect(last.drop).toBe(1);
    for (let t = 0; t <= ARRIVAL.impact + 1e-9; t += 1 / 120) {
      const b = beat(t, p.float);
      expect(b.drop).toBeLessThanOrEqual(last.drop + 1e-9);
      for (const k of ['outline', 'surface', 'carriedOutline', 'carried'] as const) expect(b[k]).toBeGreaterThanOrEqual(last[k]);
      expect(b.outline).toBeGreaterThanOrEqual(b.surface); // outline, then armour, then what it carries
      expect(b.surface).toBeGreaterThanOrEqual(b.carried);
      expect(last.drop - b.drop).toBeLessThan(.05); // no jump between frames
      last = b;
    }
    const hit = beat(ARRIVAL.impact, p.float);
    expect(hit).toMatchObject({ drop: 0, outline: 1, surface: 1, carried: 1, flash: 1 });
    expect(hit.clip).toBeCloseTo(CLIP_HIT);
  });

  it('leaves nothing on the hero before the clip ends or its turn is over', () => {
    const b = beat(RELEASED, .5);
    for (const k of ['omen', 'open', 'burn', 'drop', 'veins'] as const) expect(b[k]).toBe(0);
    expect(b.light).toBeCloseTo(0); expect(b.flash).toBeLessThan(1e-3);
    for (const [name, c] of Object.entries(CLIPS)) if (name.startsWith('arrive_')) { expect(c.hits![0]).toBeCloseTo(CLIP_HIT); expect(c.dur).toBeGreaterThan(CLIP_HIT + 1); }
    expect(RELEASED).toBeLessThan(ARRIVAL.impact + ARRIVAL.settle);
  });
});
