import { describe, expect, it } from 'vitest';
import { CLASSES, ITEMS, OMENS, createEpicGame, epicSetup, startingLoadout, type HeroId } from './index';

const owners = { kael: 'me', sylra: 'me', eldric: 'me', maelis: 'me' };

describe('epic play (REGLAMENTO §21)', () => {
  it('basic is a normal game', () => {
    expect(epicSetup('basic', 1)).toEqual({});
    expect(createEpicGame('basic', { seed: 1, owners }).epic).toBeUndefined();
  });

  it('advanced: 3 XP of cards and 150 gold of Act I gear per hero; the Hollow spends 4 XP on omens', () => {
    const e = epicSetup('advanced', 4);
    for (const [hero, h] of Object.entries(e.campaign!.party)) {
      const k = CLASSES[h.cls!]!;
      expect(k.hero).toBe(hero);
      expect(h.skills!.reduce((n, id) => n + k.deck.find((c) => c.ability === id)!.xp, 0)).toBeLessThanOrEqual(3);
    }
    const bought = Object.entries(e.campaign!.party).flatMap(([hero, h]) => {
      const kit = startingLoadout(hero as HeroId, h.cls);
      const all = [...Object.values(h.equipment), ...h.inventory];
      for (const i of [...Object.values(kit.equipment), ...kit.inventory]) all.splice(all.indexOf(i), 1);
      return all;
    });
    expect(bought.every((i) => ITEMS[i!]!.market === 1)).toBe(true);
    expect(bought.reduce((n, i) => n + ITEMS[i!]!.price!, 0)).toBeLessThanOrEqual(600);
    expect(e.omens!.reduce((n, id) => n + OMENS[id]!.level!, 0)).toBeLessThanOrEqual(4);
    expect(e.act).toBe(1);
  });

  it('expert: Act II values and a game that keeps its level but is no campaign', () => {
    const s = createEpicGame('expert', { seed: 2, owners, mapId: 'drowned_forges' });
    expect([s.epic, s.campaign]).toEqual(['expert', undefined]);
    expect(Object.values(s.units).filter((u) => u.side === 'enemy').every((u) => u.act === 2)).toBe(true);
    expect(s.units.kael!.skills!.length).toBeGreaterThan(1);
    expect(s.hollow!.deck.length + s.hollow!.hand.length).toBe(15);
  });
});
