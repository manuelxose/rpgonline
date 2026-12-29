import { describe, expect, it } from 'vitest';
import { HERO_IDS, applyCommand, createGame, getMap, savedIn, validateMapDef, type GameCommand, type GameEvent, type GameState, type MapDef, type Unit } from './index';
import { autoplay } from './bot';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const start = (n = 4, seed = 1): GameState => createGame({ seed, owners, mapId: 'cruce_1', heroes: HERO_IDS.slice(0, n) });
const run = (s: GameState, cmd: GameCommand): { s: GameState; events: GameEvent[] } => {
  const r = applyCommand(s, 'p', cmd);
  if (!r.ok) throw new Error(r.error);
  return { s: r.state, events: r.events };
};
const refused = (s: GameState, cmd: GameCommand) => { const r = applyCommand(s, 'p', cmd); return r.ok ? null : r.error; };
const foes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy' && !u.dead);
const clear = (s: GameState) => { for (const u of foes(s)) delete s.units[u.id]; return s; };
const put = (u: Unit, x: number, y: number) => { delete u.z; Object.assign(u, { x, y }); return u; };
/** One monster only, held where it is so that nothing but the fire moves. */
const lone = (s: GameState, defId: string, x: number, y: number) => { const u = foes(s).find((e) => e.defId === defId)!; clear(s); s.units[u.id] = put(u, x, y); u.still = true; return u; };
const site = (s: GameState, id: string) => s.blaze!.sites[id]!;
const turn = (s: GameState) => { s.fired!.push('more'); return run(s, { type: 'endRound' }).s; };
/** Whoever may act now, ready to. */
const first = (s: GameState) => { const id = HERO_IDS.find((h) => s.units[h] && !refused(s, { type: 'activate', heroId: h }))!; const r = run(s, { type: 'activate', heroId: id }).s; return { s: r, u: r.units[id]! }; };

