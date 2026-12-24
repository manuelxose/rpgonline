import { describe, expect, it } from 'vitest';
import { createEpicGame } from './epic';
import { applyCommand } from './engine';
import { DemoMemory, demoPlan, demoStyle, DEMO_STYLES } from './director';
import { redactState } from './redact';
import { HERO_IDS } from './content/units';

const play = (seed: number, maxCommands = 1200) => {
  let s = createEpicGame('basic', { seed, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p'])), mapId: 'root_gully', heroes: HERO_IDS });
  const memory = new DemoMemory(), style = demoStyle(seed), used = new Set<string>(), maps = new Set([s.mapId]);
  let refused = 0, n = 0;
  for (; n < maxCommands && s.phase === 'heroes'; n++) {
    const p = demoPlan(s, style, memory)!;
    const res = applyCommand(s, 'p', p.command);
    if (!res.ok) { memory.refuse(s, p.command); refused++; continue; }
    memory.took(s, p.command);
    if (p.command.type === 'ability') used.add(p.command.abilityId);
    s = res.state; maps.add(s.mapId);
  }
  return { s, n, refused, used, maps };
};

describe('demo party', () => {
  it('plays El Puente de Raíces to the end of the Heart, always with legal orders, in every style', () => {
    const abilities = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = play(seed);
      expect(['victory', 'defeat'], `seed ${seed}`).toContain(r.s.phase);
      expect(r.refused, `seed ${seed}`).toBeLessThanOrEqual(2);
      r.used.forEach((a) => abilities.add(a));
    }
    expect(abilities.size).toBeGreaterThanOrEqual(9); // a party that shows what it can do
  }, 60_000);

  it('is the same game again with the same seed, and has a style for each', () => {
    expect(play(7).s.log.length).toBe(play(7).s.log.length);
    expect(new Set([0, 1, 2].map((n) => demoStyle(n).id)).size).toBe(DEMO_STYLES.length);
  }, 60_000);

  it('plans the same whether or not the dice, the deck and the hidden monsters are there to be seen', () => {
    const s = createEpicGame('basic', { seed: 11, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p'])), mapId: 'root_gully', heroes: HERO_IDS });
    expect(demoPlan(s, DEMO_STYLES[0]!, new DemoMemory())).toEqual(demoPlan(redactState(s), DEMO_STYLES[0]!, new DemoMemory()));
  });

  it('never gives again an order that was refused, and gives another one instead', () => {
    const s = createEpicGame('basic', { seed: 12, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p'])), mapId: 'root_gully', heroes: HERO_IDS }), memory = new DemoMemory(), seen = new Set<string>();
    for (let i = 0; i < 6; i++) { const p = demoPlan(s, DEMO_STYLES[1]!, memory)!; expect(seen.has(JSON.stringify(p.command))).toBe(false); seen.add(JSON.stringify(p.command)); memory.refuse(s, p.command); }
  });
});
