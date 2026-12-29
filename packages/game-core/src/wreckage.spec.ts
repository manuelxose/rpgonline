import { describe, expect, it } from 'vitest';
import { ABILITIES, HERO_IDS, applyCommand, autoplay, bonusOf, createGame, getMap, isWalkable, migrateState, name, unitDef, validateMapDef, type GameState, type MapDef, type Unit } from './index';
import { fire, run } from './encounter';
import { dealDamage, runHollowTurn } from './engine';
import { computeReach } from './pathfinding';

const ID = 'wreckage', owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const start = (seed = 1, n = 4, act: 1 | 2 = 1): GameState => createGame({ seed, owners, mapId: ID, heroes: HERO_IDS.slice(0, n), act });
const ctxOf = (s: GameState) => ({ s, map: getMap(ID), events: [], debug: false }) as Parameters<typeof run>[0];
const one = (s: GameState, defId: string): Unit => Object.values(s.units).find((u) => u.defId === defId && !u.dead)!;
const all = (s: GameState, defId: string): Unit[] => Object.values(s.units).filter((u) => u.defId === defId && !u.dead);
const area = (u: Unit) => getMap(ID).areaAt(u.x, u.y);
const heroes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'hero');
const told = (s: GameState) => s.log.map((l) => JSON.stringify(l.msg)).join('\n');
/** The heroes out of the way, so that only what is tried happens. */
const away = (s: GameState) => heroes(s).forEach((h, i) => Object.assign(h, { x: 14 + i, y: 4 }));
/** Straight to the lair, with Eliza found out. */
const lair = (seed = 1, n = 4, act: 1 | 2 = 1) => { const s = start(seed, n, act), e = one(s, 'lady_eliza'); away(s); Object.assign(e, { x: 10, y: 24, tail: { x: 0, y: 1 }, hp: 5 }); fire(ctxOf(s), { type: 'hollow' }); return s; };