describe('Edificios en llamas', () => {
  it('empieza con dos indicadores avivados en cada uno y cuatro cubos en el río', () => {
    const s = start();
    expect(s.blaze).toEqual({ sites: { cabana: { left: 2, ruin: 0 }, casa: { left: 2, ruin: 0 } }, buckets: 4, saved: 0 });
    expect(foes(s).every((e) => e.awake)).toBe(true);
    expect(s.clock).toBeUndefined();
  });

  it('avivado, arde solo; sofocado, ya no', () => {
    const s = clear(start());
    site(s, 'casa').out = true;
    expect(turn(s).blaze!.sites).toEqual({ cabana: { left: 2, ruin: 1 }, casa: { left: 2, ruin: 0, out: true } });
  });

  it('un arquero dentro suma 1 a ese edificio, y otro monstruo no', () => {
    const s = start(); lone(s, 'goblin_archer', 8, 6);
    expect(turn(s).blaze!.sites).toMatchObject({ cabana: { ruin: 2 }, casa: { ruin: 1 } });
    const g = start(); lone(g, 'hollow_guard', 8, 6);
    expect(turn(g).blaze!.sites).toMatchObject({ cabana: { ruin: 1 }, casa: { ruin: 1 } });
  });

  it('desde las rojas suma 1 donde más duele, y uno solo aunque haya varios', () => {
    const s = start(); lone(s, 'goblin_archer', 22, 6);
    site(s, 'casa').ruin = 8; // 3 short of burning a token, where the cottage is 6
    expect(turn(s).blaze!.sites).toMatchObject({ cabana: { ruin: 1 }, casa: { ruin: 10 } });
    const two = start(), [a, b] = foes(two).filter((e) => e.defId === 'goblin_archer');
    clear(two); for (const [u, x] of [[a!, 22], [b!, 24]] as const) { two.units[u.id] = put(u, x, 6); u.still = true; }
    expect(turn(two).blaze!.sites).toMatchObject({ cabana: { ruin: 2 }, casa: { ruin: 1 } });
  });

  it('al llegar al umbral se pierden un indicador y esa ruina, y sin indicadores no hay más ruina', () => {
    const s = start(); lone(s, 'goblin_archer', 8, 6);
    site(s, 'cabana').ruin = 6;
    const one = turn(s);
    expect(site(one, 'cabana')).toEqual({ left: 1, ruin: 1 });
    site(one, 'cabana').ruin = 6; site(one, 'cabana').out = true; one.fired!.push('more');
    const none = turn(one);
    expect(site(none, 'cabana')).toEqual({ left: 0, ruin: 0 });
    expect(site(turn(none), 'cabana')).toEqual({ left: 0, ruin: 0 });
  });

  it('entrar en el agua da un cubo sin gastar acción, uno por héroe', () => {
    const { s, u } = first(clear(start()));
    put(u, 10, 22); u.move = 6;
    const a = run(s, { type: 'move', heroId: u.id, to: { x: 10, y: 23 } }).s;
    expect([a.units[u.id]!.bucket, a.units[u.id]!.ap, a.blaze!.buckets]).toEqual([true, u.ap, 3]);
    const b = run(a, { type: 'move', heroId: u.id, to: { x: 11, y: 23 } }).s;
    expect(b.blaze!.buckets).toBe(3);
  });

  it('sofocar cuesta una acción y el cubo, que vuelve al río; con otro cubo se apaga y cada indicador es un aldeano', () => {
    const { s, u } = first(clear(start()));
    put(u, 8, 6);
    expect(refused(s, { type: 'douse', heroId: u.id })).toMatch(/cubo/);
    u.bucket = true; s.blaze!.buckets = 3;
    const a = run(s, { type: 'douse', heroId: u.id }).s;
    expect(site(a, 'cabana')).toEqual({ left: 2, ruin: 0, out: true });
    expect([a.units[u.id]!.bucket, a.units[u.id]!.ap, a.blaze!.buckets, a.blaze!.saved]).toEqual([undefined, u.ap - 1, 4, 0]);
    a.units[u.id]!.bucket = true;
    const b = run(a, { type: 'douse', heroId: u.id }).s;
    expect([site(b, 'cabana').left, b.blaze!.saved, b.objective.progress]).toEqual([0, 2, 2]);
    put(u, 20, 21); u.bucket = true;
    expect(refused(s, { type: 'douse', heroId: u.id })).toMatch(/fuego/);
  });

  it('un golpe puede tirar el cubo: prueba de Fuerza o Voluntad, la que tenga mejor; quien cae lo pierde siempre', () => {
    const seen = new Set<boolean>();
    for (let seed = 1; seed < 40 && seen.size < 2; seed++) {
      const s = start(4, seed), e = lone(s, 'goblin_archer', 6, 21), h = put(s.units['kael']!, 5, 21);
      delete e.still; h.bucket = true; s.blaze!.buckets = 3; h.hp = h.maxHp = 30;
      for (const o of HERO_IDS.slice(1, 4)) put(s.units[o]!, 35, 29 + HERO_IDS.indexOf(o));
      s.fired!.push('more');
      const r = run(s, { type: 'endRound' }), k = r.events.findIndex((x) => x.type === 'test');
      if (k < 0) continue;
      const test = r.events[k] as Extract<GameEvent, { type: 'test' }>;
      expect(test.attribute).toBe('strength');
      seen.add(test.passed);
      expect([!!r.s.units['kael']!.bucket, r.s.blaze!.buckets]).toEqual(test.passed ? [true, 3] : [false, 4]);
    }
    expect(seen.size).toBe(2);
  });

  it('la ayuda se pide una vez y baja la ruina de un edificio', () => {
    const s = clear(start());
    expect(refused(s, { type: 'help', site: 'casa' })).toBeTruthy(); // nothing to undo yet
    site(s, 'casa').ruin = 5;
    const a = run(s, { type: 'help', site: 'casa' }).s;
    expect([site(a, 'casa').ruin, a.blaze!.helped]).toEqual([2, true]);
    expect(refused(a, { type: 'help', site: 'casa' })).toMatch(/una vez/);
  });

  it('quien ayuda espera a la vista, donde nadie pisa', () => {
    const at = (x: number, y: number) => {
      const def = structuredClone(getMap('cruce_1').def); Object.assign(def.mission!.encounter!.blaze!.help!.stands!, { x, y });
      return JSON.stringify(validateMapDef(def)).includes('fuera de las casillas');
    };
    expect([at(7, 24), at(4, 24), at(-3, 24)]).toEqual([false, true, true]); // his post, the road, off the board
  });

  it('los refuerzos llegan por el camino hasta el límite del grupo', () => {
    const s = clear(start());
    const a = run(s, { type: 'endRound' }).s;
    expect(foes(a).filter((e) => e.defId === 'goblin_archer').length).toBe(5);
  });

  it('el primero que entra en una casa se encuentra la emboscada, que golpea en el acto y no se repite', () => {
    const { s, u } = first(clear(start()));
    put(u, 34, 13); u.move = 6; u.hp = u.maxHp = 40;
    const r = run(s, { type: 'move', heroId: u.id, to: { x: 34, y: 10 } });
    const dogs = foes(r.s);
    expect(dogs.map((d) => d.defId)).toEqual(Array(3).fill('slag_hound'));
    expect(dogs.every((d) => getMap('cruce_1').areaAt(d.x, d.y) === 'casa')).toBe(true);
    const at = r.events.findIndex((e) => e.type === 'spawned');
    expect(r.events.slice(at).some((e) => e.type === 'moved' || e.type === 'attack')).toBe(true);
    const u2 = r.s.units[u.id]!; clear(r.s); put(u2, 6, 12); u2.move = 6;
    expect(foes(run(r.s, { type: 'move', heroId: u.id, to: { x: 6, y: 9 } }).s)).toEqual([]);
  });

  it('acaba sin fuego en ninguna, y el puente sabe cuántos se salvaron', () => {
    const { s, u } = first(clear(start()));
    s.blaze!.sites['casa'] = { left: 0, ruin: 0 }; s.blaze!.saved = 1;
    site(s, 'cabana').out = true; put(u, 8, 6); u.bucket = true;
    const { s: next } = run(s, { type: 'douse', heroId: u.id });
    expect([next.mapId, next.entered, savedIn(next, 'cruce_1'), next.blaze]).toEqual(['cruce_2', 'saved', 3, undefined]);
    expect(Object.values(next.units).some((x) => x.bucket)).toBe(false);
  });

  it('no se pierde: con todos en el suelo se pasa al puente con los que haya', () => {
    const s = clear(start()); s.blaze!.saved = 2;
    for (const h of HERO_IDS.slice(0, 4)) Object.assign(s.units[h]!, { hp: 0, downed: true });
    const next = turn(s);
    expect([next.mapId, next.phase, savedIn(next, 'cruce_1')]).toEqual(['cruce_2', 'heroes', 2]);
  });

  it('los arqueros van a lo suyo: uno a cada casa y otro a las rojas', () => {
    let s = start();
    const map = getMap('cruce_1');
    for (const h of HERO_IDS.slice(0, 4)) put(s.units[h]!, 3 + HERO_IDS.indexOf(h), 31);
    for (let i = 0; i < 8; i++) { for (const h of HERO_IDS.slice(0, 4)) Object.assign(s.units[h]!, { hp: 40, maxHp: 40 }); for (const b of Object.values(s.blaze!.sites)) b.ruin = 0; s = run(s, { type: 'endRound' }).s; }
    const areas = foes(s).filter((e) => e.defId === 'goblin_archer').map((e) => map.areaAt(e.x, e.y));
    expect(areas).toEqual(expect.arrayContaining(['cabana', 'casa', 'roja']));
  });

  it('el validador avisa de un incendio mal escrito', () => {
    const def = structuredClone(getMap('cruce_1').def) as MapDef, blaze = def.mission!.encounter!.blaze!;
    blaze.sites[0]!.area = 'nada'; blaze.sites[1]!.limit = 0; blaze.from = 'nada'; blaze.buckets = [];
    expect(validateMapDef(def).filter((p) => /edificio|atiza|cubo/.test(p)).length).toBe(4);
  });

  it('el bot juega el encuentro entero, con cualquier grupo', () => {
    for (const n of [2, 3, 4]) {
      const { state } = autoplay(start(n, 7), { maxCommands: 4000 });
      expect(state.outcomes!.some((o) => o.startsWith('cruce_1:'))).toBe(true);
    }
  }, 60_000);
});
