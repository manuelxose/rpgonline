import { describe, expect, it } from 'vitest';
import { ABILITIES, HERO_IDS, applyCommand, bulwarkStage, createGame, encounterProblems, getMap, type GameCommand, type GameEvent, type GameState, type Unit } from './index';
import { autoplay } from './bot';
import { aimFrom, assaultDuty, leaves, reserveStep } from './bulwark';
import { validateAbility, type Ctx } from './engine';
import { computeReach, hasLineOfSight, reachKey } from './pathfinding';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const map = getMap('cruce_2');
const start = (n = 4, seed = 1): GameState => createGame({ seed, owners, mapId: 'cruce_2', heroes: HERO_IDS.slice(0, n) });
const ctxOf = (s: GameState): Ctx => ({ s, map, events: [] } as unknown as Ctx);
const put = (u: Unit, x: number, y: number) => { delete u.z; return Object.assign(u, { x, y }); };
const clear = (s: GameState) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; delete s.order; };
const foe = (s: GameState, defId: string, x: number, y: number, id = 'foe'): Unit => (s.units[id] = put({ ...structuredClone(Object.values(start().units).find((u) => u.side === 'enemy')!), id, defId, hp: 9, maxHp: 9, awake: true }, x, y));
const can = (s: GameState, u: Unit, x: number, y: number) => computeReach(s, map, u, 200).has(reachKey(map, { x, y }));
const go = (s: GameState, cmd: GameCommand): { ok: boolean; state: GameState; events: GameEvent[] } => { const r = applyCommand(s, 'p', cmd); return r.ok ? r : { ok: false, state: s, events: [] }; };
const guards = (s: GameState) => Object.values(s.units).filter((u) => u.levy);
const leaf = { x: 21, y: 6 };

