import { describe, expect, it } from 'vitest';
import { HERO_IDS, createGame, getMap, validateMapDef, type GameState } from './index';
import { autoplay } from './bot';
import { computeReach } from './pathfinding';

const A = 'cruce_1', B = 'cruce_2';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const start = (mapId: string, seed = 1, n = 4): GameState => createGame({ seed, owners, mapId, heroes: HERO_IDS.slice(0, n) });
/** Movement points from a cell to every other, with nobody in the way: ids of areas, or `~` for the nearest water. */
function walk(mapId: string, x: number, y: number, shut: string[] = []) {
  const s = start(mapId), map = getMap(mapId);
  for (const u of Object.values(s.units)) if (u.side === 'enemy' || u.id !== 'kael') delete s.units[u.id];
  for (const o of Object.values(s.objects)) if (o.kind === 'gate' || o.kind === 'door') o.state = shut.includes(o.id) ? 'closed' : 'open';
  const hero = s.units['kael']!; delete hero.z; Object.assign(hero, { x, y });
  if (shut.length) hero.side = 'enemy'; // the heroes' own side passes through the gate of the bridge
  const cells = [...computeReach(s, map, hero, 999)].map(([k, r]) => ({ x: k % map.width, y: Math.floor(k / map.width), cost: r.cost }));
  const to = (what: string) => Math.min(...cells.filter((c) => (what === '~' ? map.char(c.x, c.y) === '~' : map.areaAt(c.x, c.y)?.replace(/_\d$/, '') === what)).map((c) => c.cost));
  return { cells, to, map };
}

describe('El cruce de Caladen', () => {
  it('los dos mapas son válidos, y la aldea lleva al puente', () => {
    for (const id of [A, B]) {
      expect(validateMapDef(getMap(id).def)).toEqual([]);
      expect(JSON.parse(JSON.stringify(getMap(id).def))).toEqual(getMap(id).def);
    }
    expect(getMap(A).def.mission!.next).toEqual({ mapId: B });
  });

  it.each([[A, 5, 28, 769], [B, 10, 6, 674]] as const)('%s: se pisan todas sus casillas, y no hay más', (id, x, y, n) => {
    const { cells, map } = walk(id, x, y);
    expect(cells.length).toBe(n);
    for (const a of map.def.areas) expect(cells.some((c) => map.areaAt(c.x, c.y) === a.id), a.id).toBe(true);
  });

  it('los recorridos miden lo que dice el encargo', () => {
    const inn = walk(A, 5, 28), camp = walk(A, 34, 29), gates = ['gate_21_6', 'gate_21_7'], path = walk(B, 39, 8), barred = walk(B, 39, 8, gates), ledge = walk(B, 13, 11, gates);
    expect(['~', 'cabana', 'casa', 'roja', 'campamento'].map(inn.to)).toEqual([11, 18, 39, 28, 33]);
    expect(camp.to('roja')).toBe(25);
    expect([barred.to('salida'), path.to('ciudad'), path.to('barbacana_puerta'), ledge.to('salida')]).toEqual([39, 35, 18, 14]);
    // with the gate barred nobody gets onto the bridge from outside
    expect(barred.to('puente')).toBe(Infinity);
  });

  it('una partida entera pasa por los dos mapas y termina', () => {
    for (const n of [2, 4]) {
      const { state } = autoplay(start(A, 3, n), { maxCommands: 6000 });
      expect(state.mapId).toBe(B);
      expect(['victory', 'defeat']).toContain(state.phase);
    }
  }, 30_000);
});
