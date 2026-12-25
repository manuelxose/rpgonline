import { describe, expect, it } from 'vitest';
import { HERO_IDS, MAPS, applyCommand, createGame, getMap, isWalkable, redactState, validateMapDef, type GameState, type Unit } from './index';
import { encounterProblems, fire, run } from './encounter';
import { activateEnemy, dealDamage, runHollowTurn, spawnAt } from './engine';
import { runEnemyTurn } from './ai';
import { cargoCount, loadsOf } from './cargo';
import { gaugeMarks, moveGauge, tickGauges } from './gauge';
import { computeReach, findPathAStar } from './pathfinding';
import { defenseDiceOf } from './stats';

const A = 'crucible_observatory', B = 'crucible_chamber';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const start = (mapId = A, seed = 1, n = 4): GameState => createGame({ seed, owners, mapId, heroes: HERO_IDS.slice(0, n) });
const ctxOf = (s: GameState) => ({ s, map: getMap(s.mapId), events: [], debug: false }) as Parameters<typeof run>[0];
const put = (s: GameState, id: string, x: number, y: number) => { delete s.units[id]!.z; Object.assign(s.units[id]!, { x, y, ap: 2, move: 5, activated: false }); s.activeHeroId = id as never; s.phase = 'heroes'; };
/** Nobody but the heroes on the board, and every room seen. */
const calm = (s: GameState) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; s.revealedAreas = getMap(s.mapId).def.areas.map((a) => a.id); return s; };
const use = (s: GameState, id: string, objectId: string) => applyCommand(s, 'p', { type: 'interact', heroId: id, objectId });
const beside = (s: GameState, id: string) => { const o = s.objects[id]!, map = getMap(s.mapId); return [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => ({ x: o.x + dx!, y: o.y + dy! })).find((c) => isWalkable(s, map, c.x, c.y) && map.levelAt(c.x, c.y) === map.levelAt(o.x, o.y))!; };
const at = (s: GameState, hero: string, objectId: string) => { const c = beside(s, objectId); put(s, hero, c.x, c.y); };
const vhar = (s: GameState): Unit => Object.values(s.units).find((u) => u.defId === 'vhar')!;
/** Takes `n` cores all the way with one hero. */
function deliver(s: GameState, n: number): GameState {
  for (let i = 1; i <= n; i++) for (const id of [`core_${i}`, 'still_high', 'terminal']) {
    if (s.mapId !== A) return s;
    at(s, 'kael', id);
    const r = use(s, 'kael', id);
    expect(r.ok, `${id}: ${r.error}`).toBe(true);
    s = r.state;
  }
  return s;
}

