import { describe, expect, it } from 'vitest';
import { GameMap, HERO_IDS, MAPS, applyCommand, autoplay, createGame, adrift, encounterProblems, getMap, isWalkable, redactState, supportsLeft, undergroundTemplate, validateMapDef, type GameState } from './index';
import { besideSupport, burnsAway, crack, encounterOf, endingOf, fire, mattersIn, run } from './encounter';
import { hasLineOfSight, rockBetween } from './pathfinding';
import { dealDamage, runHollowTurn, turnOrder } from './engine';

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

  it('el agua del canal está toda a la misma altura, y el muelle por encima', () => {
    const map = getMap('rellegar_archives'), wet = (x: number, y: number) => ['water', 'deep'].includes(map.terrainAt(x, y).kind);
    for (let y = 15; y < 29; y++) for (let x = 2; x < 16; x++) {
      if (wet(x, y)) expect(map.levelAt(x, y), `agua ${x},${y}`).toBe(-2);
      else if (y > 21 && map.terrainAt(x, y).kind === 'floor') expect(map.levelAt(x, y), `muelle ${x},${y}`).toBeGreaterThan(-2);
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

  it('quien lleva la llave gana solo con entrar en la escalera; sin ella hace falta todo el grupo', () => {
    const won = start('rellegar_ford');
    won.units['kael']!.inventory.push('bronze_key');
    put(won, 'sylra', 14, 16);
    fire(ctxOf(won), { type: 'enters', unit: won.units['sylra']! }, won.units['sylra']!);
    expect(won.mapId).toBe('rellegar_ford'); // somebody else's key opens nothing
    put(won, 'kael', 14, 17);
    const r = applyCommand(won, 'p', { type: 'move', heroId: 'kael', to: { x: 15, y: 16 } });
    expect(r).toMatchObject({ ok: true, state: { mapId: 'rellegar_archives', outcomes: ['rellegar_ford:key', 'rellegar_ford:carries:bronze_key'] } });
    const s = start('rellegar_ford');
    fire(ctxOf(s), { type: 'killed', defId: 'splig' });
    expect(s.objects['gate_14_13']!.state).toBe('open');
    put(s, 'kael', 14, 16);
    fire(ctxOf(s), { type: 'enters', unit: s.units['kael']! }, s.units['kael']!);
    expect(s.mapId).toBe('rellegar_ford');
  });

  it('si el grupo ya está en la escalera cuando cae Splig, o la llave se recoge allí, el encuentro acaba sin dar otro paso', () => {
    const s = start('rellegar_ford');
    party.forEach((h, i) => put(s, h, 14 + (i % 2), 15 + (i >> 1)));
    fire(ctxOf(s), { type: 'killed', defId: 'splig' });
    expect(s.outcomes).toEqual(['rellegar_ford:splig']);
    const t = start('rellegar_ford');
    put(t, 'kael', 14, 16); t.revealedAreas.push('atrio', 'umbral');
    t.objects['drop_bronze_key'] = { id: 'drop_bronze_key', kind: 'cache', x: 14, y: 17, state: 'closed', look: 'satchel', holds: 'bronze_key', known: true };
    const r = applyCommand(t, 'p', { type: 'interact', heroId: 'kael', objectId: 'drop_bronze_key' });
    expect(r).toMatchObject({ ok: true, state: { outcomes: ['rellegar_ford:key', 'rellegar_ford:carries:bronze_key'] } });
  });

  it('en cada turno del Hueco la corriente se lleva el fardo que eligió el grupo, lo enseña y lo deja en el estanque', () => {
    let s = start('rellegar_ford');
    const map = getMap(s.mapId);
    expect(adrift(s, map)).toHaveLength(5);
    expect(s.revealedAreas).toContain('vado'); // the choice is made with the five in sight
    expect(applyCommand(s, 'nadie', { type: 'mark', objectId: 'bundle_reeds' }).ok).toBe(false);
    expect(applyCommand(s, 'p', { type: 'mark', objectId: 'scout' }).ok).toBe(false);
    const r = applyCommand(s, 'p', { type: 'mark', objectId: 'bundle_reeds' });
    expect(r).toMatchObject({ ok: true, state: { marked: 'bundle_reeds', activeHeroId: null } });
    s = r.state;
    const ctx = ctxOf(s);
    fire(ctx, { type: 'hollow' });
    expect(ctx.events).toContainEqual({ type: 'drifted', objectId: 'bundle_reeds', from: { x: 1, y: 24 }, to: { x: 25, y: 29 } });
    expect(s.objects['bundle_reeds']).toMatchObject({ x: 25, y: 29, state: 'closed', known: true });
    expect(redactState(s, {}).objects['bundle_reeds']!.holds).toBeTruthy();
    expect(s.marked).toBeUndefined();
    expect(applyCommand(s, 'p', { type: 'mark', objectId: 'bundle_reeds' }).ok).toBe(false);
    // left to the river, the rest go one a turn until none is left, each to a cell of its own
    for (let i = 0; i < 6; i++) fire(ctxOf(s), { type: 'hollow' });
    expect(adrift(s, map)).toEqual([]);
    const at = Object.values(s.objects).filter((o) => o.pool === 'fardos').map((o) => `${o.x},${o.y}`);
    expect(new Set(at).size).toBe(5);
    expect(at.every((c) => map.areaAt(...(c.split(',').map(Number) as [number, number])) === 'estanque')).toBe(true);
  });

  it('el golpe que derriba a Splig se cuenta antes que la puerta que abre', () => {
    const s = start('rellegar_ford'), splig = Object.values(s.units).find((u) => u.defId === 'splig')!, ctx = ctxOf(s);
    dealDamage(ctx, splig, 99, 'kael', true);
    const kinds = ctx.events.map((e) => e.type);
    expect(kinds).toContain('object');
    expect(kinds.indexOf('damage')).toBeLessThan(kinds.indexOf('object'));
    expect(s.objects['gate_14_13']!.state).toBe('open');
  });

  it('cada turno del Hueco llega un arquero por el camino, hasta el límite del grupo, y la sexta ronda es la última', () => {
    const s = start('rellegar_ford'), archers = () => Object.values(s.units).filter((u) => u.defId === 'goblin_archer' && !u.dead).length;
    expect([archers(), s.clock!.limit]).toEqual([5, 6]);
    fire(ctxOf(s), { type: 'hollow' });
    expect(archers()).toBe(5);
    for (const u of Object.values(s.units)) if (u.defId === 'goblin_archer') u.dead = true;
    for (const n of [1, 2, 3]) { const ctx = ctxOf(s); fire(ctx, { type: 'hollow' }); expect(archers()).toBe(n); expect(ctx.events).toContainEqual(expect.objectContaining({ type: 'spawned', from: 'road' })); }
  });

  it.each([[2, 2], [3, 3], [4, 4]] as const)('con %i héroes hay %i sitios donde buscar', (n, spots) => {
    const s = start('rellegar_ford', 1, n);
    expect(['scout', 'ledger', 'tracks', 'saddlebag'].filter((id) => s.objects[id])).toHaveLength(spots);
  });

  it.each([['canal', 4, 30], ['key', 20, 24], ['forced', 20, 24]] as const)('entrar por «%s» cambia dónde y contra quién empieza el archivo', (how, x, y) => {
    const s = start('rellegar_ford');
    s.phase = 'heroes';
    const ctx = ctxOf(s);
    run(ctx, [{ type: 'end', by: how === 'forced' ? 'hollow' : 'heroes', outcome: how }]);
    expect(s.mapId).toBe('rellegar_archives');
    expect(s.outcomes).toEqual([`rellegar_ford:${how}`]);
    expect([s.units['kael']!.x, s.units['kael']!.y]).toEqual([x, y]);
    expect(isWalkable(s, getMap(s.mapId), 5, 29)).toBe(how === 'canal'); // the intake they came in by stays open
    expect(s.objects['pillar_library']!.hp).toBe(how === 'forced' ? 2 : 4);
    // a new board begins with the heroes' round, whatever round the campaign is on
    s.round = s.since = 9; delete s.order;
    expect(turnOrder(s).slice(0, 4).every((id) => s.units[id]!.side === 'hero')).toBe(true);
  });
});

describe('derrumbe', () => {
  it('un pilar que cae cierra casillas, abre otras y puede apuntalarse antes', () => {
    const s = start('rellegar_archives'), map = getMap(s.mapId), ctx = ctxOf(s), p = s.objects['pillar_stair']!;
    expect(isWalkable(s, map, p.x, p.y)).toBe(false);
    expect(besideSupport(s, map, p).length).toBeGreaterThan(0);
    crack(ctx, p, 2);
    expect([p.hp, p.state]).toEqual([2, 'cracked']);
    s.revealedAreas.push('escalera');
    let t: GameState = s;
    for (let i = 0; i < 30 && t.objects['pillar_stair']!.hp === 2; i++) { put(t, 'kael', 18, 25); const r = applyCommand(t, 'p', { type: 'interact', heroId: 'kael', objectId: 'pillar_stair' }); expect(r.ok).toBe(true); t = r.state; }
    expect(t.objects['pillar_stair']!.hp).toBe(3);
    expect([isWalkable(s, map, 20, 22), isWalkable(s, map, 5, 29)]).toEqual([true, false]);
    crack(ctx, p, 9);
    expect([isWalkable(s, map, 20, 22), isWalkable(s, map, 5, 29)]).toEqual([false, true]); // the stair is shut and the intake open
  });

  it('el agua que entra cuesta el doble y sin pilares gana el Hueco, con su desenlace', () => {
    const s = start('rellegar_archives'), ctx = ctxOf(s);
    crack(ctx, s.objects['pillar_armoury']!, 9);
    expect(s.flood!['8,20']).toBe(true);
    for (const id of ['pillar_library', 'pillar_hall', 'pillar_stair']) crack(ctx, s.objects[id]!, 9);
    expect(supportsLeft(s)).toBe(0);
    expect(s.phase).toBe('defeat');
    expect(s.outcomes).toEqual(['rellegar_archives:buried']);
  });

  it('caiga lo que caiga, de cada sala se llega a una salida', () => {
    const def = encounterOf(getMap('rellegar_archives'))!, ids = def.supports!.map((p) => p.id);
    for (let m = 0; m < 15; m++) {
      const s = start('rellegar_archives'), ctx = ctxOf(s), map = getMap(s.mapId);
      for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
      ids.forEach((id, i) => { if (m & (1 << i)) crack(ctx, s.objects[id]!, 9); });
      for (const from of ['9,4', '11,4', '22,5', '20,14', '8,12', '14,22', '3,20', '20,25', '5,31']) {
        const seen = new Set([from]), queue = [from.split(',').map(Number)];
        while (queue.length) { const [x, y] = queue.shift()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x! + dx!, ny = y! + dy!; if (!seen.has(`${nx},${ny}`) && isWalkable(s, map, nx, ny) && map.canClimb(x!, y!, nx, ny)) { seen.add(`${nx},${ny}`); queue.push([nx, ny]); } } }
        expect(seen.has('20,25') || seen.has('5,31'), `máscara ${m} desde ${from}`).toBe(true);
        if (from !== '20,25' && from !== '5,31') for (const side of ['9,4', '11,4']) expect(seen.has(side), `la biblioteca, ${side}, máscara ${m} desde ${from}`).toBe(true); // either side of the stacks
      }
    }
  });
});