describe('la barbacana', () => {
  it('tiene 10 de vida y 3 más por héroe, y no se abre a mano', () => {
    expect([2, 3, 4].map((n) => start(n).bulwark!.max)).toEqual([16, 19, 22]);
    const s = start();
    put(s.units['kael']!, 20, 6);
    expect(go(s, { type: 'interact', heroId: 'kael', objectId: 'gate_21_6' }).ok).toBe(false);
    expect([22, 15, 14, 8, 7, 1, 0].map((hp) => bulwarkStage({ hp, max: 22 }))).toEqual([3, 3, 2, 2, 1, 1, 0]);
  });

  it('los héroes y los guardias la cruzan sin poder quedarse en ella; los monstruos, ni volando', () => {
    const s = start(); clear(s);
    expect(can(s, s.units['kael']!, 23, 6)).toBe(true);
    expect(can(s, guards(s)[0]!, 23, 6)).toBe(true);
    put(s.units['kael']!, 20, 6);
    expect(go(s, { type: 'move', heroId: 'kael', to: leaf }).ok).toBe(false);
    expect(go(s, { type: 'move', heroId: 'kael', to: { x: 22, y: 6 } }).ok).toBe(true);
    for (const who of ['goblin_archer', 'belthir', 'ilvar']) expect([20, 10, 3].some((x) => can(s, foe(s, who, 24, 6), x, 6)), who).toBe(false);
    s.bulwark!.hp = 0; for (const id of ['gate_21_6', 'gate_21_7']) s.objects[id]!.state = 'open';
    expect(can(s, foe(s, 'goblin_archer', 24, 6), 3, 6)).toBe(true);
  });

  it('se ve y se dispara a través estando al lado, solo desde dentro; de cerca no se pega', () => {
    const s = start(); clear(s);
    const e = foe(s, 'goblin_archer', 24, 6), h = put(s.units['sylra']!, 20, 6);
    expect(hasLineOfSight(s, map, h, e)).toBe(true);
    expect(hasLineOfSight(s, map, e, h)).toBe(false);
    expect(hasLineOfSight(s, map, { ...h, x: 18 }, e)).toBe(false);
    put(e, 22, 6);
    const k = put(s.units['kael']!, 20, 7);
    expect(() => validateAbility(s, map, { ...k, ap: 2 }, { ...ABILITIES[k.defId === 'kael' ? 'rusty_blade' : 'rusty_blade']!, range: 2 }, { unitId: e.id })).toThrow();
  });

  it('cae a golpes: 3 ▲ fijos, y entonces deja pasar a todos', () => {
    const s = start(2, 7); clear(s);
    foe(s, 'crypt_brute', 22, 6, 'a'); foe(s, 'crypt_brute', 22, 7, 'b');
    let now = s; const seen = [];
    for (let i = 0; i < 14 && now.bulwark!.hp && now.phase === 'heroes'; i++) { const r = go(now, { type: 'endRound' }); now = r.state; seen.push(...r.events.filter((e) => e.type === 'bulwark')); }
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.every((e) => e.type === 'bulwark' && e.why === 'struck' && e.n >= 0)).toBe(true);
    if (!now.bulwark!.hp) expect(now.objects['gate_21_6']!.state).toBe('open');
  });

  it('quien sale por el barranco le quita 3 sin defensa; el lugarteniente no sale por ahí', () => {
    const s = start(), ctx = ctxOf(s), hp = s.bulwark!.hp;
    leaves(ctx, foe(s, 'slag_hound', 1, 14));
    expect([s.bulwark!.hp, s.units['foe']!.dead, s.units['foe']!.escaped]).toEqual([hp - 3, true, true]);
    leaves(ctx, foe(s, 'splig', 1, 14, 'boss'));
    expect([s.bulwark!.hp, !!s.units['boss']!.dead]).toEqual([hp - 3, false]);
  });

  it('el pretil para los empujones, y el salto lo dan solo los héroes', () => {
    const s = start(); clear(s);
    const k = put(s.units['kael']!, 12, 9);
    expect(can(s, k, 13, 12)).toBe(true);
    expect(can(s, guards(s)[0]!, 13, 12)).toBe(true); // through the gate and round
    const g = put(guards(s)[0]!, 12, 9), cost = (u: Unit) => computeReach(s, map, put(u, 12, 9), 200).get(reachKey(map, { x: 13, y: 12 }))!;
    expect(cost(g).cost).toBeGreaterThan(20);
    put(g, 16, 5);
    expect([cost(k).cost, cost(k).hazards]).toEqual([1, 1]);
    const r = go(s, { type: 'move', heroId: 'kael', to: { x: 13, y: 12 } });
    expect(r.ok).toBe(true);
    expect(r.events.filter((e) => e.type === 'test').map((e) => e.type === 'test' && e.attribute).slice(0, 2)).toEqual(['strength', 'instinct']); // an omen may ask for another
    expect(r.events.filter((e) => e.type === 'moved').map((e) => e.type === 'moved' && e.mode)).toEqual(['leap']);
  });

  it('desde el puente se dispara desde la laja', () => {
    const s = start(); clear(s);
    const h = put(s.units['sylra']!, 9, 6), e = foe(s, 'slag_hound', 13, 16), bow = ABILITIES['precise_shot']!;
    expect(hasLineOfSight(s, map, h, e)).toBe(false);
    expect(aimFrom(s, map, h, e, bow)).toEqual({ x: 13, y: 11 });
    expect(aimFrom(s, map, h, e, ABILITIES['rusty_blade']!)).toBe(h);
    expect(() => validateAbility(s, map, { ...h, ap: 2 }, bow, { unitId: e.id })).not.toThrow();
    put(h, 19, 6);
    expect(aimFrom(s, map, h, e, bow)).toBe(h);
  });
});

describe('los refuerzos y los finales', () => {
  it('llega un grupo en cada marca, repartido, y con la última un lugarteniente', () => {
    const s = start(), ctx = ctxOf(s);
    for (const n of [3, 7, 10]) { s.clock!.progress = n; reserveStep(ctx); }
    expect([...s.bulwark!.came].sort()).toEqual(['barghest', 'goblin_cutter', 'slag_hound']);
    const boss = Object.values(s.units).filter((u) => ['splig', 'belthir', 'ilvar'].includes(u.defId));
    expect(boss.map((u) => u.defId)).toEqual([s.bulwark!.leader]);
    const where = Object.values(s.units).filter((u) => s.bulwark!.came.includes(u.defId)).map((u) => map.areaAt(u.x, u.y));
    expect(where).toContain('sendero'); expect(where).toContain('campamento');
  });

  it('gana quien aguanta el reloj, y el Hueco si su jefe entra en la ciudad', () => {
    const s = start(); clear(s);
    s.clock!.progress = 13;
    const won = go(s, { type: 'endRound' }).state;
    expect([won.phase, won.outcomes?.at(-1)]).toEqual(['victory', 'cruce_2:held']);
    const t = start();
    leaves(ctxOf(t), foe(t, 'splig', 2, 6));
    expect([t.phase, t.outcomes?.at(-1)]).toEqual(['defeat', 'cruce_2:broken']);
  });

  it('con la puerta caída, el jefe corre hacia la ciudad; con ella en pie, los demás eligen puerta o barranco', () => {
    const s = start(2); clear(s);
    const e = foe(s, 'slag_hound', 24, 18), g = guards(s)[0]!;
    for (const u of Object.values(s.units)) if (u.side !== 'enemy') put(u, 8, 6);
    expect(assaultDuty(s, map, e)!.what).toBe('flank');
    foe(s, 'crypt_brute', 23, 6, 'brute');
    for (const u of Object.values(s.units)) if (u.side === 'hero') put(u, 8, 18);
    put(g, 9, 18);
    expect(assaultDuty(s, map, s.units['brute']!)!.what).toBe('gate');
    s.bulwark!.hp = 0; for (const id of ['gate_21_6', 'gate_21_7']) s.objects[id]!.state = 'open';
    expect(assaultDuty(s, map, e)).toBeUndefined();
    expect(assaultDuty(s, map, foe(s, 'splig', 24, 6, 'boss'))!.what).toBe('goal');
  });
});

