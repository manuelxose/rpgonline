import { describe, expect, it } from 'vitest';
import { GameMap, HERO_IDS, applyCommand, autoplay, createGame, encounterProblems, getMap, isWalkable, redactState, supportsLeft, validateMapDef, type GameState } from './index';
import { besideSupport, crack, encounterOf, fire, run } from './encounter';
import { hasLineOfSight } from './pathfinding';
import { runHollowTurn } from './engine';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const party = ['kael', 'sylra', 'eldric', 'maelis'] as const;
const start = (mapId: string, seed = 1, n = 4): GameState => createGame({ seed, owners, mapId, heroes: party.slice(0, n) as never });
const ctxOf = (s: GameState) => ({ s, map: getMap(s.mapId), events: [], debug: false }) as Parameters<typeof run>[0];
/** Puts a hero anywhere with a fresh action, so a test asks only about the rule it names. */
const put = (s: GameState, id: string, x: number, y: number) => { Object.assign(s.units[id]!, { x, y, ap: 2, move: 5 }); s.activeHeroId = id as never; s.phase = 'heroes'; };

describe('los dos encuentros de Rellegar', () => {
  it.each(['rellegar_ford', 'rellegar_archives'])('%s es válido y sobrevive a exportarse', (id) => {
    const def = getMap(id).def;
    expect(validateMapDef(def)).toEqual([]);
    expect(JSON.parse(JSON.stringify(def))).toEqual(def);
  });

  it('comparten el valle casilla a casilla fuera de los archivos', () => {
    const a = getMap('rellegar_ford'), b = getMap('rellegar_archives');
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) if (!b.hasRoof(x, y) && !a.hasRoof(x, y) && y >= 20) {
      expect([b.char(x, y), b.levelAt(x, y), b.groundAt(x, y)], `${x},${y}`).toEqual([a.char(x, y), a.levelAt(x, y), a.groundAt(x, y)]);
    }
  });

  it('los fardos esconden una sola llave, repartida por la semilla, y el cliente no ve cuál', () => {
    const where = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const s = start('rellegar_ford', seed), keys = Object.values(s.objects).filter((o) => o.holds === 'key');
      expect(keys).toHaveLength(1);
      where.add(keys[0]!.id);
      const seen = redactState(s, {});
      for (const o of Object.values(seen.objects)) if (o.kind === 'cache') expect(o.holds, o.id).toBeUndefined();
    }
    expect(where.size).toBeGreaterThan(2);
  });

  it('abrir un fardo gasta la acción; la llave cae con su portador y otro la recoge', () => {
    let s = start('rellegar_ford', 3);
    const key = Object.values(s.objects).find((o) => o.holds === 'key')!;
    s.objects[key.id]!.x = 12; s.objects[key.id]!.y = 31;
    put(s, 'kael', 12, 32);
    const def = encounterOf(getMap(s.mapId))!.props!.find((p) => p.id === key.id)!;
    for (let i = 0; i < 20 && s.objects[key.id]!.state === 'closed'; i++) { put(s, 'kael', 12, 32); const r = applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: key.id }); expect(r.ok).toBe(true); expect(r.state.units['kael']!.ap).toBe(1); s = r.state; }
    void def;
    expect(s.units['kael']!.inventory).toContain('bronze_key');
    run(ctxOf(s), [{ type: 'hurt', n: 99 }], s.units['kael']!);
    expect(s.units['kael']!.inventory).not.toContain('bronze_key');
    put(s, 'sylra', 13, 32);
    const r = applyCommand(s, 'p', { type: 'interact', heroId: 'sylra', objectId: 'drop_bronze_key' });
    expect(r.ok && r.state.units['sylra']!.inventory).toContain('bronze_key');
  });

  it('la puerta pide la llave y solo se abre con ella o con la caída de Splig', () => {
    const s = start('rellegar_ford');
    put(s, 'kael', 14, 14);
    s.revealedAreas.push('umbral');
    const no = applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: 'lock' });
    expect(no.ok).toBe(false);
    s.units['kael']!.inventory.push('bronze_key');
    const yes = applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: 'lock' });
    expect(yes).toMatchObject({ ok: true });
    expect(yes.ok && yes.state.objects['gate_14_13']!.state).toBe('open');
    const t = start('rellegar_ford');
    fire(ctxOf(t), { type: 'killed', defId: 'splig' });
    expect(t.objects['gate_14_13']!.state).toBe('open');
  });

  it.each([['canal', 7, 17], ['key', 14, 14], ['forced', 14, 14]] as const)('entrar por «%s» cambia dónde y contra quién empieza el archivo', (how, x, y) => {
    const s = start('rellegar_ford');
    s.phase = 'heroes';
    const ctx = ctxOf(s);
    run(ctx, [{ type: 'end', by: how === 'forced' ? 'hollow' : 'heroes', outcome: how }]);
    expect(s.mapId).toBe('rellegar_archives');
    expect(s.outcomes).toEqual([`rellegar_ford:${how}`]);
    expect([s.units['kael']!.x, s.units['kael']!.y]).toEqual([x, y]);
    expect(s.objects['gate_14_13']!.state).toBe(how === 'canal' ? 'closed' : 'open');
    expect(s.objects['pillar_gate']!.hp).toBe(how === 'forced' ? 2 : 4);
    expect(Object.values(s.units).some((u) => u.defId.startsWith('goblin'))).toBe(how === 'forced');
  });
});

