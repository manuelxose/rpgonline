// Hito 03 rules core (REGLAMENTO §5, §6, §7.4, §9, §11, §14) on a small open test map.
import { afterAll, describe, expect, it } from 'vitest';
import {
  applyCommand, attributeTest, computeReach, createGame, getMap, hasLineOfSight, HERO_IDS, registerMap, testChance,
  unregisterMap, type Ctx, type GameCommand, type GameState, type MapDef,
} from './index';

const MAP: MapDef = {
  id: 'rules_test', name: 'Rules test', intro: '',
  rows: [
    '############',
    '#..........#',
    '#.......P..#',
    '#..........#',
    '#..........#',
    '#.._.%~~...#',
    '#..........#',
    '############',
  ],
  areas: [{ id: 'all', name: 'All', rect: { x0: 1, y0: 1, x1: 10, y1: 6 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 10, y: 6 }],
  reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }],
};
registerMap(MAP);
afterAll(() => unregisterMap(MAP.id));

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
const map = getMap(MAP.id);
// without the Hollow's omens: hollow.spec.ts covers them
const game = (seed = 3) => { const s = createGame({ seed, owners, mapId: MAP.id }); s.hollow = { deck: [], hand: [], discard: [], usedOn: [] }; return s; };
const place = (s: GameState, id: string, x: number, y: number) => { s.units[id].x = x; s.units[id].y = y; };
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** Only `keep` stay on the board's open floor; everyone else waits on the bottom row. */
function clear(s: GameState, keep: string[] = []) {
  let x = 1;
  for (const u of Object.values(s.units)) if (!keep.includes(u.id)) place(s, u.id, x++, 6);
}

describe('line of sight by corners (§7.4)', () => {
  it('touching only a blocker corner keeps the sight', () => {
    const s = game();
    clear(s, ['sylra']);
    place(s, 'sylra', 3, 3);
    expect(hasLineOfSight(s, map, { x: 2, y: 2 }, { x: 4, y: 4 })).toBe(true);
  });
  it('a line running along a blocker edge is cut; one squeezing between two corners is not', () => {
    const s = game();
    clear(s, ['sylra', 'eldric']);
    place(s, 'sylra', 2, 3);
    // the corner-to-corner lines x=2 and x=3 only run along the figure's edges
    expect(hasLineOfSight(s, map, { x: 2, y: 2 }, { x: 2, y: 4 })).toBe(false);
    place(s, 'sylra', 3, 3);
    place(s, 'eldric', 4, 2); // diagonal neighbours: the line through their shared corner still sees
    expect(hasLineOfSight(s, map, { x: 2, y: 2 }, { x: 5, y: 3 })).toBe(true);
  });
  it('adjacent cells always see each other; knocked-down figures do not block', () => {
    const s = game();
    clear(s, ['sylra']);
    place(s, 'sylra', 3, 2);
    expect(hasLineOfSight(s, map, { x: 2, y: 2 }, { x: 4, y: 2 })).toBe(false);
    s.units.sylra.downed = true;
    expect(hasLineOfSight(s, map, { x: 2, y: 2 }, { x: 4, y: 2 })).toBe(true);
    expect(hasLineOfSight(s, map, { x: 7, y: 2 }, { x: 8, y: 3 })).toBe(true);
  });
});

describe('terrain (§14)', () => {
  it('obstacles block movement and sight', () => {
    const s = game();
    clear(s, ['kael']);
    place(s, 'kael', 7, 2);
    expect(hasLineOfSight(s, map, { x: 7, y: 2 }, { x: 9, y: 2 })).toBe(false);
    expect(computeReach(s, map, s.units.kael, 4).has(2 * map.width + 8)).toBe(false);
  });
  it('water costs 2 and puts out Burning', () => {
    let s = game();
    clear(s, ['kael']);
    place(s, 'kael', 6, 4);
    s.units.kael.statuses.push({ id: 'burning', rounds: 1 });
    expect(computeReach(s, map, s.units.kael, 4).get(5 * map.width + 6)!.cost).toBe(2);
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 6, y: 5 } });
    expect(s.units.kael.statuses.some((x) => x.id === 'burning')).toBe(false);
  });
  it('a pit hurts 2 and ends the movement; leaving it is an action; it only sees adjacent cells', () => {
    let s = game();
    clear(s, ['kael']);
    place(s, 'kael', 3, 4);
    const hp = s.units.kael.hp;
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 3, y: 5 } });
    expect(s.units.kael.hp).toBe(hp - 2);
    expect(computeReach(s, map, s.units.kael, 9).size).toBe(1);
    expect(hasLineOfSight(s, map, { x: 3, y: 5 }, { x: 3, y: 3 })).toBe(false);
    expect(hasLineOfSight(s, map, { x: 3, y: 5 }, { x: 3, y: 4 })).toBe(true);
    expect(applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 3, y: 3 } }).ok).toBe(false);
    const ap = s.units.kael.ap;
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 4 } });
    expect(s.units.kael.ap).toBe(ap - 1);
  });
  it('lava burns 1 on entry and defeats whoever ends a turn on it', () => {
    let s = game();
    clear(s, ['kael']);
    place(s, 'kael', 5, 4);
    const hp = s.units.kael.hp;
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 5, y: 5 } });
    expect(s.units.kael.hp).toBe(hp - 1);
    s = ok(s, { type: 'endActivation', heroId: 'kael' });
    expect(s.units.kael.downed).toBe(true);
    expect(map.terrainAt(s.units.kael.x, s.units.kael.y).kind).not.toBe('lava');
  });
});

describe('fatigue and Aliento (§5, §6)', () => {
  it('a cost that would pass the Aliento is refused', () => {
    const s = game();
    s.units.kael.fatigue = 4;
    const r = applyCommand(s, P, { type: 'ability', heroId: 'kael', abilityId: 'protective_stance', target: {} });
    expect(r.ok).toBe(false);
    expect(r.errorMsg?.key).toBe('tooTired');
  });
  it('extra movement is bought with fatigue, never past the Aliento', () => {
    let s = game();
    clear(s, ['kael']);
    place(s, 'kael', 1, 3);
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 7, y: 3 } }); // 6 steps: one Move (4) + 2 fatigue
    expect(s.units.kael.ap).toBe(1);
    expect(s.units.kael.fatigue).toBe(2);
    let t = game();
    clear(t, ['kael']);
    place(t, 'kael', 1, 3);
    t.units.kael.fatigue = 3;
    expect(applyCommand(t, P, { type: 'move', heroId: 'kael', to: { x: 7, y: 3 } }).ok).toBe(false);
    t = ok(t, { type: 'move', heroId: 'kael', to: { x: 6, y: 3 } });
    expect(t.units.kael.fatigue).toBe(4);
  });
});

describe('attribute tests (§9)', () => {
  it('heroes pass at the rate of the table; monsters always fail', () => {
    const s = game();
    const ctx: Ctx = { s, map, events: [], debug: false };
    for (const [hero, attr] of [['eldric', 'strength'], ['kael', 'strength'], ['eldric', 'knowledge']] as const) {
      let pass = 0;
      for (let i = 0; i < 4000; i++) if (attributeTest(ctx, s.units[hero], attr)) pass++;
      const value = { eldric: { strength: 1, knowledge: 5 }, kael: { strength: 4 } } as Record<string, Record<string, number>>;
      expect(pass / 4000).toBeCloseTo(testChance(value[hero][attr]), 1);
    }
    expect(attributeTest(ctx, s.units.e1_hollow_guard, 'strength')).toBe(false);
  });
});
