import { describe, expect, it } from 'vitest';
import { GameMap, MAPS } from '@aoth/game-core';
import { descentRuns } from './descent';
import { FURNITURE, towerFurniture, towerPiece } from './tower-pieces';
import { bridgeTimber, onTowerRock, ropeSpan, towerBases } from './sky-tower';
import { paintedPaving, terrainShape } from './terrain';
import { fortPart, lowerFort } from './raven-fort';

describe('sky tower', () => {
  it.each([
    ['raven_tower_1', 7, 4, 6, 4],
    ['raven_tower_2', 6, 12, 6, 13],
    ['raven_tower_3', 2, 11, 3, 11],
  ] as const)('joins a playable upper floor to the stair landing on %s', (id, x, y, u, v) => {
    const map = new GameMap(MAPS[id]!);
    const shape = terrainShape(map);
    expect(map.hasDeck(u, v)).toBe(true);
    expect(map.canClimb(x, y, u, v, 0, 1)).toBe(true);
    expect(map.canClimb(u, v, x, y, 1, 0)).toBe(true);
    expect(map.def.enemies.some(e => e.z === 1 && map.hasDeck(e.x, e.y))).toBe(true);
    let overlap = 0;
    for (let j = 0; j < map.height; j++) for (let i = 0; i < map.width; i++) {
      if (!map.terrainAt(i, j).walk) continue;
      if (map.hasDeck(i, j)) expect(shape.standY(i, j, 1) - shape.standY(i, j)).toBeGreaterThanOrEqual(1.5);
      // a furnished cell is still floor of the storey
      if (map.hasDeck(i, j) || FURNITURE[map.def.deck![j]![i]!]) overlap++;
    }
    expect(overlap).toBeGreaterThan(65);
    expect(map.def.deck!.join('').split('#').length - 1).toBeGreaterThan(15);
    // every letter of the plan is a known piece, and a bed or table takes its whole run
    const letters = [...map.def.deck!.join('').replace(/[ +#]/g, '')];
    expect(letters.filter(ch => !FURNITURE[ch])).toEqual([]);
    const runs = towerFurniture(map).reduce((n, { piece }) => n + Math.round(piece.width - FURNITURE[letters.find(ch => FURNITURE[ch]!.model === piece.model)!]!.width) + 1, 0);
    expect(runs).toBe(letters.length);
  });
  it.each([
    ['raven_tower_1', 15, 5, 'winch'],
    ['raven_tower_1', 15, 14, 'winch'],
    ['raven_tower_2', 9, 2, 'bell'],
    ['raven_tower_3', 8, 1, 'throne'],
  ] as const)('anchors one model per solid footprint in %s at %i,%i', (id, x, y, model) => {
    const map = new GameMap(MAPS[id]!);
    for (let i = x - 1; i <= x + 1; i++) for (let j = y; j <= y + 1; j++) {
      expect(map.char(i, j)).toBe(model === 'throne' ? 'K' : 'T');
      expect(towerPiece(map, i, j)?.model).toBe(i === x && j === y ? model : undefined);
    }
  });
  it.each(['raven_tower_1', 'raven_tower_2'])('keeps the whole party on one rising stair inside %s', id => {
    const map = new GameMap(MAPS[id]!);
    const { runs, cells } = descentRuns(map);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ up: true, edge: false, width: 3, length: 2 });
    expect(cells.size).toBe(6);
    const shape = terrainShape(map);
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
      if (map.char(x, y) === 's') expect(shape.profile(x, y), [x, y].join(',')).toBeTruthy();
    }
  });
  it.each([
    ['raven_tower_1', [[5, 10], [7, 6], [15, 10]]],
    ['raven_tower_2', [[1, 11], [1, 7], [16, 5], [12, 8]]],
    ['raven_tower_3', [[8, 12], [8, 7], [8, 4]]],
  ] as const)('climbs successive landings without leaving %s', (id, steps) => {
    const map = new GameMap(MAPS[id]!);
    const shape = terrainShape(map);
    let level = map.levelAt(map.def.heroSpawns[0]!.x, map.def.heroSpawns[0]!.y);
    for (const [x, y] of steps) {
      expect(shape.profile(x, y)).toMatchObject({ lo: level, hi: level + 2 });
      level += 2;
    }
    expect(map.maxLevel).toBe(level);
  });

  it('climbs the three exposed flights before entering the upper stair', () => {
    const map = new GameMap(MAPS.raven_tower_2!);
    const shape = terrainShape(map);
    for (const [x, y, dy] of [[1, 11, -1], [1, 7, -1], [16, 5, 1]] as const) {
      expect(shape.profile(x, y)).toMatchObject({ dx: 0, dy });
      expect(map.terrainAt(x === 1 ? 0 : 17, y).kind).toBe('void');
    }
  });
  it('paves the courtyard and raised bridge approach without covering the steps or rope deck', () => {
    const map = new GameMap(MAPS.raven_pass!);
    const paving = paintedPaving(map, terrainShape(map));
    for (const [x, y] of [[37, 8], [41, 20], [39, 14], [43, 14]] as const) expect(paving).toContain(y * map.width + x);
    expect(paving).not.toContain(14 * map.width + 38);
    expect(paving).not.toContain(14 * map.width + 44);
    for (const i of paving) expect(map.terrainAt(i % map.width, Math.floor(i / map.width)).walk).toBe(true);
  });

  it('lowers the near curtain and keeps each round tower together during camera turns', () => {
    const map = new GameMap(MAPS.raven_pass!);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      expect(lowerFort(fortPart(36, 10)!, sx, sz)).toBe(sx < 0);
      expect(lowerFort(fortPart(42, 10)!, sx, sz)).toBe(sx > 0);
      for (const cx of [37, 42]) for (const cz of [6, 23]) {
        for (const x of [cx - 1, cx]) for (const y of [cz - 1, cz]) {
          expect(map.terrainAt(x, y).kind).toBe('wall');
          const part = fortPart(x, y)!;
          expect(part).toMatchObject({ kind: 'drum', cx, cz });
          expect(lowerFort(part, sx, sz)).toBe(cz === 23 ? sz > 0 : sz < 0);
        }
      }
    }
  });
  it('paves all three lanes from the bridge to the tower threshold and leaves the ropes clear', () => {
    const map = new GameMap(MAPS.raven_pass!);
    const rock = onTowerRock(map);
    const paving = paintedPaving(map, terrainShape(map)).filter(i => rock.has(i));
    expect(paving).toHaveLength(48);
    for (let x = 52; x <= 67; x++) for (let y = 13; y <= 15; y++) expect(paving).toContain(y * map.width + x);
  });
  it('keeps at least three boards under each step, with the snapped ends resting on opposite ropes', () => {
    const pieces = bridgeTimber(7);
    const intact = new Set<number>();
    const ends: number[] = [];
    for (const { index, board } of pieces) {
      board.computeBoundingBox();
      const { min, max } = board.boundingBox!;
      if (min.z < -.45 && max.z > .45) intact.add(index);
      if (min.z > 0 || max.z < 0) ends.push(Math.sign(min.z));
      board.dispose();
    }
    expect(ends.sort()).toEqual([-1, 1]);
    for (let x = 0; x < 7; x++) {
      expect([0, 1, 2, 3].filter(i => intact.has(x * 4 + i)).length).toBeGreaterThanOrEqual(3);
    }
  });
  it('builds one crossing and keeps the camera and feet on the eight deck cells', () => {
    const map = new GameMap(MAPS.raven_pass!), shape = terrainShape(map, -5);
    const gates = descentRuns(map).runs.filter(r => r.edge);
    expect(gates).toHaveLength(1);
    const span = ropeSpan(map, gates[0]!)!;
    const base = towerBases(map)[0]!;
    expect(base.centre.z).toBe(span.b.z);
    expect(base.centre.x - base.radius).toBeCloseTo(span.b.x + 1.58);
    expect([span.edge.x, span.a.x, span.b.x, span.a.z]).toEqual([44, 45, 52, 14.5]);
    expect(shape.ropeDeck.size).toBe(8);
    for (let x = 44; x <= 51; x++) {
      expect(shape.standY(x, 14)).toBeCloseTo(span.height(x + .5 - span.a.x));
      expect(shape.standY(x, 14, 1)).toBeCloseTo(shape.standY(x, 14));
    }
    expect(shape.standY(48, 14)).toBeCloseTo(map.groundY(43, 14) - .45);
    expect(span.height(span.length)).toBe(map.groundY(52, 14));
  });
  it('the causeway and the door stand on the tower rock; the bridge and the fort do not', () => {
    const map = new GameMap(MAPS.raven_pass!), rock = onTowerRock(map), at = (x: number, y: number) => rock.has(y * map.width + x);
    expect([at(52, 14), at(60, 13), at(67, 15)]).toEqual([true, true, true]);
    expect([at(51, 14), at(44, 14), at(43, 14), at(41, 14)]).toEqual([false, false, false, false]);
  });
});