describe('El Pacto del Crisol', () => {
  it('los dos mapas son válidos y sobreviven a exportarse', () => {
    for (const id of [A, B]) {
      const def = getMap(id).def;
      expect(validateMapDef(def)).toEqual([]);
      expect(JSON.parse(JSON.stringify(def))).toEqual(def);
    }
  });

  it('se llega a todo lo que hay que usar, y ningún núcleo cae donde no se pueda coger', () => {
    for (const id of [A, B]) {
      const s = calm(start(id)), map = getMap(id), reach = computeReach(s, map, s.units['kael']!, 999), enc = map.def.mission!.encounter!;
      const spots = [...enc.props!, ...(enc.cargo?.at.flat() ?? [])];
      for (const p of spots) expect([-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (dx || dy) && reach.has((p.y + dy) * map.width + p.x + dx) && Math.abs(map.levelAt(p.x + dx, p.y + dy) - map.levelAt(p.x, p.y)) <= 2)), `${id} ${p.x},${p.y}`).toBe(true);
      // the ways out stay shut until it is over
      const shut = id === A ? { x: 36, y: 6 } : { x: 4, y: 22 };
      expect(reach.has(shut.y * map.width + shut.x)).toBe(false);
    }
  });

  describe('los núcleos', () => {
    it('se cogen, se estabilizan y se depositan: una acción cada cosa, y ninguna antes de tiempo', () => {
      let s = calm(start());
      at(s, 'kael', 'terminal');
      expect(use(s, 'kael', 'terminal')).toMatchObject({ ok: false }); // empty-handed
      at(s, 'kael', 'core_1');
      s = use(s, 'kael', 'core_1').state;
      expect(s.units['kael']).toMatchObject({ carries: 'core_1', ap: 1 });
      expect(s.objects['core_1']).toMatchObject({ state: 'carried' });
      at(s, 'kael', 'core_2');
      expect(use(s, 'kael', 'core_2').ok).toBe(false); // one at a time
      at(s, 'kael', 'terminal');
      expect(use(s, 'kael', 'terminal').errorMsg?.key).toBe('loadRaw');
      at(s, 'kael', 'still_low');
      s = use(s, 'kael', 'still_low').state;
      expect(s.objects['core_1']).toMatchObject({ state: 'carried', stable: true });
      expect(use(s, 'kael', 'still_low').errorMsg?.key).toBe('loadSettled');
      at(s, 'kael', 'terminal');
      s = use(s, 'kael', 'terminal').state;
      expect(s.objects['core_1']).toMatchObject({ state: 'out', stable: true });
      expect(s.units['kael']!.carries).toBeUndefined();
      expect(s.units['kael']!.ap).toBe(1);
      expect(s.objective).toMatchObject({ id: 'cores', progress: 1, total: 5 });
    });

    it('no se cogen de lejos ni dos veces, y nadie deposita el de otro', () => {
      const s = calm(start());
      put(s, 'kael', 6, 25);
      expect(use(s, 'kael', 'core_1').ok).toBe(false);
      at(s, 'kael', 'core_1');
      const t = use(s, 'kael', 'core_1').state;
      at(t, 'sylra', 'core_1'); t.objects['core_1']!.x = t.units['sylra']!.x; t.objects['core_1']!.y = t.units['sylra']!.y;
      expect(use(t, 'sylra', 'core_1').errorMsg?.key).toBe('cacheTaken');
      expect(loadsOf(t)).toHaveLength(5);
    });

    it('quien cae suelta el suyo al lado, siempre en la misma casilla y donde se puede coger', () => {
      const fall = () => {
        const s = calm(start());
        at(s, 'kael', 'core_1');
        const t = use(s, 'kael', 'core_1').state;
        put(t, 'kael', 12, 7); // on the stair of the gallery
        dealDamage(ctxOf(t), t.units['kael']!, 99, 'test', true);
        return t;
      };
      const s = fall(), o = s.objects['core_1']!;
      expect(s.units['kael']).toMatchObject({ downed: true });
      expect(s.units['kael']!.carries).toBeUndefined();
      expect(o).toMatchObject({ state: 'closed' });
      expect(isWalkable(s, getMap(A), o.x, o.y)).toBe(true);
      expect([o.x, o.y]).not.toEqual([12, 7]);
      expect(fall().objects['core_1']).toEqual(o);
      expect(cargoCount(s, 'left')).toBe(5);
    });

    it('la semilla decide dónde están, y con la misma están igual', () => {
      const places = (seed: number) => loadsOf(start(A, seed)).map((o) => `${o.x},${o.y}`).join(' ');
      expect(places(7)).toBe(places(7));
      expect(new Set([1, 2, 3, 4, 5, 6].map(places)).size).toBeGreaterThan(1);
    });

    it('el relevo tira por la balaustrada el que encuentra suelto, y ese ya no vuelve', () => {
      const s = calm(start()), c = ctxOf(s);
      s.phase = 'enemies';
      for (const [i, h] of HERO_IDS.slice(0, 4).entries()) put(s, h, 27 + i, 20);
      s.phase = 'enemies';
      spawnAt(c, 'ash_watch', 1, [{ x: 12, y: 13 }]);
      const e = Object.values(s.units).find((u) => u.defId === 'ash_watch')!;
      Object.assign(s.objects['core_1']!, { x: 11, y: 13 });
      e.role = { kind: 'bearer', pool: 'core', area: 'recepcion' };
      runEnemyTurn(c, e);
      expect(e.carries).toBe('core_1');
      for (let i = 0; i < 12 && e.carries; i++) runEnemyTurn(c, e);
      expect(s.objects['core_1']).toMatchObject({ state: 'lost' });
      expect(cargoCount(s, 'lost')).toBe(1);
      expect(s.objective.progress).toBe(0);
    });
  });

  it('el montacargas no lleva a nadie hasta que se conecta; después sirve en los dos sentidos, a héroes y a enemigos', () => {
    let s = calm(start());
    const map = getMap(A), rides = (u: Unit) => { const p = findPathAStar(s, map, u, { x: 28, y: 5 }); return p?.some((c, i) => i > 0 && map.liftBetween(p[i - 1]!, c)); };
    put(s, 'kael', 24, 5);
    expect(rides(s.units['kael']!)).toBe(false);
    at(s, 'sylra', 'lift_panel');
    const was = s.gauges!['alarm']!.n;
    s = use(s, 'sylra', 'lift_panel').state;
    expect(s.objects['lift']!.state).toBe('open');
    expect(s.gauges!['alarm']!.n).toBe(was + 1);
    expect(rides(s.units['kael']!)).toBe(true);
    put(s, 'kael', 25, 5);
    let r = applyCommand(s, 'p', { type: 'move', heroId: 'kael', to: { x: 26, y: 5 } });
    expect(r.ok).toBe(true);
    expect(r.state.objects['lift']!.state).toBe('low');
    // somebody standing on it keeps it from the next one
    put(r.state, 'sylra', 25, 5);
    expect(applyCommand(r.state, 'p', { type: 'move', heroId: 'sylra', to: { x: 26, y: 5 } }).ok).toBe(false);
    r.state.activeHeroId = 'kael' as never; Object.assign(r.state.units['sylra']!, { x: 24, y: 3 });
    r = applyCommand(r.state, 'p', { type: 'move', heroId: 'kael', to: { x: 25, y: 5 } });
    expect(r.ok, r.error).toBe(true);
    expect(r.state.objects['lift']!.state).toBe('high');
    const c = ctxOf(r.state);
    spawnAt(c, 'slag_hound', 1, [{ x: 24, y: 4 }]);
    s = r.state;
    expect(rides(Object.values(s.units).find((u) => u.defId === 'slag_hound')!)).toBe(true);
  });

  describe('la alarma', () => {
    it('sube una por ronda, avisa una antes y solo llama dos veces', () => {
      const s = calm(start()), c = ctxOf(s), seen: number[] = [];
      expect(gaugeMarks(getMap(A), 'alarm')).toEqual([2, 3, 5, 6]);
      for (let i = 1; i <= 7; i++) { s.phase = 'enemies'; s.round = i; tickGauges(c); seen.push(Object.values(s.units).filter((u) => u.side === 'enemy').length); }
      expect(seen).toEqual([0, 0, 3, 3, 3, 6, 6]);
      moveGauge(c, 'alarm', 99);
      expect(Object.values(s.units).filter((u) => u.side === 'enemy')).toHaveLength(6);
    });

    it('nadie llega encima de otro, ni a la vista mientras haya un sitio que no se vea', () => {
      const s = calm(start()), c = ctxOf(s), map = getMap(A);
      put(s, 'kael', 34, 15); put(s, 'sylra', 33, 16);
      s.phase = 'enemies';
      moveGauge(c, 'alarm', 3);
      const came = Object.values(s.units).filter((u) => u.side === 'enemy');
      expect(came.length).toBeGreaterThan(0);
      const all = Object.values(s.units).map((u) => `${u.x},${u.y},${u.z ?? 0}`);
      expect(new Set(all).size).toBe(all.length);
      for (const e of came) { expect(map.terrainAt(e.x, e.y).walk).toBe(true); expect(map.areaAt(e.x, e.y)).toBe('filtros'); }
    });
  });

  it.each([[5, 'strong', 20], [4, 'strong', 20], [3, 'partial', 35], [2, 'partial', 35], [1, 'setback', 50], [0, 'setback', 50]] as const)('con %i núcleos fuera acaba en «%s» y la cámara empieza a %i de presión', (n, outcome, pressure) => {
    const s = deliver(calm(start()), n);
    // five close the window at once; with fewer, the clock does
    if (n < 5) { s.phase = 'enemies'; const c = ctxOf(s); fire(c, { type: 'clock' }); }
    expect(s.mapId).toBe(B);
    expect(s.entered).toBe(outcome);
    expect(s.outcomes).toEqual(expect.arrayContaining([`${A}:${outcome}`, `${A}:cargo:${n}`, `${A}:gauge:alarm:0`]));
    expect(s.gauges).toEqual({ pressure: { n: pressure } });
    expect(Object.values(s.units).every((u) => !u.carries)).toBe(true);
    // a reload does not work it out again
    s.gauges!['pressure']!.n = 61;
    expect((JSON.parse(JSON.stringify(s)) as GameState).gauges!['pressure']!.n).toBe(61);
  });

  describe('la presión', () => {
    const room = (n: number) => { const s = calm(start(B)); s.gauges!['pressure'] = { n }; return s; };
    const close = (s: GameState, round: number) => { s.phase = 'enemies'; s.round = round; tickGauges(ctxOf(s)); };

    it('no sale de 0 a 100, y con cuatro héroes sube 8 por ronda', () => {
      const s = room(5), c = ctxOf(s);
      moveGauge(c, 'pressure', -50); expect(s.gauges!['pressure']!.n).toBe(0);
      close(s, 1); expect(s.gauges!['pressure']!.n).toBe(8);
      moveGauge(c, 'pressure', 500); expect(s.gauges!['pressure']!.n).toBe(100);
    });

    it.each([[1, 2, 4], [1, 3, 6], [1, 4, 8], [2, 2, 2], [2, 3, 3], [2, 4, 8]] as const)('en el acto %i, con %i héroes, sube %i por ronda desde la primera', (act, n, by) => {
      const s = calm(createGame({ seed: 1, owners, mapId: B, heroes: HERO_IDS.slice(0, n), ...(act === 2 ? { act } : {}) })), from = s.gauges!['pressure']!.n;
      close(s, 1); expect(s.gauges!['pressure']!.n).toBe(from + by);
      s.round = 2; fire(ctxOf(s), { type: 'round' });
      close(s, 2); expect(s.gauges!['pressure']!.n).toBe(from + 2 * by);
    });

    it('el volante descansa dos rondas, la compuerta amortigua una subida y la palanca es de un solo uso y abre el atajo', () => {
      let s = room(60);
      at(s, 'kael', 'thermal');
      s = use(s, 'kael', 'thermal').state;
      expect(s.gauges!['pressure']!.n).toBe(45);
      expect(use(s, 'kael', 'thermal').errorMsg?.key).toBe('propRests');
      at(s, 'kael', 'cooling');
      s = use(s, 'kael', 'cooling').state;
      expect(s.gauges!['pressure']).toEqual({ n: 35, ease: 6 });
      moveGauge(ctxOf(s), 'pressure', 0, 6);
      expect(s.gauges!['pressure']!.ease).toBe(6); // never two waiting
      expect(isWalkable(s, getMap(B), 33, 21)).toBe(false);
      at(s, 'kael', 'purge');
      s = use(s, 'kael', 'purge').state;
      expect(s.gauges!['pressure']!.n).toBe(15);
      expect(isWalkable(s, getMap(B), 33, 21)).toBe(true);
      put(s, 'kael', s.units['kael']!.x, s.units['kael']!.y);
      expect(use(s, 'kael', 'purge').ok).toBe(false);
      close(s, 1);
      expect(s.gauges!['pressure']).toEqual({ n: 17 });
      close(s, 2);
      expect(s.gauges!['pressure']).toEqual({ n: 25 });
      expect(s.objects['thermal']).toMatchObject({ state: 'resting', until: 3 });
    });

    it('los mandos que descansan vuelven cuando toca, y no antes', () => {
      let s = calm(start(B));
      at(s, 'kael', 'thermal');
      s = use(s, 'kael', 'thermal').state;
      const states: string[] = [];
      for (let i = 0; i < 3; i++) { states.push(`${s.round}:${s.objects['thermal']!.state}`); s.phase = 'enemies'; runHollowTurn(ctxOf(s)); }
      expect(states).toEqual(['1:resting', '2:resting', '3:closed']);
    });

    it('avisa a los 70 y no se calla hasta bajar de 45', () => {
      const s = room(65), c = ctxOf(s);
      moveGauge(c, 'pressure', 5); expect(s.gauges!['pressure']!.warned).toBe(true);
      moveGauge(c, 'pressure', -20); expect(s.gauges!['pressure']!.warned).toBe(true);
      moveGauge(c, 'pressure', -5); expect(s.gauges!['pressure']!.warned).toBe(true);
      moveGauge(c, 'pressure', -1); expect(s.gauges!['pressure']!.warned).toBeUndefined();
    });

    it('en el tope queda una ronda entera; si alguien la baja, no pasa nada', () => {
      let s = room(95);
      close(s, 3);
      expect(s.gauges!['pressure']).toMatchObject({ n: 100, breaks: 4 });
      expect(s.phase).toBe('enemies');
      const saved = structuredClone(s);
      close(s, 4);
      expect(s.phase).toBe('defeat');
      expect(s.outcomes).toContain(`${B}:setback`);
      s = saved;
      moveGauge(ctxOf(s), 'pressure', -20);
      expect(s.gauges!['pressure']!.breaks).toBeUndefined();
      close(s, 4);
      expect(s.phase).toBe('enemies');
      expect(s.gauges!['pressure']!.n).toBe(88);
    });
  });

  describe('Vhar', () => {
    const duel = (n: number) => {
      const s = start(B), v = vhar(s);
      for (const u of Object.values(s.units)) if (u.side === 'enemy' && u !== v) delete s.units[u.id];
      s.gauges!['pressure'] = { n }; v.awake = true; s.phase = 'enemies';
      return { s, v, c: ctxOf(s) };
    };
    const channels = (n: number) => { const d = duel(n); d.v.temper = { is: 'channel', until: 2, hurt: 0 }; return d; };

    it.each([[1, 2, 1], [1, 3, 2], [1, 4, 3], [2, 2, 0], [2, 3, 0], [2, 4, 3]] as const)('a media vida, en el acto %i y con %i héroes, acuden %i sabuesos', (act, n, hounds) => {
      const s = createGame({ seed: 1, owners, mapId: B, heroes: HERO_IDS.slice(0, n), ...(act === 2 ? { act } : {}) }), v = vhar(s);
      for (const u of Object.values(s.units)) if (u.defId === 'slag_hound') delete s.units[u.id];
      dealDamage(ctxOf(s), v, Math.ceil(v.maxHp / 2) + 1, 'kael', false);
      expect(s.fired).toContain('half');
      expect(Object.values(s.units).filter((u) => u.defId === 'slag_hound')).toHaveLength(hounds);
    });

    it('si nadie lo estorba, la presión sube al empezar su turno', () => {
      const { s, v, c } = channels(40);
      s.round = 2;
      activateEnemy(c, v);
      expect(s.gauges!['pressure']!.n).toBe(48);
    });

    it('herirlo lo bastante mientras canaliza lo agrieta: no suma, y no se defiende hasta el final de la ronda siguiente', () => {
      const { s, v, c } = channels(40);
      dealDamage(c, v, 7, 'kael', true);
      expect(v.temper!.is).toBe('channel');
      dealDamage(c, v, 1, 'kael', true);
      expect(v.temper).toMatchObject({ is: 'exposed', until: 2 });
      expect(defenseDiceOf(v)).toEqual([]);
      for (const r of [1, 2]) { s.phase = 'enemies'; s.round = r; expect(v.temper?.is).toBe('exposed'); tickGauges(c); }
      expect(v.temper).toBeUndefined();
      expect(defenseDiceOf(v)).toEqual(['steel']);
    });

    it('con el aviso encendido se pone al rojo, baja de la plataforma y marca el suelo gratis; al calmarse, se agrieta', () => {
      const { s, v, c } = duel(65);
      moveGauge(c, 'pressure', 5);
      expect(v.temper!.is).toBe('overheat');
      expect(v.role).toEqual({ kind: 'hunter' });
      put(s, 'kael', 18, 10); s.phase = 'enemies';
      activateEnemy(c, v);
      expect(s.telegraphs.some((t) => t.sourceId === v.id)).toBe(true);
      s.phase = 'enemies';
      moveGauge(c, 'pressure', -s.gauges!['pressure']!.n + 40);
      expect(v.temper!.is).toBe('exposed');
      expect(v.role).toEqual({ kind: 'guard', area: 'custodio' });
    });

    it.each([[69, 'strong'], [70, 'costly'], [100, 'costly']] as const)('si cae con la presión a %i, acaba en «%s», aunque quede el plazo del tope', (n, outcome) => {
      const { s, v, c } = duel(n);
      if (n === 100) s.gauges!['pressure']!.breaks = s.round;
      dealDamage(c, v, 999, 'kael', true);
      expect(s.phase).toBe('victory');
      expect(s.outcomes).toContain(`${B}:${outcome}`);
      s.phase = 'victory'; tickGauges(c);
      expect(s.outcomes!.filter((o) => /:(strong|costly|setback)$/.test(o))).toHaveLength(1);
    });
  });

  it('un cliente ve los medidores y las cargas, y nada de dónde salieron', () => {
    const s = redactState(start(B));
    expect(s.gauges!['pressure']!.n).toBe(35);
    expect(s.objects['purge']!.holds).toBeUndefined();
  });

  it('el creador avisa de un medidor, una carga o un disparador mal escritos', () => {
    const def = structuredClone(MAPS[B]!), enc = def.mission!.encounter!;
    enc.gauges![0]!.warn = { at: 40, below: 60 };
    enc.gauges![0]!.keeper!.by = 'slag_hound';
    enc.triggers!.push({ id: 'x', on: { type: 'gauge', id: 'nada', at: 3 }, do: [] });
    enc.cargo = { id: 'c', name: 'pressure', at: [[{ x: 0, y: 0 }]], stations: ['no'], terminal: 'purge' };
    enc.props![2]!.rests = 2;
    const said = encounterProblems(new (getMap(B).constructor as new (d: typeof def) => ReturnType<typeof getMap>)(def)).join('\n');
    for (const bit of ['el aviso del medidor', 'ninguna carta para alimentar', 'el medidor «nada» no existe', 'un bulto está en 0,0', 'la carga pasa por «no»', 'solo puede descansar']) expect(said).toContain(bit);
  });
});
