import { describe, expect, it } from 'vitest';
import { OUTDOOR_PRESETS, dig, outdoorBlank, paintLayer, sculpt, walkableFromStart } from './world-edit';
import { GameMap, RAVEN_PASS_MAP, validateMapDef } from './index';

describe('world creator operations', () => {
  it('raises a hill, lowers it, flattens and smooths, always within 0–9', () => {
    const d = outdoorBlank(12, 10);
    sculpt(d, 5, 5, 'raise', { radius: 2, strength: 3 });
    const m = new GameMap(d);
    expect(m.levelAt(5, 5)).toBe(3);
    expect(m.levelAt(7, 5)).toBe(1); // rim weight 0.35 still lifts one level
    expect(m.levelAt(9, 5)).toBe(0);
    for (let i = 0; i < 5; i++) sculpt(d, 5, 5, 'raise', { radius: 0, strength: 3 });
    expect(new GameMap(d).levelAt(5, 5)).toBe(9);
    sculpt(d, 5, 5, 'smooth', { radius: 0, strength: 2 });
    expect(new GameMap(d).levelAt(5, 5)).toBeLessThan(9);
    sculpt(d, 5, 5, 'flatten', { radius: 3, strength: 3 }, 0);
    expect(d.elevation!.join('')).toMatch(/^0+$/);
    sculpt(d, 1, 1, 'lower', { radius: 1, strength: 3 });
    expect(new GameMap(d).levelAt(1, 1)).toBe(0);
  });

  it('paints ground, terrain and decks; an empty deck layer goes away', () => {
    const d = outdoorBlank(12, 10);
    paintLayer(d, 'ground', 4, 4, 1, 'd');
    expect(new GameMap(d).groundAt(4, 5)).toBe('dirt');
    paintLayer(d, 'rows', 6, 6, 0, 'Y');
    expect(new GameMap(d).terrainAt(6, 6).kind).toBe('tree');
    paintLayer(d, 'deck', 8, 4, 0, '4');
    expect(new GameMap(d).surfaceLevel(8, 4, 1)).toBe(4);
    paintLayer(d, 'deck', 8, 4, 0, '.');
    expect(d.deck).toBeUndefined();
  });

  it('reports what a hero can walk to: a cliff without stairs cuts off its top', () => {
    const d = outdoorBlank(12, 10);
    expect(walkableFromStart(d).has('8,6,0')).toBe(true);
    const plateau = (op: 'raise', n: number) => { for (let y = 1; y < 9; y++) for (let x = 7; x < 11; x++) sculpt(d, x, y, op, { radius: 0, strength: n }); };
    plateau('raise', 3); plateau('raise', 1); // level 4: no step, stair or ramp climbs that from 0
    expect(walkableFromStart(d).has('8,6,0')).toBe(false);
    const at = (lv: string) => { d.elevation![5] = d.elevation![5]!.slice(0, 6) + lv + d.elevation![5]!.slice(7); };
    d.rows[5] = d.rows[5]!.slice(0, 6) + '/' + d.rows[5]!.slice(7);
    at('1'); // 0→1 a step, 1→4 too steep even for a ramp
    expect(walkableFromStart(d).has('8,6,0')).toBe(false);
    at('2'); // 0→2 and 2→4, each within a ramp's two levels
    expect(walkableFromStart(d).has('8,6,0')).toBe(true);
  });

  it('the Raven Pass decks are reachable and every preset is a full environment', () => {
    const r = walkableFromStart(structuredClone(RAVEN_PASS_MAP));
    expect(r.has('18,11,1')).toBe(true);
    for (const p of Object.values(OUTDOOR_PRESETS)) expect(Object.keys(p.env)).toEqual(expect.arrayContaining(['sun', 'sky', 'fog', 'surroundings', 'heightFog', 'post']));
  });
  it('digs a lower level under raised ground and fills it back in, never under a deck', () => {
    const d = outdoorBlank(12, 10);
    sculpt(d, 5, 5, 'raise', { radius: 3, strength: 3 });
    for (let i = 0; i < 2; i++) sculpt(d, 5, 5, 'raise', { radius: 1, strength: 3 }); // a hill: 4 or more round its top
    paintLayer(d, 'deck', 1, 1, 0, '4');
    dig(d, 5, 5, 1, 0);
    dig(d, 1, 1, 0, 0); // under the deck: nothing
    dig(d, 9, 9, 0, 0); // ground too low: nothing
    const m = new GameMap(d);
    expect(m.floors()).toEqual([1, 0, -1]);
    expect(m.hasRoof(5, 5) && m.levelAt(5, 5)).toBe(0);
    expect(m.surfaceLevel(5, 5, 1)).toBeGreaterThanOrEqual(4);
    expect([m.floorOf(5, 5, 0), m.floorOf(5, 5, 1), m.floorOf(1, 1, 1), m.floorOf(1, 1, 0)]).toEqual([-1, 0, 1, 0]);
    expect([m.surfaceOn(5, 5, -1), m.surfaceOn(5, 5, 0), m.surfaceOn(5, 5, 1), m.surfaceOn(1, 1, 1), m.surfaceOn(1, 1, -1)]).toEqual([0, 1, null, 1, null]);
    expect(m.hasRoof(1, 1) || m.hasRoof(9, 9)).toBe(false);
    expect(validateMapDef(d).filter((p) => p.includes('subsuelo'))).toEqual([]);
    const top = m.surfaceLevel(5, 5, 1);
    dig(d, 5, 5, 1, null);
    expect(new GameMap(d).levelAt(5, 5)).toBe(top);
    expect(d.roof).toBeUndefined();
    paintLayer(d, 'deck', 5, 5, 0, '9');
    dig(d, 5, 5, 0, 0);
    expect(new GameMap(d).floors()).toEqual([1, 0]);
  });
  it('flags a lower level with too little rock over it', () => {
    const d = outdoorBlank(12, 10);
    d.elevation = d.elevation!.map((r, y) => (y === 5 ? r.slice(0, 5) + '1' + r.slice(6) : r));
    d.roof = d.rows.map((r, y) => (y === 5 ? '.'.repeat(5) + '3' + '.'.repeat(r.length - 6) : '.'.repeat(r.length)));
    expect(validateMapDef(d)).toContain('El subsuelo de 5,5 tiene menos de 4 niveles de roca encima.');
  });
});
