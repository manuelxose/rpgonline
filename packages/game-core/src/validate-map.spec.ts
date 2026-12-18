import { describe, expect, it } from 'vitest';
import { MAPS, getMap, type MapDef } from './map';
import { validateMapDef } from './validate-map';

const crypt = () => structuredClone(MAPS['crypt_of_ashes']!);
const setChar = (d: MapDef, x: number, y: number, ch: string) => { d.rows[y] = d.rows[y]!.slice(0, x) + ch + d.rows[y]!.slice(x + 1); };

describe('validateMapDef (map tests and the dev editor share it)', () => {
  it.each(Object.keys(MAPS))('%s is valid', (id) => expect(validateMapDef(MAPS[id]!)).toEqual([]));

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