describe('derrumbe', () => {
  it('un pilar que cae cierra casillas, abre otras, corta la vista y puede apuntalarse antes', () => {
    const s = start('rellegar_archives'), map = getMap(s.mapId), ctx = ctxOf(s), p = s.objects['pillar_gate']!;
    expect(isWalkable(s, map, p.x, p.y)).toBe(false);
    expect(besideSupport(s, map, p).length).toBeGreaterThan(0);
    crack(ctx, p, 2);
    expect([p.hp, p.state]).toEqual([2, 'cracked']);
    let t: GameState = s;
    for (let i = 0; i < 30 && t.objects['pillar_gate']!.hp === 2; i++) { put(t, 'kael', 16, 10); const r = applyCommand(t, 'p', { type: 'interact', heroId: 'kael', objectId: 'pillar_gate' }); expect(r.ok).toBe(true); t = r.state; }
    expect(t.objects['pillar_gate']!.hp).toBe(3);
    expect(isWalkable(s, map, 14, 12)).toBe(true);
    expect(isWalkable(s, map, 7, 16)).toBe(false);
    const clear = hasLineOfSight(s, map, { x: 14, y: 11 }, { x: 14, y: 13 });
    crack(ctx, p, 9);
    expect(isWalkable(s, map, 14, 12)).toBe(false); // the stair is shut
    expect(isWalkable(s, map, 7, 16)).toBe(true); // and the intake is open
    expect(clear && !hasLineOfSight(s, map, { x: 14, y: 11 }, { x: 14, y: 13 })).toBe(true);
  });

  it('el agua que entra cuesta el doble y sin pilares gana el Hueco, con su desenlace', () => {
    const s = start('rellegar_archives'), ctx = ctxOf(s);
    crack(ctx, s.objects['pillar_canal']!, 9);
    expect(s.flood!['10,11']).toBe(true);
    for (const id of ['pillar_west', 'pillar_east', 'pillar_gate']) crack(ctx, s.objects[id]!, 9);
    expect(supportsLeft(s)).toBe(0);
    expect(s.phase).toBe('defeat');
    expect(s.outcomes).toEqual(['rellegar_archives:buried']);
  });

  it('siempre queda una salida transitable desde la sala, caiga el pilar que caiga', () => {
    const ids = ['pillar_west', 'pillar_east', 'pillar_canal', 'pillar_gate'];
    for (let m = 0; m < 15; m++) {
      const s = start('rellegar_archives'), ctx = ctxOf(s), map = getMap(s.mapId);
      for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
      ids.forEach((id, i) => { if (m & (1 << i)) crack(ctx, s.objects[id]!, 9); });
      for (const o of Object.values(s.objects)) if (o.kind === 'door' || o.kind === 'gate') o.state = 'open';
      const seen = new Set(['15,9']), queue = [[15, 9]];
      while (queue.length) { const [x, y] = queue.shift()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x! + dx!, ny = y! + dy!; if (!seen.has(`${nx},${ny}`) && isWalkable(s, map, nx, ny) && map.canClimb(x!, y!, nx, ny)) { seen.add(`${nx},${ny}`); queue.push([nx, ny]); } } }
      expect(seen.has('14,14') || seen.has('7,17'), `máscara ${m}`).toBe(true);
    }
  });
});