describe('refuerzos, salida y premios del archivo', () => {
  it('desde la cuarta ronda baja un arquero en cada turno del Hueco, uno cada dos si son tres héroes y uno cada tres si son dos, y llega por la escalera', () => {
    for (const [n, expected] of [[4, [4, 5, 6, 7]], [3, [4, 6]], [2, [4, 7]]] as const) {
      const s = start('rellegar_archives', 1, n), came: number[] = [];
      for (s.round = 1; s.round <= 7; s.round++) {
        for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true; // the group's limit never in the way
        const ctx = ctxOf(s);
        fire(ctx, { type: 'hollow' });
        if (ctx.events.some((e) => e.type === 'spawned' && e.from === 'road')) came.push(s.round);
      }
      expect(came, `${n} héroes`).toEqual(expected);
    }
  });

  it('Merick derrotado vuelve cinco rondas después, de una llama, junto al pilar más débil', () => {
    const s = start('rellegar_archives'), merick = Object.values(s.units).find((u) => u.defId === 'merick')!;
    merick.dead = true;
    s.objects['pillar_hall']!.hp = 1;
    fire(ctxOf(s), { type: 'killed', defId: 'merick' });
    expect(s.goals!['merick']).toBe(1);
    expect(s.pending!.map((p) => p.round)).toEqual([s.round + 5]);
    const ctx = ctxOf(s);
    run(ctx, s.pending![0]!.do);
    const back = Object.values(s.units).find((u) => u.defId === 'merick' && !u.dead)!, pillar = s.objects['pillar_hall']!;
    expect(ctx.events).toContainEqual(expect.objectContaining({ type: 'spawned', unitId: back.id, from: 'flame' }));
    expect(Math.max(Math.abs(back.x - pillar.x), Math.abs(back.y - pillar.y))).toBe(1);
    expect(back.hp).toBe(Math.ceil(back.maxHp * 0.3));
  });

  it('basta con que salga quien lleva el Registro, y solo quien lo lleva', () => {
    const s = start('rellegar_archives');
    put(s, 'sylra', 12, 3); put(s, 'kael', 20, 24);
    s.units['sylra']!.inventory.push('sleepers_register');
    fire(ctxOf(s), { type: 'enters', unit: s.units['kael']! }, s.units['kael']!);
    expect(s.phase).toBe('heroes');
    put(s, 'sylra', 20, 25);
    fire(ctxOf(s), { type: 'enters', unit: s.units['sylra']! }, s.units['sylra']!);
    expect(s.phase).toBe('victory');
    expect(endingOf(s, getMap(s.mapId))).toMatchObject({ outcome: 'preserved', scene: 'light', prizes: [{ relic: 'rellegar_lantern', to: 'hollow' }, { relic: 'farrow_seal', to: 'hollow' }] });
  });

  it('el farol es de quien lo lleve encima al terminar, gane quien gane', () => {
    const s = start('rellegar_archives');
    s.units['kael']!.inventory.push('sunk_lantern');
    for (const o of Object.values(s.objects)) if (o.kind === 'support') crack(ctxOf(s), o, 9);
    expect(s.phase).toBe('defeat');
    expect(endingOf(s, getMap(s.mapId))).toMatchObject({ outcome: 'buried', prizes: [{ relic: 'rellegar_lantern', to: 'heroes' }, { relic: 'farrow_seal', to: 'hollow' }] });
  });

  it('una prueba de atributo enseña sus dados y si se pasa', () => {
    const s = start('rellegar_archives'), pillar = s.objects['pillar_stair']!;
    s.revealedAreas.push('escalera', 'umbral', 'sala');
    pillar.hp = 1;
    const spot = besideSupport(s, getMap(s.mapId), pillar)[0]!;
    put(s, 'kael', spot.x, spot.y);
    const r = applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: pillar.id });
    expect(r).toMatchObject({ ok: true });
    const test = r.events.find((e) => e.type === 'test')!;
    expect(test).toMatchObject({ unitId: 'kael', attribute: 'strength' });
    expect(test.type === 'test' && test.passed).toBe(r.state.objects[pillar.id]!.hp === 2);
    expect(test.type === 'test' && test.dice.length).toBe(2);
  });
});

