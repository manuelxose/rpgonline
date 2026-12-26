import { describe, expect, it } from 'vitest';
import { HERO_IDS, applyCommand, createGame, getMap, isWalkable, validateMapDef, type Cell, type GameState } from './index';
import { fire, run } from './encounter';
import { knockback, pathHarm, pushPreview, spawnAt } from './engine';
import { cargoCount, loadsOf, scorchLoads } from './cargo';
import { computeReach, reachKey } from './pathfinding';

const A = 'caldera_threshold', B = 'caldera_archive';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const start = (mapId = A, seed = 1, n = 4): GameState => createGame({ seed, owners, mapId, heroes: HERO_IDS.slice(0, n) });
const ctxOf = (s: GameState) => ({ s, map: getMap(s.mapId), events: [], debug: false }) as Parameters<typeof run>[0];
const calm = (s: GameState) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; s.revealedAreas = getMap(s.mapId).def.areas.map((a) => a.id); return s; };
const put = (s: GameState, id: string, c: Cell) => { const u = s.units[id]!; delete u.z; Object.assign(u, c, { ap: 2, move: 5, activated: false }); s.activeHeroId = id as never; s.phase = 'heroes'; };
const use = (s: GameState, id: string, objectId: string): GameState => {
  const o = s.objects[objectId]!, map = getMap(s.mapId);
  const c = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: o.x + dx!, y: o.y + dy! })).find((k) => isWalkable(s, map, k.x, k.y) && map.levelAt(k.x, k.y) === map.levelAt(o.x, o.y) && !Object.values(s.units).some((u) => u.id !== id && !u.dead && u.x === k.x && u.y === k.y))!;
  put(s, id, c);
  const r = applyCommand(s, 'p', { type: 'interact', heroId: id, objectId });
  expect(r.ok, `${objectId}: ${r.error}`).toBe(true);
  return r.state;
};
const reachOf = (s: GameState) => { const map = getMap(s.mapId), r = computeReach(s, map, s.units['kael']!, 999); return (c: Cell) => r.has(reachKey(map, c)); };
const deliver = (s: GameState, n: number, to = 'ark') => { for (let i = 1; i <= n; i++) { s = use(s, 'kael', `record_${i}`); s = use(s, 'kael', to); } return s; };

