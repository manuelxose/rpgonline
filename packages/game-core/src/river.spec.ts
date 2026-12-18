// Rivers: stepping stones jumped with an Instinct test (a miss falls into the water) and things lying on the bottom.
import { describe, expect, it } from 'vitest';
import { HERO_IDS, applyCommand, createGame, registerMap, type MapDef, type Unit } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
/** A river two cells deep across the room: one row of stepping stones, something on the bottom at (5,3). */
const RIVER: MapDef = {
  id: 't_river', name: 't_river', intro: '',
  rows: ['#########', '#.......#', '#~~~~~~~#', '#ww::w$w#', '#~~~~~~~#', '#.......#', '#########'],
  areas: [{ id: 'all', name: 'Todo', rect: { x0: 1, y0: 1, x1: 7, y1: 5 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all', heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 6, y: 1 }, { x: 7, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 7, y: 5 }], reinforcementSpawns: [], loot: { '6,3': ['healing_potion'] }, decor: [],
  objectives: [{ id: 'kill', text: 'x', total: 1 }], mission: { destroy: 'hollow_guard' },
};

function jump(seed: number) {
  registerMap(RIVER);
  const s = createGame({ seed, owners, mapId: RIVER.id });
  for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
  const kael = s.units['kael'] as Unit;
  Object.assign(kael, { x: 3, y: 2 });
  s.activeHeroId = 'kael';
  const hp = kael.hp;
  const r = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 3, y: 3 } });
  expect(r.ok).toBe(true);
  const k = r.state.units['kael']!;
  return { k, hp, log: r.state.log.map((l) => l.msg?.key) };
}

describe('rivers', () => {
  it('a stone is jumped with an Instinct test: made, the hero stands on it; missed, the river takes them to the shallows', () => {
    const results = Array.from({ length: 12 }, (_, i) => jump(i + 1));
    const made = results.find((r) => r.k.x === 3 && r.k.y === 3);
    const missed = results.find((r) => !(r.k.x === 3 && r.k.y === 3));
    expect(made?.log).toContain('testPassed');
    expect(missed?.log).toContain('stoneFall');
    expect(missed!.k.hp).toBe(missed!.hp - 1);
    expect(missed!.k.move).toBe(0);
    expect(['~'].includes(RIVER.rows[missed!.k.y]![missed!.k.x]!)).toBe(true); // in the shallows beside the stones
  });

  it('searching beside deep water fishes out what lies on the bottom, once', () => {
    registerMap(RIVER);
    let s = createGame({ seed: 4, owners, mapId: RIVER.id });
    for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
    Object.assign(s.units['kael']!, { x: 6, y: 2 });
    s.activeHeroId = 'kael';
    const o = Object.values(s.objects).find((x) => x.kind === 'sunken')!;
    expect(o.state).toBe('hidden');
    s = applyCommand(s, P, { type: 'search', heroId: 'kael' }).state;
    expect(s.units['kael']!.inventory).toContain('healing_potion');
    expect(s.objects[o.id]!.state).toBe('taken');
    expect(s.log.map((l) => l.msg?.key)).toContain('searchSunken');
  });
});