describe('el estanque', () => {
  it('lo hundido se reparte por la semilla, y fallar con la corriente arrastra al héroe y vuelve a esconderlo todo', () => {
    const where = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) where.add(Object.values(start('rellegar_archives', seed).objects).find((o) => o.holds === 'lantern')!.id);
    expect(where.size).toBeGreaterThan(2);
    let swept = false;
    for (let seed = 1; seed <= 40 && !swept; seed++) {
      const s = start('rellegar_archives', seed), pit = Object.values(s.objects).find((o) => o.holds === 'current')!;
      s.revealedAreas.push('canal');
      put(s, 'kael', pit.x, pit.y + 1);
      const r = applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: pit.id });
      expect(r).toMatchObject({ ok: true });
      const pool = Object.values(r.state.objects).filter((o) => o.pool === 'fondo');
      expect(pool.map((o) => o.holds).sort()).toEqual(['current', 'lantern', 'silt', 'silt']);
      if (r.state.units['kael']!.y !== 26) continue;
      swept = true;
      expect(r.state.units['kael']).toMatchObject({ x: 14, y: 26 });
      expect(pool.every((o) => o.state === 'closed' && !o.known)).toBe(true);
    }
    expect(swept).toBe(true);
  });

  it('lo que ya se ha sacado no vuelve al agua', () => {
    const s = start('rellegar_archives'), prize = Object.values(s.objects).find((o) => o.holds === 'lantern')!;
    prize.state = 'open';
    run(ctxOf(s), [{ type: 'shuffle', pool: 'fondo' }]);
    expect([prize.state, prize.holds]).toEqual(['open', 'lantern']);
  });
});