describe('El archivo de Arrizon', () => {
  it('los dos mapas son válidos y sobreviven a exportarse', () => {
    for (const id of [A, B]) {
      const def = getMap(id).def;
      expect(validateMapDef(def)).toEqual([]);
      expect(JSON.parse(JSON.stringify(def))).toEqual(def);
    }
  });

  it('se llega a todo lo que hay que usar, y lo cerrado sigue cerrado', () => {
    for (const id of [A, B]) {
      const s = calm(start(id)), map = getMap(id), enc = map.def.mission!.encounter!, reach = reachOf(s);
      const beside = (p: Cell) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (dx || dy) && reach({ x: p.x + dx, y: p.y + dy }) && Math.abs(map.levelAt(p.x + dx, p.y + dy) - map.levelAt(p.x, p.y)) <= 2));
      for (const p of [...enc.props!, ...(enc.cargo?.at.flat() ?? []), ...Object.values(enc.points!).flat()]) expect(beside(p), `${id} ${p.x},${p.y}`).toBe(true);
      for (const c of id === A ? [{ x: 38, y: 23 }, { x: 28, y: 12, z: 1 }] : [{ x: 4, y: 5 }]) expect(reach(c), `${id} ${c.x},${c.y}`).toBe(id === A && !!c.z);
    }
  });

  describe('la caldera', () => {
    it('hay dos caminos al elevador: el puente, con su contrapeso, y la cornisa', () => {
      const s = calm(start()), bridge = [{ x: 28, y: 12, z: 1 }, { x: 29, y: 12, z: 1 }], hall = { x: 30, y: 20 };
      s.gone = bridge.map((c) => `${c.x},${c.y},${c.z}`); // without the bridge, by the ledge
      expect(reachOf(s)(hall)).toBe(true);
      const t = use(calm(start()), 'kael', 'weight_a');
      expect([t.objects['gate_28_8']!.state, t.objects['gate_29_8']!.state]).toEqual(['open', 'open']);
      run(ctxOf(t), [{ type: 'block', cells: [{ x: 38, y: 7 }, { x: 39, y: 7 }] }]); // without the ledge, by the bridge
      expect(reachOf(t)(hall)).toBe(true);
    });

    it('por el puente y por debajo de él se pasa sin estorbarse', () => {
      const s = calm(start()), map = getMap(A);
      put(s, 'kael', { x: 28, y: 13, z: 1 }); put(s, 'sylra', { x: 28, y: 13 });
      expect([map.areaAt(28, 13, 1), map.areaAt(28, 13)]).toEqual(['puente', 'valvula']);
      expect(map.surfaceLevel(28, 13, 1) - map.surfaceLevel(28, 13)).toBe(11);
      expect(reachOf(s)({ x: 28, y: 14, z: 1 })).toBe(true);
    });

    it('andando no se cae nadie a la lava, y de un empujón sí: una vez, con su daño, y quien acaba ahí el turno queda derrotado', () => {
      const s = calm(start()), map = getMap(A), reach = reachOf(s);
      for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.terrainAt(x, y).kind === 'lava') expect(reach({ x, y }), `${x},${y}`).toBe(false);

      put(s, 'sylra', { x: 31, y: 7 }); put(s, 'kael', { x: 31, y: 8 });
      const c = ctxOf(s), kael = s.units['kael']!, hp = kael.hp;
      knockback(c, s.units['sylra']!, kael);
      expect(c.events.filter((e) => e.type === 'moved' && e.mode === 'fall')).toHaveLength(1);
      expect([kael.x, kael.y, kael.z ?? 0, map.terrainAt(kael.x, kael.y).kind]).toEqual([31, 9, 0, 'lava']);
      expect(hp - kael.hp).toBe(4); // thirteen levels, a point for every three, and nothing on top for the lava yet
      s.activeHeroId = 'kael'; kael.activated = false;
      const r = applyCommand(s, 'p', { type: 'endActivation', heroId: 'kael' }).state.units['kael']!;
      expect(r.downed).toBe(true);
      expect(map.terrainAt(r.x, r.y).kind).not.toBe('lava');
    });

    it('del puente se cae al conducto si lo hay debajo, y si no, a la lava; un enemigo también', () => {
      const s = calm(start()), c = ctxOf(s), kael = s.units['kael']!;
      put(s, 'sylra', { x: 28, y: 13, z: 1 }); put(s, 'kael', { x: 29, y: 13, z: 1 });
      knockback(c, s.units['sylra']!, kael);
      expect([kael.x, kael.y, kael.z ?? 0]).toEqual([30, 13, 0]); // the end of the duct
      spawnAt(c, 'obsidian_pilgrim', 1, [{ x: 24, y: 20 }]);
      const foe = Object.values(s.units).find((u) => u.side === 'enemy')!;
      put(s, 'sylra', { x: 25, y: 20 });
      knockback(c, s.units['sylra']!, foe);
      expect(getMap(A).terrainAt(foe.x, foe.y).kind).toBe('lava');
    });

    it('antes de empujar se sabe dónde caerá y cuánto le costará, sin tocar la partida; y antes de cruzar el fuego, que se arde', () => {
      const s = calm(start()), kael = s.units['kael']!, sylra = s.units['sylra']!;
      for (const [from, to] of [[{ x: 31, y: 7 }, { x: 31, y: 8 }], [{ x: 28, y: 13, z: 1 }, { x: 29, y: 13, z: 1 }], [{ x: 11, y: 13 }, { x: 12, y: 13 }]] as const) {
        put(s, 'sylra', from); put(s, 'kael', to); kael.hp = 14;
        const before = structuredClone(s), said = pushPreview(s, sylra, kael)!;
        expect(s).toEqual(before);
        knockback(ctxOf(s), sylra, kael);
        expect([kael.x, kael.y, kael.z ?? 0, 14 - kael.hp]).toEqual([said.to.x, said.to.y, said.to.z ?? 0, said.harm]);
        expect(said.lava).toBe(getMap(A).terrainAt(kael.x, kael.y).kind === 'lava' && !kael.z);
      }
      s.trails = [{ x: 12, y: 13, by: 'fire' }] as GameState['trails'];
      expect(pathHarm(s, getMap(A), [{ x: 11, y: 13 }, { x: 12, y: 13 }, { x: 13, y: 13 }])).toEqual({ harm: 0, burns: true });
    });

    it('los contrapesos valen en cualquier orden y el elevador espera a los dos', () => {
      for (const order of [['weight_a', 'weight_b'], ['weight_b', 'weight_a']]) {
        let s = use(calm(start()), 'kael', order[0]!);
        expect(s.objects['gate_38_21']!.state).toBe('closed');
        s = use(s, 'kael', order[1]!);
        expect(s.objects['gate_38_21']!.state).toBe('open');
        expect(s.objective.id).toBe('lift');
      }
    });

    it('la válvula cambia cómo se entra en el archivo, y perder no corta la campaña', () => {
      for (const [cold, outcome, heat] of [[true, 'cooled', 0], [false, 'open', 14]] as const) {
        let s = calm(start(A, 1, 2));
        for (const id of [...(cold ? ['valve'] : []), 'weight_a', 'weight_b']) s = use(s, 'kael', id);
        put(s, 'sylra', { x: 38, y: 23 }); put(s, 'kael', { x: 38, y: 24 });
        const c = ctxOf(s); fire(c, { type: 'enters', unit: s.units['kael']! }, s.units['kael']!);
        expect([s.mapId, s.entered, s.gauges!['heat']!.n]).toEqual([B, outcome, heat]);
        expect(getMap(B).areaAt(s.units['kael']!.x, s.units['kael']!.y)).toBe('atrio');
      }
      const s = calm(start()); fire(ctxOf(s), { type: 'clock' });
      expect([s.mapId, s.entered, s.gauges!['heat']!.n]).toEqual([B, 'setback', 28]);
      expect(getMap(B).areaAt(s.units['kael']!.x, s.units['kael']!.y)).toBe('servicio');
    });
  });

  describe('el archivo', () => {
    it('un registro se lleva a cualquiera de las dos arcas, y la semilla decide dónde están', () => {
      expect(deliver(calm(start(B)), 1).objects['record_1']!.state).toBe('out');
      expect(deliver(calm(start(B)), 1, 'hoist').objects['record_1']!.state).toBe('out');
      const spots = (seed: number) => loadsOf(start(B, seed)).map((o) => `${o.x},${o.y}`).join(' ');
      expect(spots(3)).toBe(spots(3));
      expect(new Set([1, 2, 3, 4, 5, 6].map(spots)).size).toBeGreaterThan(1);
    });

    it('el fuego avisa una vez antes de llevarse un registro, y en brazos no lo toca', () => {
      const s = calm(start(B)), c = ctxOf(s), o = s.objects['record_2']!;
      scorchLoads(c, 'rotonda');
      expect(o).toMatchObject({ state: 'closed', scorched: true });
      const t = use(structuredClone(s), 'kael', 'record_2');
      expect(t.objects['record_2']!.scorched).toBeUndefined();
      scorchLoads(ctxOf(t), 'rotonda');
      expect(t.objects['record_2']!.state).toBe('carried');
      scorchLoads(c, 'rotonda');
      expect(o.state).toBe('lost');
      expect(cargoCount(s, 'left')).toBe(4);
    });

    it('un brasero apagado deja de quemar, abre las rejas del custodio y él puede volver a encenderlo', () => {
      let s = use(calm(start(B)), 'kael', 'brazier_store');
      expect(s.objects['brazier_store']!.state).toBe('open');
      expect(['gate_14_3', 'gate_14_4', 'gate_9_8'].map((id) => s.objects[id]!.state)).toEqual(['open', 'open', 'open']);
      expect(reachOf(s)({ x: 4, y: 5 })).toBe(true);
      run(ctxOf(s), [{ type: 'close', object: 'brazier_store' }]);
      expect(s.objects['brazier_store']!.state).toBe('closed');
      s = use(s, 'kael', 'brazier_store');
      expect(s.objects['brazier_store']!.state).toBe('open');
    });

    it('las casillas que arden prenden a quien las pisa, y apagar el brasero las apaga', () => {
      const s = calm(start(B)), c = ctxOf(s);
      run(c, [{ type: 'burn', cells: [{ x: 13, y: 17 }] }]);
      put(s, 'kael', { x: 13, y: 16 });
      const r = applyCommand(s, 'p', { type: 'move', heroId: 'kael', to: { x: 13, y: 17 } });
      expect(r.state.units['kael']!.statuses.some((x) => x.id === 'burning')).toBe(true);
      expect(use(s, 'kael', 'brazier_hall').trails).toEqual([]);
    });

    it('cinco, tres, alguno o ninguno: cada cosa tiene su final', () => {
      const leave = (s: GameState) => { Object.values(s.units).filter((u) => u.side === 'hero').forEach((u, i) => put(s, u.id, { x: 15 + i, y: 30 })); fire(ctxOf(s), { type: 'enters', unit: s.units['kael']! }, s.units['kael']!); return s; };
      const ended = (s: GameState) => [s.phase, s.outcomes?.find((o) => o.startsWith(`${B}:`))];
      expect(ended(leave(use(deliver(calm(start(B)), 5), 'kael', 'brazier_hall')))).toEqual(['victory', `${B}:whole`]);
      expect(ended(leave(use(deliver(calm(start(B)), 3), 'kael', 'brazier_hall')))).toEqual(['victory', `${B}:saved`]);
      expect(leave(deliver(calm(start(B)), 3)).phase).not.toBe('victory'); // with every brazier still alight
      for (const [n, outcome] of [[1, 'partial'], [0, 'burnt']] as const) {
        const s = deliver(calm(start(B)), n); fire(ctxOf(s), { type: 'gauge', id: 'heat', from: 100, to: 100, is: 'broken' });
        expect(ended(s)).toEqual(['defeat', `${B}:${outcome}`]);
      }
    });

    it('un grupo pequeño encuentra menos gente y, en el Acto II, menos calor', () => {
      const foes = (n: number) => Object.values(start(B, 1, n).units).filter((u) => u.side === 'enemy').length;
      expect([2, 3, 4].map(foes)).toEqual([3, 5, 10]);
      expect([2, 3, 4].map((n) => Object.values(createGame({ seed: 1, owners, mapId: B, heroes: HERO_IDS.slice(0, n), act: 2 }).units).filter((u) => u.side === 'enemy').length)).toEqual([2, 4, 8]); // Act II has no need of the extra ones
      const climb = (n: number, act: 1 | 2) => { let s = calm(start(B, 1, n)); if (act === 2) s.act = 2; const was = s.gauges!['heat']!.n; fire(ctxOf(s), { type: 'start' }); for (const h of HERO_IDS.slice(0, n)) s.units[h]!.activated = true; s = applyCommand(s, 'p', { type: 'endRound' }).state; return s.gauges!['heat']!.n - was; };
      expect([[2, 1], [3, 1], [4, 1]].map(([n]) => climb(n!, 1))).toEqual([4, 5, 6]);
      expect([climb(2, 2), climb(3, 2), climb(4, 2)]).toEqual([3, 3, 6]);
    });

    it('la ceniza cierra un paso una ronda después de avisar, y lo devuelve', () => {
      const s = calm(start(B)), map = getMap(B);
      run(ctxOf(s), [{ type: 'block', cells: [{ x: 24, y: 16 }, { x: 24, y: 17 }] }]);
      expect(reachOf(s)({ x: 28, y: 15 })).toBe(true); // round by the copies
      expect(isWalkable(s, map, 24, 16)).toBe(false);
      run(ctxOf(s), [{ type: 'clear', cells: [{ x: 24, y: 16 }, { x: 24, y: 17 }] }]);
      expect(isWalkable(s, map, 24, 16)).toBe(true);
    });
  });
});
