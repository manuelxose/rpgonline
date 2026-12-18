// Multi-elevation maps: heights per cell, cliffs, stairs, decks over the ground, height-aware sight and melee reach.
import { describe, expect, it } from 'vitest';
import {
  ABILITIES, ELEVATION_RULES, abilitiesOf, HERO_IDS, applyCommand, computeReach, createGame, findPathAStar, getMap, hasLineOfSight,
  pathFromReach, registerMap, unregisterMap, validateAbility, validateMapDef, type GameState, type MapDef, type Unit,
} from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
const base = (id: string, rows: string[], extra: Partial<MapDef>): MapDef => ({
  id, name: id, rows, intro: '', areas: [{ id: 'all', name: 'Todo', rect: { x0: 1, y0: 1, x1: rows[0]!.length - 2, y1: rows.length - 2 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all', heroSpawns: [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 2, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 7, y: 3 }], reinforcementSpawns: [], loot: {}, decor: [], objectives: [{ id: 'kill', text: 'x', total: 1 }],
  mission: { destroy: 'hollow_guard' }, ...extra,
});

/** Lowland west of a cliff, plateau east (level 2), joined by one flight of stairs at (4,1). */
const CLIFF = base('t_cliff', ['#########', '#...s...#', '#.......#', '#.......#', '#########'], {
  elevation: ['000000000', '000002220', '000002220', '000002220', '000000000'],
});
/** Banks at level 3 with a ford along the riverbed (level 0) and a bridge deck over it at (4,3). */
const BRIDGE = base('t_bridge', ['#########', '#.......#', '#/......#', '#~~~~~~~#', '#.......#', '#.......#', '#########'], {
  elevation: ['000000000', '033333330', '013333330', '000000000', '033333330', '033333330', '000000000'],
  deck: ['.........', '.........', '.........', '....3....', '.........', '.........', '.........'],
  enemies: [{ defId: 'hollow_guard', x: 7, y: 5 }],
});

function game(def: MapDef) {
  registerMap(def);
  const s = createGame({ seed: 3, owners, mapId: def.id });
  for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
  return s;
}
const put = (u: Unit, x: number, y: number, z?: number) => { Object.assign(u, { x, y }); if (z) u.z = z; else delete u.z; };
const key = (def: MapDef, x: number, y: number, z = 0) => (z * def.rows.length + y) * def.rows[0]!.length + x;
/** Kael's own basic blade (his first melee card that targets one enemy). */
const melee = ABILITIES[abilitiesOf({ defId: 'kael' } as Unit).find((k) => ABILITIES[k]!.style === 'melee' && ABILITIES[k]!.targeting === 'enemy' && !ABILITIES[k]!.heroic)!]!;

describe('heights and cliffs', () => {
  it('a cliff of two levels stops a step; the stairs climb it', () => {
    const s = game(CLIFF), m = getMap(CLIFF.id), kael = s.units.kael!;
    put(kael, 4, 2);
    expect(m.canClimb(4, 2, 5, 2)).toBe(false);
    expect(m.canClimb(4, 1, 5, 1)).toBe(true);
    expect(computeReach(s, m, kael, 1).has(key(CLIFF, 5, 2))).toBe(false);
    const reach = computeReach(s, m, kael, 3);
    const path = pathFromReach(m, reach, { x: 6, y: 2 })!;
    expect(path.some((c) => c.x === 4 && c.y === 1)).toBe(true); // through the stairs, never up the cliff face
    for (let i = 1; i < path.length; i++) expect(m.canClimb(path[i - 1]!.x, path[i - 1]!.y, path[i]!.x, path[i]!.y)).toBe(true);
  });

  it('a hero walks up the stairs onto the plateau with a real move command', () => {
    const s = game(CLIFF), kael = s.units.kael!;
    put(kael, 3, 1);
    s.activeHeroId = 'kael';
    const r = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 6, y: 1 } });
    expect(r.ok).toBe(true);
    expect([r.state.units.kael!.x, r.state.units.kael!.y]).toEqual([6, 1]);
    expect(getMap(CLIFF.id).levelAt(6, 1)).toBe(2);
  });

  it('a ridge taller than the sight line hides what stands behind it; without it the figures see each other', () => {
    const ridge = { ...CLIFF, id: 't_ridge', elevation: ['000000000', '000060000', '000060000', '000060000', '000000000'], rows: ['#########', '#.......#', '#.......#', '#.......#', '#########'] };
    const s = game(ridge), m = getMap(ridge.id);
    expect(hasLineOfSight(s, m, { x: 1, y: 2 }, { x: 7, y: 2 })).toBe(false);
    const flat = game({ ...ridge, id: 't_flat', elevation: undefined });
    expect(hasLineOfSight(flat, getMap('t_flat'), { x: 1, y: 2 }, { x: 7, y: 2 })).toBe(true);
    unregisterMap('t_ridge'); unregisterMap('t_flat');
  });

  it('high ground sees over a figure that blocks the same shot on flat ground', () => {
    const high = { ...CLIFF, id: 't_high', rows: ['#########', '#.......#', '#.......#', '#.......#', '#########'], elevation: ['000000000', '000000440', '000000440', '000000440', '000000000'] };
    const flatDef = { ...high, id: 't_flat2', elevation: undefined };
    for (const [def, seen] of [[high, true], [flatDef, false]] as const) {
      const s = game(def);
      put(s.units.sylra!, 3, 2); // the figure in the way
      expect(hasLineOfSight(s, getMap(def.id), { x: 7, y: 2 }, { x: 1, y: 2 }), def.id).toBe(seen);
      unregisterMap(def.id);
    }
  });

  it('a blade does not reach over a cliff taller than the melee rule allows', () => {
    const s = game(CLIFF), m = getMap(CLIFF.id), kael = s.units.kael!;
    const foe = Object.values(s.units).find((u) => u.side === 'enemy')!;
    foe.dead = false;
    put(kael, 4, 2); put(foe, 5, 2);
    s.units.kael!.ap = 3;
    expect(() => validateAbility(s, m, kael, melee, { unitId: foe.id })).not.toThrow(); // two levels: within reach
    const tall = { ...CLIFF, id: 't_tall', elevation: CLIFF.elevation!.map((r) => r.replace(/2/g, '4')) };
    const t = game(tall), tk = t.units.kael!, tf = Object.values(t.units).find((u) => u.side === 'enemy')!;
    tf.dead = false; put(tk, 4, 2); put(tf, 5, 2); tk.ap = 3;
    expect(() => validateAbility(t, getMap(tall.id), tk, melee, { unitId: tf.id })).toThrow();
    expect(ELEVATION_RULES.meleeLevels).toBe(2);
    unregisterMap('t_tall');
  });
});