describe('pisos', () => {
  const roofed = undergroundTemplate();
  MAPS[roofed.id] = roofed;
  const map = getMap(roofed.id);

  it('nadie ve ni pasa a través del techo de una sala enterrada', () => {
    const s = start(roofed.id);
    expect([map.floorOf(12, 9), map.floorOf(12, 9, 1)]).toEqual([-1, 0]);
    expect(hasLineOfSight(s, map, { x: 12, y: 9, z: 1 }, { x: 13, y: 9 })).toBe(false);
    expect(map.canClimb(12, 9, 12, 10, 1, 0)).toBe(false);
    for (let y = 1; y < 21; y++) for (let x = 1; x < 25; x++) if (map.terrainAt(x, y).walk && map.floorOf(x, y) === 0 && ![7, 12, 13].includes(x))
      for (const [tx, ty] of [[12, 6], [18, 8], [8, 9]]) expect(hasLineOfSight(s, map, { x, y }, { x: tx!, y: ty! }), `${x},${y} → ${tx},${ty}`).toBe(false);
  });

  it('ni las áreas, ni las auras, ni la ayuda cruzan la roca', () => {
    const s = start(roofed.id), up = { x: 12, y: 9, z: 1 }, down = { x: 13, y: 9 };
    expect(rockBetween(s, map, up, down)).toBe(true);
    expect(rockBetween(s, map, down, { x: 12, y: 9 })).toBe(false);
    put(s, 'kael', 13, 9); Object.assign(s.units['sylra']!, { ...up, hp: 0, downed: true });
    expect(applyCommand(s, 'p', { type: 'revive', heroId: 'kael', targetId: 'sylra' } as never).ok).toBe(false);
    delete s.units['sylra']!.z;
    expect(applyCommand(s, 'p', { type: 'revive', heroId: 'kael', targetId: 'sylra' } as never).ok).toBe(true);
  });
});

