import { describe, expect, it } from 'vitest';
import { HERO_IDS, applyCommand, autoplay, computeReach, createGame, getMap, missionReport, type GameState, type Unit } from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const open = (mapId: string, seed = 1) => createGame({ seed, owners, mapId });
const foes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy' && !u.dead);
/** Everyone passes until the next round. */
const pass = (s: GameState): GameState => {
  const round = s.round;
  for (let i = 0; i < 9 && s.phase === 'heroes' && s.round === round; i++) {
    const r = applyCommand(s, 'p', { type: 'endRound' });
    if (!r.ok) throw new Error('pass');
    s = r.state;
  }
  return s;
};
/** The same board with its heroes out of harm's way, to watch only what comes in. */
const sturdy = (s: GameState) => { for (const u of Object.values(s.units)) if (u.side !== 'enemy') u.hp = u.maxHp = 500; return s; };

describe('the skirmishes of Chapter I', () => {
  it.each(['c1_e1', 'c1_e2', 'c1_e3', 'c1_e4'])('%s ends by its own rules, won and lost, in time', (mapId) => {
    const by = new Set<string>();
    for (let seed = 1; seed <= 24 && by.size < 2; seed++) {
      const s = autoplay(open(mapId, seed), { maxCommands: 2000 }).state, r = missionReport(s);
      expect(r, `${mapId} ${seed}`).not.toBeNull();
      expect(r!.rounds).toBeLessThanOrEqual(s.clock!.limit);
      by.add(r!.by);
    }
    expect([...by].sort()).toEqual(['heroes', 'hollow']);
  }, 30_000);

  it('relays: one at each free point in the rounds the map says, never past the size of the group', () => {
    let s = sturdy(open('c1_e1', 2)); // no omen brings anyone with this seed
    for (const h of foes(s).slice(0, 3)) h.dead = true;
    s = pass(pass(s));
    expect([s.round, foes(s).length]).toEqual([3, 2]);
    expect(foes(pass(s))).toHaveLength(4);
    expect(foes(pass(pass(pass(sturdy(open('c1_e1', 2))))))).toHaveLength(5);
  });

  it('waves: the closed side of the square stays closed, and a thinned pack starts with one less', () => {
    const first = (flags: Record<string, number>) => {
      const s = sturdy(open('c1_e2'));
      for (const h of foes(s)) h.dead = true;
      Object.assign(s.flags, flags);
      const r = applyCommand(s, 'p', { type: 'endRound' });
      if (!r.ok) throw new Error('round');
      return r.events.flatMap((e) => (e.type === 'spawned' ? [e.x] : []));
    };
    expect(first({ shut: 1 })).toEqual([18, 18, 18]);
    expect(first({ shut: 2 })).toEqual([1, 1, 1]);
    expect(first({ shut: 2, calm: 1 })).toEqual([1, 1]);
  });

  it('two dead miners are too many: three can no longer get out', () => {
    const s = open('c1_e3'), miners = Object.values(s.units).filter((u) => u.defId === 'miner');
    const beast = foes(s)[0]!;
    let t = s, lost = 0;
    for (const m of miners.slice(0, 2)) {
      for (let i = 0; i < 9 && t.phase === 'heroes' && !t.units[m.id]!.dead; i++) {
        for (const h of HERO_IDS) t.units[h]!.hp = 500;
        t.clock!.progress = 0;
        Object.assign(t.units[m.id]!, { follows: 'kael', hp: 1 });
        Object.assign(t.units[beast.id]!, { x: m.x === 20 ? 19 : m.x + 1, y: m.y });
        t = pass(t);
      }
      expect(t.units[m.id]!.dead).toBe(true);
      lost++;
      expect(t.phase).toBe(lost < 2 ? 'heroes' : 'defeat');
    }
  });

  it('water slows the heroes, not the drowned', () => {
    const s = open('c1_e3'), map = getMap('c1_e3'), at = 7 * map.width + 14;
    const cost = (u: Unit) => computeReach(s, map, Object.assign(u, { x: 12, y: 7 }), 20).get(at)?.cost;
    expect(cost(foes(s)[0]!)).toBe(2);
    foes(s)[0]!.dead = true;
    expect(cost(s.units['kael']!)).toBe(3); // one diagonal over the dry floor, one square of water
  });
});