describe('pisos', () => {
  it('nadie ve ni pasa a través del techo de los archivos', () => {
    const map = getMap('rellegar_archives'), s = start('rellegar_archives');
    expect(map.floorOf(15, 9)).toBe(-1);
    expect(map.floorOf(15, 9, 1)).toBe(0);
    expect(hasLineOfSight(s, map, { x: 15, y: 9, z: 1 }, { x: 16, y: 9 })).toBe(false);
    expect(map.canClimb(15, 9, 15, 10, 1, 0)).toBe(false);
    // neither from the roof nor from the bare rock beside a room, however near
    for (let y = 1; y < 20; y++) for (let x = 1; x < 29; x++) if (map.terrainAt(x, y).walk && map.floorOf(x, y) === 0 && !(x >= 14 && x <= 15 && y >= 13 && y <= 16)) {
      for (const [tx, ty] of [[15, 3], [12, 3], [15, 9], [5, 6], [24, 5], [23, 13], [7, 12]]) expect(hasLineOfSight(s, map, { x, y }, { x: tx!, y: ty! }), `${x},${y} → ${tx},${ty}`).toBe(false);
    }
    s.objects['gate_14_13']!.state = 'open';
    expect(hasLineOfSight(s, map, { x: 14, y: 14 }, { x: 14, y: 11 })).toBe(true); // down the stair, through the open gate
  });
});

it('un encuentro mal escrito se explica en vez de romper', () => {
  const def = structuredClone(getMap('rellegar_ford').def);
  def.mission!.encounter!.triggers!.push({ id: 'roto', on: { type: 'opened', prop: 'nada' }, do: [{ type: 'spawn', defId: 'dragon', at: 'cielo' }, { type: 'say', text: 'mudo' }] });
  const out = encounterProblems(new GameMap(def)).join('\n');
  for (const word of ['nada', 'dragon', 'cielo', 'mudo']) expect(out).toContain(word);
});

it('un turno del Hueco completo no rompe ninguno de los dos', () => {
  for (const id of ['rellegar_ford', 'rellegar_archives']) for (const n of [2, 3, 4]) {
    const s = start(id, 5, n);
    for (const u of Object.values(s.units)) u.awake = true;
    s.phase = 'enemies';
    runHollowTurn(ctxOf(s));
    expect(['heroes', 'enemies', 'victory', 'defeat']).toContain(s.phase);
  }
});

it.each([[1, 2], [2, 3], [3, 4]] as const)('la partida automática (semilla %i, %i héroes) recorre los dos encuentros y termina', (seed, n) => {
  const { state } = autoplay(start('rellegar_ford', seed, n), { maxCommands: 4000 });
  expect(state.mapId, JSON.stringify([state.round, state.objective, state.outcomes])).toBe('rellegar_archives');
  expect(['victory', 'defeat'], JSON.stringify([state.round, state.objective, state.outcomes, state.units['kael']])).toContain(state.phase);
  expect(state.outcomes!.length).toBeGreaterThanOrEqual(2);
}, 40000);