it('lo que se enseña de un encuentro sale de sus datos, sea cual sea el mapa', () => {
  const def = undergroundTemplate(), enc = def.mission!.encounter!;
  expect([mattersIn(enc, 'healing_potion'), burnsAway(enc, 'crypt_brute'), mattersIn(undefined, 'bronze_key'), burnsAway(undefined, 'merick')]).toEqual([false, false, true, false]); // the potion is only given away
  enc.triggers!.push({ id: 'vuelve', on: { type: 'killed', defId: 'crypt_brute' }, do: [{ type: 'later', rounds: 2, do: [{ type: 'spawn', defId: 'crypt_brute', at: Object.keys(enc.points!)[0]!, enter: 'flame' }] }] });
  enc.outcomes = { fuera: { title: Object.keys(enc.texts)[0]!, text: Object.keys(enc.texts)[0]!, scene: 'light', item: 'healing_potion' } };
  expect([mattersIn(enc, 'healing_potion'), burnsAway(enc, 'crypt_brute'), burnsAway(enc, 'hollow_guard')]).toEqual([true, true, false]);
  expect(validateMapDef(def)).toEqual([]);
  enc.outcomes['fuera']!.item = 'nada';
  expect(validateMapDef(def).join()).toContain('objeto desconocido');
  const own = encounterOf(getMap('rellegar_archives'));
  expect([burnsAway(own, 'merick'), mattersIn(own, 'sunk_lantern'), own!.outcomes!['preserved']!.item]).toEqual([true, true, 'sleepers_register']);
});

it('disparadores que se llaman entre sí se detienen en vez de colgar la partida', () => {
  const def = structuredClone(getMap('rellegar_archives').def);
  def.id = 'bucle';
  def.mission!.encounter!.triggers!.push({ id: 'a', on: { type: 'flag', id: 'a' }, repeat: true, do: [{ type: 'flag', id: 'b' }] }, { id: 'b', on: { type: 'flag', id: 'b' }, repeat: true, do: [{ type: 'flag', id: 'a' }] });
  MAPS['bucle'] = def;
  const s = start('bucle');
  run(ctxOf(s), [{ type: 'flag', id: 'a' }]);
  expect(s.phase).toBe('heroes');
  delete MAPS['bucle'];
});

it.each<[string, (d: any) => void]>([
  ['sin filas', (d) => { d.rows = 'x'; }], ['sin áreas', (d) => { delete d.areas; }], ['botín ausente', (d) => { delete d.loot; }],
  ['pilar sin integridad', (d) => { d.mission.encounter.supports[0].integrity = 0; }], ['acción inventada', (d) => { d.mission.encounter.triggers[0].do = [{ type: 'explota' }]; }],
  ['prueba sin atributo', (d) => { d.mission.encounter.contents.current.do[0].attribute = 'suerte'; }],
])('un mapa importado %s se rechaza con una explicación', (_n, spoil) => {
  const d = structuredClone(getMap('rellegar_archives').def) as any;
  spoil(d);
  expect(validateMapDef(d).length).toBeGreaterThan(0);
});

it('un encuentro mal escrito se explica en vez de romper', () => {
  const def = structuredClone(getMap('rellegar_ford').def);
  def.enemies.push({ defId: 'barghest', x: 5, y: 22 }); // in no area: nothing would ever wake it
  def.mission!.encounter!.triggers!.push({ id: 'roto', on: { type: 'opened', prop: 'nada' }, do: [{ type: 'spawn', defId: 'dragon', at: 'cielo' }, { type: 'say', text: 'mudo' }] });
  const out = encounterProblems(new GameMap(def)).join('\n');
  for (const word of ['nada', 'dragon', 'cielo', 'mudo', 'barghest']) expect(out).toContain(word);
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