describe('De entre los restos', () => {
  it('es un mapa válido y sobrevive a exportarse', () => {
    const def = getMap(ID).def;
    expect(validateMapDef(def)).toEqual([]);
    expect(JSON.parse(JSON.stringify(def))).toEqual(def);
  });

  it('el validador avisa de lo que no existe', () => {
    const wrong = (f: (e: NonNullable<NonNullable<MapDef['mission']>['encounter']>) => void) => { const d = structuredClone(getMap(ID).def); f(d.mission!.encounter!); return validateMapDef(d).length; };
    expect(wrong((e) => { e.gifts![0]!.defId = 'nadie'; })).toBeGreaterThan(0);
    expect(wrong((e) => { e.gifts![0]!.cover = 0; })).toBe(1);
    expect(wrong((e) => { e.gifts![1]!.dodge = ['crimson']; })).toBe(1);
    expect(wrong((e) => { e.triggers!.push({ id: 'x', on: { type: 'felled', defId: 'nadie' }, do: [] }); })).toBe(1);
    expect(wrong((e) => { e.triggers!.push({ id: 'x', on: { type: 'start' }, when: [{ type: 'near', defId: 'lady_eliza', at: 'ninguna' }], do: [{ type: 'recall', defId: 'lady_eliza', at: 'ninguna', heal: ['ash'] }] }); })).toBe(3);
    expect(wrong((e) => { e.triggers!.push({ id: 'x', on: { type: 'start' }, do: [{ type: 'role', defId: 'lady_eliza', role: { kind: 'seeker', at: 'ninguna' } }] }); })).toBe(1);
    expect(wrong((e) => { e.triggers!.push({ id: 'x', on: { type: 'start' }, do: [{ type: 'spawn', defId: 'lady_eliza', at: 'entrance', relic: 'iron_sword' }] }); })).toBe(1);
  });

  it('las dos pruebas dicen dónde cae cada héroe', () => {
    const seen: Record<string, number> = {};
    for (let seed = 1; seed <= 40; seed++) for (const h of heroes(start(seed))) { const a = area(h)!.replace(/_\d$/, ''); seen[a] = (seen[a] ?? 0) + 1; expect(isWalkable(start(seed), getMap(ID), h.x, h.y)).toBe(true); }
    expect(Object.keys(seen).sort()).toEqual(['cruce', 'emboscada', 'ladera']);
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(15);
  });

  it('se llega a todo el valle, y a la sala solo cuando la puerta se abre', () => {
    const s = start(), map = getMap(ID), at = (g: GameState, x: number, y: number) => computeReach(g, map, heroes(g)[0]!, 999).has(y * map.width + x);
    expect([at(s, 10, 44), at(s, 30, 23), at(s, 38, 20), at(s, 22, 29)]).toEqual([true, true, false, false]);
    for (const [id, x, y] of [['gate_32_23', 31, 23], ['gate_18_29', 17, 29], ['decoy', 10, 24]] as const) { Object.assign(heroes(s)[0]!, { x, y }); expect(applyCommand(s, 'p', { type: 'interact', heroId: heroes(s)[0]!.id as never, objectId: id }).ok).toBe(false); }
    const l = lair();
    expect([at(l, 38, 20), at(l, 44, 10)]).toEqual([true, false]); // the cave stays shut until somebody opens it
    for (const id of ['gate_32_22', 'gate_32_23', 'gate_32_24']) l.objects[id]!.state = 'closed';
    expect([at(l, 38, 20), at(l, 28, 41), at(l, 47, 41)]).toEqual([false, true, true]); // the ledge alone goes down to the chasm, and the hall is one door further
    l.objects['door_34_31']!.state = 'open';
    expect(at(l, 38, 20)).toBe(true);
  });

  it('los Ettins no suben a buscar a nadie hasta que Merick abre el abismo', () => {
    const s = lair(), ettins = () => all(s, 'crypt_brute');
    expect(ettins().map((u) => u.role)).toEqual([{ kind: 'guard', area: 'abismo' }, { kind: 'guard', area: 'abismo' }]);
    for (let i = 0; i < 2; i++) { runHollowTurn(ctxOf(s)); s.phase = 'heroes'; away(s); }
    expect(ettins().every((u) => area(u) === 'abismo')).toBe(true);
    s.flags['opened'] = true; fire(ctxOf(s), { type: 'flag', id: 'opened' });
    expect(ettins().map((u) => u.role)).toEqual([undefined, undefined]);
  });

  it('Eliza baja hacia el carruaje sin entretenerse, y Merick duerme', () => {
    const s = start(), e = one(s, 'lady_eliza'), map = getMap(ID);
    away(s);
    expect([area(e), one(s, 'merick').awake]).toEqual(['entrada', false]);
    const way = () => computeReach(s, map, { ...e, x: 10, y: 24, tail: undefined } as Unit, 999).get(e.y * map.width + e.x)?.cost ?? 0;
    for (let i = 0, was = way(); i < 3 && !s.flags['lair']; i++) { runHollowTurn(ctxOf(s)); if (!s.flags['lair']) { expect(way()).toBeLessThan(was); was = way(); } s.phase = 'heroes'; }
  });

  it('Eliza lleva el Beso del Escorpión: el primer golpe que acierta en cada ronda envenena', () => {
    let poisoned = 0, touched = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = start(seed), e = one(s, 'lady_eliza'), [h, ...rest] = heroes(s);
      expect(e.relic).toBe('trueshot');
      rest.forEach((x, i) => Object.assign(x, { x: 14 + i, y: 4 })); Object.assign(h!, { x: e.x, y: e.y - 2 }); const hp = h!.hp;
      runHollowTurn(ctxOf(s));
      if (h!.hp < hp) touched++;
      if (h!.statuses.some((x) => x.id === 'poisoned')) poisoned++;
    }
    expect(touched).toBeGreaterThan(3);
    expect(poisoned).toBeGreaterThan(3);
  });

  it('junto al carruaje al empezar su turno, descubre el engaño: se va a su sala entera y limpia, y todo se abre', () => {
    const s = start(), e = one(s, 'lady_eliza');
    away(s); Object.assign(e, { x: 10, y: 24, tail: { x: 0, y: 1 }, hp: 5, statuses: [{ id: 'burning', rounds: 2 }] });
    expect([s.objects['decoy']!.state, s.objects['gate_32_22']!.state]).toEqual(['mark', 'closed']);
    fire(ctxOf(s), { type: 'hollow' });
    expect([area(e), e.hp, e.statuses, e.role]).toEqual(['sala', e.maxHp, [], { kind: 'guard', area: 'sala' }]);
    expect([s.objects['decoy']!.state, s.objects['gate_32_22']!.state, s.objects['gate_18_29']!.state, s.objects['door_40_13']!.state]).toEqual(['open', 'open', 'open', 'closed']);
    expect([all(s, 'barghest').length, all(s, 'veil_spider').length, all(s, 'crypt_brute').length]).toEqual([3, 3, 2]);
    expect(s.objective.id).toBe('eliza');
    fire(ctxOf(s), { type: 'hollow' });
    expect(all(s, 'mire_mother').length).toBe(2); // no more help from the river
  });

  it('si la derriban antes, no cae: vuelve a la sala con lo que le den dos dados', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = start(seed), e = one(s, 'lady_eliza');
      dealDamage(ctxOf(s), e, 99, 'test', true);
      expect([e.dead ?? false, area(e), s.flags['lair'], s.phase]).toEqual([false, 'sala', true, 'heroes']);
      expect(e.hp).toBeGreaterThan(0); expect(e.hp).toBeLessThan(e.maxHp);
    }
  });

  it('mientras dura el engaño, los suyos la cubren; después no', () => {
    const s = start(), e = one(s, 'lady_eliza'), [a, b] = all(s, 'goblin_archer'), map = getMap(ID);
    away(s); Object.assign(e, { x: 13, y: 23, tail: { x: 0, y: 1 } });
    const h = heroes(s)[0]!, armor = () => bonusOf(s, map, h, e, ABILITIES[unitDef(h).basic]!).armor;
    const bare = armor();
    Object.assign(a!, { x: 12, y: 22 }); Object.assign(b!, { x: 14, y: 22 });
    expect(armor()).toBe(bare + 2);
    s.flags['lair'] = true;
    expect(armor()).toBe(bare);
    expect(name(e)).toBe('Lady Eliza Farrow');
    e.defId = 'morvane'; // a game saved when she still borrowed that sheet
    expect(one(migrateState(s), 'lady_eliza')).toBe(e);
  });

  it('en su sala se desvanece ante el golpe, a veces lo pierde quien ataca, y nunca sale de ella', () => {
    let lost = 0, landed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = lair(seed), e = one(s, 'lady_eliza'), h = heroes(s).find((x) => x.defId === 'kael')!;
      Object.assign(h, { x: e.x - 1, y: e.y, ap: 2 }); s.activeHeroId = h.id as never; s.phase = 'heroes';
      const hp = e.hp, r = applyCommand(s, 'p', { type: 'ability', heroId: h.id as never, abilityId: unitDef(h).basic, target: { unitId: e.id } });
      expect(r.ok).toBe(true);
      const t = r.ok ? r.state : s, now = one(t, 'lady_eliza');
      expect(area(now)).toBe('sala');
      if (told(t).includes('blowLost')) { lost++; expect(now.hp).toBe(hp); expect(t.units[h.id]!.ap).toBe(1); expect(told(t)).toContain('/mist'); } else landed++;
    }
    expect(lost).toBeGreaterThan(3); expect(landed).toBeGreaterThan(3);
  });

  it('la llamada empieza al pisar la sala, o a la séptima ronda; suma uno por turno y uno por héroe caído, y con diez se acaba', () => {
    const s = lair(), n = () => s.gauges!['call']!.n;
    fire(ctxOf(s), { type: 'hollow' });
    expect(n()).toBe(0);
    s.flags['calling'] = true;
    fire(ctxOf(s), { type: 'hollow' });
    expect(n()).toBe(1);
    heroes(s)[0]!.downed = true; heroes(s)[1]!.downed = true;
    fire(ctxOf(s), { type: 'round' });
    expect(n()).toBe(3);
    run(ctxOf(s), [{ type: 'gauge', id: 'call', n: 7 }]);
    expect([s.phase, s.outcomes]).toEqual(['defeat', expect.arrayContaining(['wreckage:overrun'])]);
  });

  it('vencerla en su sala gana la misión', () => {
    const s = lair();
    dealDamage(ctxOf(s), one(s, 'lady_eliza'), 99, 'test', true);
    expect([s.phase, s.outcomes]).toEqual(['victory', expect.arrayContaining(['wreckage:unmasked'])]);
  });

  it('Merick abre la cueva y luego el abismo; con pocos héroes se retira a la repisa', () => {
    for (const [n, role] of [[4, 'guard'], [2, 'seeker']] as const) {
      const s = lair(3, n), doors = () => ['door_40_13', 'door_34_31'].map((id) => s.objects[id]!.state);
      const seen = [doors().join()];
      for (let i = 0; i < 6; i++) { runHollowTurn(ctxOf(s)); s.phase = 'heroes'; away(s); if (doors().join() !== seen.at(-1)) seen.push(doors().join()); }
      expect(seen).toEqual(['closed,closed', 'open,closed', 'open,open']);
      expect(one(s, 'merick').role?.kind).toBe(role);
    }
  });

  it('se puede ganar y perder, y ninguna partida se atasca', () => {
    const ends = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const { state } = autoplay(createGame({ seed, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'bot'])), mapId: ID }), { maxCommands: 6000 });
      ends.add(state.phase);
    }
    expect([...ends].sort()).toEqual(['defeat', 'victory']);
  }, 60_000);
});