describe('a bridge is a second surface over the ford', () => {
  it('crossing the river walks the deck; the ground under it is another node', () => {
    const s = game(BRIDGE), m = getMap(BRIDGE.id), kael = s.units.kael!;
    put(kael, 4, 2);
    const reach = computeReach(s, m, kael, 2);
    expect(reach.has(key(BRIDGE, 4, 3, 1))).toBe(true);
    expect(reach.has(key(BRIDGE, 4, 3, 0))).toBe(false); // three levels down to the ford: a cliff
    const path = pathFromReach(m, reach, { x: 4, y: 4 })!;
    expect(path.map((c) => c.z ?? 0)).toEqual([0, 1, 0]);
  });

  it('a figure in the ford walks under the bridge, and one on the deck does not stop it', () => {
    const s = game(BRIDGE), m = getMap(BRIDGE.id), kael = s.units.kael!, sylra = s.units.sylra!;
    put(kael, 2, 3); put(sylra, 4, 3, 1);
    const path = findPathAStar(s, m, kael, { x: 6, y: 3 })!;
    expect(path.every((c) => !c.z)).toBe(true);
    expect(path.some((c) => c.x === 4 && c.y === 3)).toBe(true);
  });

  it('two figures share the column: one on the deck, one in the ford below', () => {
    const s = game(BRIDGE), kael = s.units.kael!, sylra = s.units.sylra!;
    put(sylra, 4, 3); put(kael, 4, 2);
    s.activeHeroId = 'kael';
    const r = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 4, y: 3, z: 1 } });
    expect(r.ok).toBe(true);
    expect([r.state.units.kael!.x, r.state.units.kael!.y, r.state.units.kael!.z]).toEqual([4, 3, 1]);
    expect(r.state.units.sylra!.z).toBeUndefined();
  });

  it('sight passes under the deck; a figure in the ford blocks it, one on the deck does not', () => {
    const s = game(BRIDGE), m = getMap(BRIDGE.id);
    const a = { x: 2, y: 3 }, b = { x: 6, y: 3 };
    expect(hasLineOfSight(s, m, a, b)).toBe(true);
    put(s.units.eldric!, 4, 3, 1);
    expect(hasLineOfSight(s, m, a, b)).toBe(true);
    put(s.units.eldric!, 4, 3);
    expect(hasLineOfSight(s, m, a, b)).toBe(false);
  });

  it('melee between the deck and the ford below is out of reach', () => {
    const s = game(BRIDGE), m = getMap(BRIDGE.id), kael = s.units.kael!;
    const foe = Object.values(s.units).find((u) => u.side === 'enemy')!;
    foe.dead = false; put(kael, 4, 3, 1); put(foe, 3, 3); kael.ap = 3;
    expect(() => validateAbility(s, m, kael, melee, { unitId: foe.id })).toThrow();
  });
});

describe('validation of tiered maps', () => {
  it('both test maps are valid', () => {
    for (const def of [CLIFF, BRIDGE]) expect(validateMapDef(def), def.id).toEqual([]);
  });
  it('reports a useless stair and a deck too low to walk under', () => {
    const bad = structuredClone(CLIFF);
    bad.id = 't_bad';
    bad.rows[1] = '#.s.....#'; // stairs moved off the cliff
    bad.deck = ['.........', '.........', '.........', '.1.......', '.........'];
    const p = validateMapDef(bad).join('\n');
    expect(p).toMatch(/no une dos alturas/);
    expect(p).toMatch(/menos de 3 niveles/);
  });
  it('reports a platform nobody can climb to and an enemy left behind its cliff', () => {
    const cut = structuredClone(CLIFF);
    cut.id = 't_cut';
    cut.rows[1] = '#.......#'; // no stairs at all
    const p = validateMapDef(cut).join('\n');
    expect(p).toMatch(/quedan aisladas/);
    expect(p).toMatch(/desnivel/);
  });
  it('old flat maps keep their shape: no elevation means level 0 everywhere', () => {
    const m = getMap('crypt_of_ashes');
    expect(m.maxLevel).toBe(0);
    expect(m.hasDeck(5, 5)).toBe(false);
  });
});

export type { GameState };
