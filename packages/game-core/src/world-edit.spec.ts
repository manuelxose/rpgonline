import { describe, expect, it } from 'vitest';
import { OUTDOOR_PRESETS, addStorey, paintStorey, readPath, removeStorey, toggleCell, writePath, dig, duplicateMap, regrow, outdoorBlank, paintLayer, paintPath, paintRiver, sculpt, walkableFromStart } from './world-edit';
import { GameMap, HERO_IDS, MAPS, RAVEN_PASS_MAP, autoplay, burnsAway, createGame, dungeonTemplate, endingOf, getMap, mattersIn, outdoorTemplate, registerMap, undergroundTemplate, unregisterMap, validateMapDef } from './index';

describe('world creator operations', () => {
  it('raises a hill, lowers it, flattens and smooths, always within 0–35', () => {
    const d = outdoorBlank(12, 10);
    sculpt(d, 5, 5, 'raise', { radius: 2, strength: 3 });
    const m = new GameMap(d);
    expect(m.levelAt(5, 5)).toBe(3);
    expect(m.levelAt(7, 5)).toBe(1); // rim weight 0.35 still lifts one level
    expect(m.levelAt(9, 5)).toBe(0);
    for (let i = 0; i < 12; i++) sculpt(d, 5, 5, 'raise', { radius: 0, strength: 3 });
    expect(new GameMap(d).levelAt(5, 5)).toBe(35);
    sculpt(d, 5, 5, 'smooth', { radius: 0, strength: 2 });
    expect(new GameMap(d).levelAt(5, 5)).toBeLessThan(35);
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
  it('digs the lower floor under the ground, below 0, and fills it back in, never under a deck', () => {
    const d = outdoorBlank(12, 10);
    sculpt(d, 5, 5, 'raise', { radius: 0, strength: 1 }); // one cell at 1
    paintLayer(d, 'deck', 1, 1, 0, '4');
    dig(d, 5, 5, 0, 4);
    dig(d, 6, 5, 0, 5);
    dig(d, 1, 1, 0, 4); // under the deck: nothing
    dig(d, 7, 5, 0, 2); // too shallow for a figure: dug to the least depth that fits one
    const m = new GameMap(d);
    expect(m.floors()).toEqual([1, 0, -1]);
    expect([m.levelAt(5, 5), m.surfaceLevel(5, 5, 1), m.levelAt(6, 5), m.levelAt(7, 5)]).toEqual([-3, 1, -5, -4]);
    expect(d.elevation![5]!.slice(5, 8)).toBe('ced');
    expect([m.floorOf(5, 5, 0), m.floorOf(5, 5, 1), m.floorOf(1, 1, 1), m.floorOf(1, 1, 0)]).toEqual([-1, 0, 1, 0]);
    expect([m.surfaceOn(5, 5, -1), m.surfaceOn(5, 5, 0), m.surfaceOn(5, 5, 1), m.surfaceOn(1, 1, 1), m.surfaceOn(1, 1, -1)]).toEqual([0, 1, null, 1, null]);
    expect(m.hasRoof(1, 1)).toBe(false);
    expect(validateMapDef(d).filter((p) => p.includes('subsuelo'))).toEqual([]);
    sculpt(d, 5, 5, 'raise', { radius: 0, strength: 1 }); // sculpting a dug cell reads it under 0
    expect(new GameMap(d).levelAt(5, 5)).toBe(-2);
    dig(d, 5, 5, 2, null);
    expect(new GameMap(d).levelAt(5, 5)).toBe(1);
    expect(d.roof).toBeUndefined();
  });
  it('flags a lower level with too little rock over it', () => {
    const d = outdoorBlank(12, 10);
    d.elevation = d.elevation!.map((r, y) => (y === 5 ? r.slice(0, 5) + '1' + r.slice(6) : r));
    d.roof = d.rows.map((r, y) => (y === 5 ? '.'.repeat(5) + '3' + '.'.repeat(r.length - 6) : '.'.repeat(r.length)));
    expect(validateMapDef(d)).toContain('El subsuelo de 5,5 tiene menos de 4 niveles de roca encima.');
  });
  it('traces a river and a path, and the ground around them works itself out', () => {
    const d = outdoorBlank(16, 12);
    paintLayer(d, 'rows', 12, 3, 1, 'Y');
    for (let y = 1; y <= 10; y++) paintRiver(d, 6, y, 2);
    paintPath(d, 12, 3, 0);
    const m = new GameMap(d);
    expect([d.rows[5]!.slice(4, 9), d.rows[3]![12]]).toEqual(['~www~', '.']); // deep in the middle, the tree on the path cleared
    expect([m.groundAt(3, 5), m.groundAt(2, 5), m.groundAt(11, 8), m.groundAt(12, 3), m.groundAt(12, 2)]).toEqual(['wet', 'mud', 'grass', 'dirt', 'forest_floor']);
    expect(validateMapDef(d).filter((p) => p.includes('Suelo'))).toEqual([]);
  });
  it('stacks storeys and, taking one away, keeps what stood over it on its own floor', () => {
    const d = outdoorBlank(12, 10);
    const a = addStorey(d, 4, 'Primera'), b = addStorey(d, 8);
    paintStorey(d, a, 5, 5, 1, '+');
    paintStorey(d, b, 5, 5, 0, '+');
    expect(new GameMap(d).surfaces(5, 5)).toEqual([0, 2, 3]);
    toggleCell(d, ['links', 0, 'cells'], { x: 5, y: 5, z: 2 });
    toggleCell(d, ['links', 0, 'cells'], { x: 5, y: 5, z: 3 });
    toggleCell(d, ['links', 0, 'cells'], { x: 6, y: 5 });
    toggleCell(d, ['links', 0, 'cells'], { x: 6, y: 5, z: 0 }); // a second click takes it out
    d.enemies = [{ defId: 'crypt_rat', x: 5, y: 5, z: 3 }, { defId: 'crypt_rat', x: 6, y: 5, z: 2 }];
    removeStorey(d, a);
    expect(readPath(d, ['links', 0, 'cells'])).toEqual([{ x: 5, y: 5, z: 2 }]);
    expect(d.enemies).toEqual([{ defId: 'crypt_rat', x: 5, y: 5, z: 2 }]);
    expect(new GameMap(d).surfaceLevel(5, 5, 2)).toBe(8);
    writePath(d, ['mission', 'siege', 'breach', 'limit'], 6);
    expect(d.mission!.siege!.breach!.limit).toBe(6);
    writePath(d, ['mission', 'siege'], undefined);
    expect(d.mission).toEqual({});
  });
});

describe('vegetación, plantillas y copias', () => {
  it.each([['exterior', outdoorTemplate], ['subsuelo', undergroundTemplate], ['mazmorra', dungeonTemplate]] as const)('la plantilla de %s es un encuentro válido que un grupo puede terminar', (_n, make) => {
    const d = make();
    expect(validateMapDef(d)).toEqual([]);
    expect(JSON.parse(JSON.stringify(d))).toEqual(JSON.parse(JSON.stringify(make()))); // no hidden randomness
    registerMap(d);
    try {
      const ends = [1, 2, 3].map((seed) => autoplay(createGame({ seed, mapId: d.id, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p'])), heroes: ['kael', 'sylra', 'eldric', 'maelis'] })).state.phase);
      for (const p of ends) expect(['victory', 'defeat']).toContain(p);
    } finally { unregisterMap(d.id); }
  });

  it('la mazmorra de plantilla enseña sus finales, sus llegadas y su premio, y siempre se acaba', () => {
    const d = dungeonTemplate(), enc = d.mission!.encounter!;
    expect(Object.values(enc.outcomes!).map((o) => o.scene).sort()).toEqual(['buried', 'dark', 'flight', 'light']);
    expect([mattersIn(enc, 'sunk_lantern'), burnsAway(enc, 'ashen_cultist')]).toEqual([true, true]);
    registerMap(d);
    try {
      const from = new Set<string>(), told = new Set<string>(), kept = new Set<string>();
      for (const [seed, n] of [[23, 2], [5, 3], [6, 4], [4, 4]] as const) { // 23: two heroes who fall and stand up by turns; 5 and 6 end badly and half badly
        const { state, events } = autoplay(createGame({ seed, mapId: d.id, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p'])), heroes: HERO_IDS.slice(0, n) }));
        expect(['victory', 'defeat']).toContain(state.phase);
        expect(state.round).toBeLessThan(30);
        for (const e of events) if (e.type === 'spawned' && e.from) from.add(e.from);
        const end = endingOf(state, getMap(d.id))!;
        told.add(end.title!); kept.add(end.prizes[0]!.to);
      }
      expect([...from].sort()).toEqual(['flame', 'grave', 'road']);
      expect(told.size).toBeGreaterThan(1);
      expect(kept.has('heroes')).toBe(true);
    } finally { unregisterMap(d.id); }
  });

  it('regenerar cambia el bosque y nada más, y nunca corta el paso', () => {
    const a = structuredClone(MAPS['rellegar_ford']!), b = structuredClone(a);
    for (const seed of [1, 2, 3, 4]) {
      regrow(b, 'forest', 0.5, seed);
      expect(validateMapDef(b)).toEqual([]);
      a.rows.forEach((r, y) => [...r].forEach((c, x) => { if (!'Y&.'.includes(c)) expect(b.rows[y]![x], `${x},${y}`).toBe(c); }));
      expect({ ...b, rows: 0 }).toEqual({ ...a, rows: 0 });
    }
    const again = structuredClone(a);
    regrow(again, 'forest', 0.5, 4);
    expect(again.rows).toEqual(b.rows);
  });

  it('una copia no comparte nada con el original', () => {
    const a = MAPS['rellegar_archives']!, c = duplicateMap(a);
    expect(c.id).toBe('rellegar_archives_copia');
    expect(validateMapDef(c)).toEqual([]);
    c.mission!.encounter!.supports![0]!.integrity = 9;
    expect(a.mission!.encounter!.supports![0]!.integrity).toBe(4);
  });
});
