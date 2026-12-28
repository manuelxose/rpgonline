import { describe, expect, it } from 'vitest';
import { MAPS, getMap, type MapDef } from './map';
import { validateMapDef } from './validate-map';
import { HERO_IDS, applyCommand, createGame, heroes } from './index';

const crypt = () => structuredClone(MAPS['crypt_of_ashes']!);
const setChar = (d: MapDef, x: number, y: number, ch: string) => { d.rows[y] = d.rows[y]!.slice(0, x) + ch + d.rows[y]!.slice(x + 1); };

describe('validateMapDef (map tests and the dev editor share it)', () => {
  it.each(Object.keys(MAPS))('%s is valid', (id) => expect(validateMapDef(MAPS[id]!)).toEqual([]));

  it('every door opens from both of its sides, though only the room one stands in has been seen', () => {
    const shut: string[] = [];
    for (const id of Object.keys(MAPS)) for (const door of getMap(id).initialObjects().filter((o) => o.kind === 'door')) for (const side of getMap(id).areasAround(door.x, door.y)) {
      const map = getMap(id), s = createGame({ seed: 1, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p1'])), mapId: id }), hero = heroes(s)[0]!;
      if (s.objects[door.id]!.state === 'open') continue; // the map opens it as it begins
      const at = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: door.x + dx!, y: door.y + dy! })).find((c) => map.areaAt(c.x, c.y) === side)!;
      for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id];
      for (const h of heroes(s)) h.activated = h !== hero;
      s.activeHeroId = null; s.revealedAreas = [...map.piecesOf(side)]; Object.assign(hero, { x: at.x, y: at.y });
      const r = applyCommand(s, 'p1', { type: 'interact', heroId: hero.id, objectId: door.id });
      if (!r.ok) shut.push(`${id} ${door.id} desde ${side}: ${JSON.stringify(r.error)}`);
    }
    expect(shut).toEqual([]);
  });

  it('reports layout, unit and objective problems', () => {
    const d = crypt();
    setChar(d, 0, 5, '.'); // hole in the border
    d.heroSpawns.pop();
    d.enemies.push({ defId: 'nope', x: 3, y: 3 });
    d.bossArea = 'missing';
    const p = validateMapDef(d).join('\n');
    expect(p).toMatch(/borde debe ser muro o intransitable \(0,5\)/);
    expect(p).toMatch(/4 salidas de héroe; hay 3/);
    expect(p).toMatch(/Enemigo desconocido «nope»/);
    expect(p).toMatch(/área de jefe «missing» no existe/);
  });

  it('finds unreachable areas and a boss area reachable without the gate', () => {
    const m = getMap('crypt_of_ashes');
    const gate = (() => { for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (m.char(x, y) === 'G') return { x, y }; return null; })()!;
    const door = (() => { for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (m.char(x, y) === 'D') return { x, y }; return null; })()!;
    const open = crypt();
    setChar(open, gate.x, gate.y, 'D'); // the gate becomes a plain door…
    setChar(open, door.x, door.y, 'G'); // …and some other door becomes the (only) gate
    expect(validateMapDef(open).join('\n')).toMatch(/Se llega al área del jefe/);

    const walled = crypt();
    for (let y = 1; y < m.height - 1; y++) for (let x = 1; x < m.width - 1; x++) if (m.char(x, y) === 'D') setChar(walled, x, y, '#');
    expect(validateMapDef(walled).join('\n')).toMatch(/No se puede llegar/);
  });

  it('leaves the map registry as it found it', () => {
    const before = { ...MAPS };
    validateMapDef({ ...crypt(), id: 'tmp_check' });
    expect(MAPS).toEqual(before);
  });
});
