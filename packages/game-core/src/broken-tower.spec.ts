// The siege of the Broken Tower as data: the board is sound, each gate turns the attack, floors cross without touching.
import { describe, expect, it } from 'vitest';
import { boardEvents } from './siege';
import { HERO_IDS, MAPS, applyCommand, autoplay, computeReach, createGame, findPathAStar, getMap, linkBetween, pathToExit, reachKey, unitAt, validateMapDef, type Cell, type GameState, type Unit } from './index';

const P = 'p1', owners = Object.fromEntries(HERO_IDS.map((h) => [h, P])), ID = 'broken_tower';
const m = getMap(ID), siege = m.def.mission!.siege!;
const game = (seed = 1) => createGame({ seed, owners, mapId: ID });
const put = (u: Unit, c: Cell) => { u.x = c.x; u.y = c.y; if (c.z) u.z = c.z; else delete u.z; return u; };
const foe = (s: GameState, id: string) => Object.values(s.units).find((u) => u.defId === id)!;
const shut = (s: GameState, g: number) => siege.gates!.groups.forEach((gr, i) => gr.objects.forEach((id) => (s.objects[id]!.state = i === g ? 'closed' : 'open')));
const crosses = (s: GameState, path: Cell[]) => siege.gates!.groups.findIndex((g) => g.objects.some((id) => path.some((c) => c.x === s.objects[id]!.x && c.y === s.objects[id]!.y && !c.z)));

describe('El asedio a la Torre Quebrada', () => {
  it('the board is sound and survives being saved and loaded', () => {
    expect(validateMapDef(MAPS[ID]!)).toEqual([]);
    expect(validateMapDef(JSON.parse(JSON.stringify(MAPS[ID])))).toEqual([]);
    expect(m.floors()).toEqual([3, 2, 1, 0, -1]);
  });

  it('three ways in: with any gate shut a foot soldier still gets out, and never by that gate', () => {
    const used = new Set<number>();
    for (const g of [-1, 0, 1, 2]) {
      const s = game(), guard = foe(s, 'hollow_guard');
      for (const u of Object.values(s.units)) if (u !== guard) u.dead = true;
      shut(s, g);
      const path = pathToExit(s, m, guard)!;
      expect(path).toBeTruthy();
      const by = crosses(s, path);
      expect(by).not.toBe(g);
      used.add(by);
    }
    expect(used.size).toBeGreaterThanOrEqual(2);
  });

  it('one hero passes under the hanging bridge while another crosses it', () => {
    let s = game();
    for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
    put(s.units['kael']!, { x: 23, y: 7 }); put(s.units['sylra']!, { x: 21, y: 8, z: 1 });
    s = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 23, y: 8 } }).state;
    s = applyCommand(s, P, { type: 'endActivation', heroId: 'kael' }).state;
    s = applyCommand(s, P, { type: 'move', heroId: 'sylra', to: { x: 23, y: 8, z: 1 } }).state;
    expect([unitAt(s, 23, 8, 0)!.id, unitAt(s, 23, 8, 1)!.id]).toEqual(['kael', 'sylra']);
  });

  it('the way under the falls climbs from the gorge to the bailey, and the winged one reaches the crown', () => {
    const s = game(), guard = put(foe(s, 'hollow_guard'), { x: 9, y: 8 }), ysmar = put(foe(s, 'ysmar'), { x: 30, y: 14 });
    for (const u of Object.values(s.units)) if (u !== guard && u !== ysmar) u.dead = true;
    const path = findPathAStar(s, m, guard, { x: 24, y: 7 })!;
    expect(path.slice(1).some((c, i) => linkBetween(m, path[i]!, c)?.kind === 'tunnel')).toBe(true);
    expect(path.some((c) => m.underground(c.x, c.y, c.z))).toBe(true);
    expect(computeReach(s, m, ysmar, 20).has(reachKey(m, { x: 34, y: 5, z: 3 }))).toBe(true);
  });

  it('the breach opens the wall below and cuts the wall-walk above, and whoever stood there comes down with it', () => {
    const s = game(), guard = put(foe(s, 'hollow_guard'), { x: 16, y: 21 }), kael = put(s.units['kael']!, { x: 18, y: 21, z: 1 });
    for (const u of Object.values(s.units)) if (u !== guard && u !== kael) u.dead = true;
    const ctx = { s, map: m, events: [] } as unknown as Parameters<typeof boardEvents>[0], inside = { x: 20, y: 21 };
    const steps = () => findPathAStar(s, m, guard, inside)?.length ?? Infinity, before = steps(), hp = kael.hp;
    s.clock!.progress = 3;
    boardEvents(ctx);
    expect(s.fired).toContain('brecha');
    expect(before - steps()).toBeGreaterThan(6);
    expect([kael.x, kael.y, kael.z ?? 0]).toEqual([18, 21, 0]);
    expect(kael.hp).toBeLessThan(hp);
    expect(s.gone).toContain('17,22,1');
  });

  it('bots play it to an end', () => {
    const r = autoplay(game(2), { maxCommands: 4000 });
    expect(['victory', 'defeat']).toContain(r.state.phase);
    expect(r.state.fired).toEqual(expect.arrayContaining(['brecha', 'apoyo']));
  }, 30000);
});
