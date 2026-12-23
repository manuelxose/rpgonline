import { describe, expect, it } from 'vitest';
import { ARRIVAL, createGame, MAPS, planArrival, type HeroId } from './index';

const game = (heroes: HeroId[], mapId = 'crypt_of_ashes') => createGame({ seed: 3, owners: {}, heroes, mapId });

describe('party arrival plan', () => {
  it('brings any party one by one, in the order it was formed, and changes nothing in the game', () => {
    for (const party of [['silvia'], ['maelis', 'jarek'], ['vesna', 'orsen', 'liss', 'torvald']] as HeroId[][]) {
      const s = game(party), before = JSON.stringify(s), plan = planArrival(s, 'x')!;
      expect(plan.entries.map((e) => e.hero)).toEqual(party);
      plan.entries.slice(1).forEach((e, i) => expect(e.at - plan.entries[i].at).toBeGreaterThan(ARRIVAL.impact)); // each lands before the next begins
      expect(plan.duration).toBeGreaterThan(plan.entries.at(-1)!.at + ARRIVAL.impact);
      expect(JSON.stringify(s)).toBe(before);
    }
  });

  it('leaves out whoever cannot walk in and follows the order of the map', () => {
    const s = game(['kael', 'sylra', 'eldric', 'maelis'], 'procession_causeway');
    expect(planArrival(s, 'x')!.entries.map((e) => e.hero)).toEqual(['kael', 'eldric', 'sylra', 'maelis']);
    s.units['eldric']!.downed = true;
    expect(planArrival(s, 'x')!.entries).toHaveLength(3);
    for (const m of Object.values(MAPS)) expect(new Set(m.arrival?.order ?? [0]).size).toBe((m.arrival?.order ?? [0]).length);
  });
});