describe('los guardias', () => {
  it('son dos si no hubo aldea, y tantos como se salvaron si la hubo', () => {
    expect(guards(start()).length).toBe(2);
    expect(guards(start())[0]).toMatchObject({ hp: 6, side: 'npc', move: 4, ap: 1 });
  });

  it('esperan a que acabe un héroe, se mueven y disparan una vez por ronda, y el turno los espera', () => {
    let s = start(2); clear(s);
    const e = foe(s, 'crypt_brute', 24, 6), g = guards(s)[0]!;
    e.hp = e.maxHp = 40;
    expect(go(s, { type: 'order', heroId: 'kael', unitId: g.id, to: { x: 18, y: 6 } }).ok).toBe(false);
    const [first, second] = Object.values(s.units).filter((u) => u.side === 'hero').map((u) => u.id) as [string, string];
    s = go(s, { type: 'endActivation', heroId: first }).state;
    expect(s.levy).toMatchObject({ by: first });
    let r = go(s, { type: 'order', heroId: first, unitId: g.id, to: { x: 20, y: 6 } });
    expect(r.ok).toBe(true); s = r.state;
    expect(go(s, { type: 'endActivation', heroId: second }).ok).toBe(false); // half done
    r = go(s, { type: 'order', heroId: first, unitId: g.id, targetId: 'foe' });
    expect(r.ok).toBe(true); s = r.state;
    expect(r.events.some((x) => x.type === 'attack')).toBe(true);
    expect(go(s, { type: 'order', heroId: first, unitId: g.id, targetId: 'foe' }).ok).toBe(false);
    s = go(s, { type: 'dismiss', heroId: first }).state;
    expect([s.levy!.spent, s.round]).toEqual([true, 1]);
    s = go(s, { type: 'endActivation', heroId: second }).state;
    expect([s.round, s.levy]).toEqual([2, {}]);
  });

  it('dejarlo para luego solo vale mientras quede un héroe; con el último, el turno espera la orden', () => {
    let s = start(2); clear(s); foe(s, 'crypt_brute', 40, 6);
    const [first, second] = Object.values(s.units).filter((u) => u.side === 'hero').map((u) => u.id) as [string, string];
    s = go(s, { type: 'endActivation', heroId: first }).state;
    s = go(s, { type: 'dismiss', heroId: first }).state;
    expect(s.levy).toEqual({});
    s = go(s, { type: 'endActivation', heroId: second }).state;
    expect([s.round, s.phase, s.levy!.by]).toEqual([1, 'heroes', second]);
    s = go(s, { type: 'dismiss', heroId: second }).state;
    expect(s.round).toBe(2);
  });
});

it('el mapa del puente pasa el examen del creador, y se queja de lo que no cuadra', () => {
  const problems = (change: (e: NonNullable<NonNullable<typeof map.def.mission>['encounter']>) => void) => { const def = structuredClone(map.def); change(def.mission!.encounter!); return encounterProblems(new (map.constructor as typeof import('./map').GameMap)(def)); };
  expect(problems(() => {})).toEqual([]);
  expect(problems((e) => { e.bulwark!.gates = ['nada']; e.bulwark!.reserves!.marks = [30]; e.levy!.at = 'nada'; }).length).toBeGreaterThanOrEqual(3);
});

it('el bot termina el puente, y da órdenes a los guardias', () => {
  for (const n of [2, 3, 4]) {
    const { state, events } = autoplay(start(n, 5), { maxCommands: 6000 });
    expect(['victory', 'defeat']).toContain(state.phase);
    expect(events.some((e) => e.type === 'abilityCast' && e.abilityId === 'guard_bolt')).toBe(true);
  }
}, 60_000);
