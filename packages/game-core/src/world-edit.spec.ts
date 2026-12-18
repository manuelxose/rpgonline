import { describe, expect, it } from 'vitest';
import { ENVIRONMENT_PRESETS, outdoorBlank, paintLayer, sculpt, walkableFromStart } from './world-edit';
import { GameMap, RAVEN_PASS_MAP } from './index';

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
    for (const p of Object.values(ENVIRONMENT_PRESETS)) expect(Object.keys(p.env)).toEqual(expect.arrayContaining(['sun', 'sky', 'fog', 'surroundings', 'heightFog', 'post']));
  });
});
