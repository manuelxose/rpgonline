import { describe, expect, it } from 'vitest';
import { ENVIRONMENT_PRESETS, outerEdges, validateEnvironment, type UndergroundEnvironment } from './environment';
import { DRAFT_MAP_ID, MAPS, getMap, registerMap, unregisterMap, type MapDef } from './map';
import { validateMapDef } from './validate-map';

describe('underground environments', () => {
  it('keeps the preset on a copied scenario, across a JSON round trip and board registration', () => {
    const mine = MAPS.mother_vein;
    const draft: MapDef = JSON.parse(JSON.stringify(mine));
    draft.id = DRAFT_MAP_ID;
    draft.environment!.foreground = '/assets/underground/crypt.webp';
    draft.environment!.overrides = [{ ...outerEdges(draft.rows)[0], module: 'forge' }];
    expect(mine.environment!.foreground).toBeUndefined();
    expect(validateMapDef(draft)).toEqual([]);
    registerMap(JSON.parse(JSON.stringify(draft)));
    try {
      expect(getMap(DRAFT_MAP_ID).def.environment).toEqual({ preset: mine.id, ...ENVIRONMENT_PRESETS[mine.id],
        foreground: '/assets/underground/crypt.webp', overrides: draft.environment!.overrides });
      expect(getMap(DRAFT_MAP_ID).def.rows).toEqual(mine.rows);
    } finally { unregisterMap(DRAFT_MAP_ID); }
  });

  it('leaves legacy maps, forests and the city alone', () => {
    expect(validateMapDef({ ...MAPS.crypt_of_ashes, environment: undefined })).toEqual([]);
    for (const id of ['brasal_breach', 'hollow_tree', 'cart_road']) expect(MAPS[id].environment).toBeUndefined();
    expect(Object.keys(ENVIRONMENT_PRESETS)).toHaveLength(8);
  });

  it('detects outward-facing edges but skips inner walls and wall levers', () => {
    const edges = outerEdges(['#######', '#..#..#', '#..L..#', '#.....#', '#######']);
    expect(edges).toContainEqual({ x: 1, y: 1, face: 'W' });
    expect(edges).toContainEqual({ x: 5, y: 3, face: 'S' });
    expect(edges).not.toContainEqual({ x: 2, y: 1, face: 'E' });
    expect(edges).not.toContainEqual({ x: 4, y: 2, face: 'W' });
    expect(edges).toHaveLength(15);
  });

  it('rejects unsafe images, invalid settings and ambiguous placements from JSON', () => {
    const rows = MAPS.crypt_of_ashes.rows;
    const edge = { x: 1, y: 1, face: 'N', module: 'mine' };
    for (const env of [
      { preset: '__proto__' }, { theme: 'unknown' }, { ambient: NaN }, { scale: 0 }, { rotation: -181 },
      { particles: '1' }, { fogColor: '#aaa' }, { visible: 1 }, { background: '//example.org/x.png' },
      { foreground: '/assets/../file.png' }, { foreground: 'data:image/svg+xml;base64,AABB' },
      { overrides: [edge, edge] }, { overrides: [{ ...edge, face: 'E' }] }, { overrides: [null] },
    ]) expect(validateEnvironment(env as UndergroundEnvironment, rows).length).toBeGreaterThan(0);
  });
});
