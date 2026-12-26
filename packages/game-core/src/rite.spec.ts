import { describe, expect, it } from 'vitest';
import { ABILITIES, HERO_IDS, MAPS, applyCommand, autoplay, chebyshev, createGame, getMap, isWalkable, redactEvents, redactState, registerMap, unregisterMap, validateMapDef, type GameState, type MapDef, type Unit } from './index';
import { encounterOf, fire, run } from './encounter';
import { advanceClock, dealDamage, resolveAttack, runHollowTurn, spawnAt, validateAbility } from './engine';
import { runEnemyTurn } from './ai';
import { celebrate, raiseBlood, ritePhase, riteOf, shareOf, treadBlood } from './rite';
import { computeReach } from './pathfinding';
import { groupSize } from './stats';

const ID = 'crimson_liturgy', SEALS = ['seal_grave', 'seal_deep', 'seal_font'];
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const start = (seed = 1, n = 4, mapId = ID, act: 1 | 2 = 1): GameState => createGame({ seed, owners, mapId, heroes: HERO_IDS.slice(0, n), act });
const ctxOf = (s: GameState) => ({ s, map: getMap(s.mapId), events: [], debug: false }) as Parameters<typeof run>[0];
const put = (s: GameState, id: string, x: number, y: number) => { Object.assign(s.units[id]!, { x, y, ap: 2, move: 5 }); s.activeHeroId = id as never; s.phase = 'heroes'; };
const boss = (s: GameState): Unit => Object.values(s.units).find((u) => u.defId === 'chalice_priestess')!;
const wardens = (s: GameState): Unit[] => Object.values(s.units).filter((u) => u.defId === 'chalice_warden');
const stains = (s: GameState) => (s.marks ?? []).filter((m) => m.kind === 'blood').flatMap((m) => m.cells);
const open = (s: GameState, ids = SEALS) => { for (const id of ids) run(ctxOf(s), [{ type: 'flag', id }, { type: 'objective', id: 'seals', add: 1 }]); };
/** Any card, as if the hero's own weapon carried it. */
const can = (s: GameState, h: Unit, a: (typeof ABILITIES)[string], cell: { x: number; y: number }) => { try { validateAbility(s, getMap(s.mapId), h, { ...a, weapon: h.equipment.weapon }, { cell }); return true; } catch { return false; } };
const near = (s: GameState, id: string): [number, number] => { const o = s.objects[id]!; return [o.x, o.y + 1]; };

describe('La liturgia carmesí', () => {
  it('es un mapa válido y sobrevive a exportarse', () => {
    const def = getMap(ID).def;
    expect(validateMapDef(def)).toEqual([]);
    expect(JSON.parse(JSON.stringify(def))).toEqual(def);
  });

  it('el atajo de pruebas al jefe funciona aunque aquí ninguna meta se llame «boss»', () => {
    const r = applyCommand(start(), 'p', { type: 'debug', op: 'skipToBoss' }, { debug: true });
    expect(r).toMatchObject({ ok: true });
  });

  it('a cada hondura y a cada sello se llega, y a nadie le hace falta el santuario para ello', () => {
    const s = start(), map = getMap(ID), reach = computeReach(s, map, s.units['kael']!, 999);
    for (const id of SEALS) {
      const o = s.objects[id]!, beside = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: o.x + dx, y: o.y + dy }))).filter((c) => (c.x !== o.x || c.y !== o.y) && reach.has(c.y * map.width + c.x));
      expect(beside.length, id).toBeGreaterThanOrEqual(5); // from several sides
    }
    const r = map.def.areas.find((a) => a.id === 'santuario')!.rect;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) expect(reach.has(y * map.width + x), `${x},${y}`).toBe(false);
    for (const id of ['funeraria', 'abismo', 'oratorio']) expect(map.def.areas.some((a) => a.id === id)).toBe(true);
    expect(map.levelAt(18, 3) - map.levelAt(32, 12)).toBe(12);
  });

  it('ningún salto, teletransporte ni regreso cruza la puerta sellada', () => {
    const s = start(), map = getMap(ID), r = map.def.areas.find((a) => a.id === 'santuario')!.rect;
    let inside = 0;
    const jumps = Object.values(ABILITIES).filter((x) => x.targeting === 'cell');
    expect(jumps.map((a) => a.special)).toEqual(expect.arrayContaining(['teleport', 'reappear', 'disengage']));
    for (const a of jumps) for (const id of HERO_IDS) for (const [hx, hy] of [[18, 11], [17, 12], [9, 6], [9, 8]] as const) {
      const h = s.units[id]!;
      Object.assign(h, { x: hx, y: hy, ap: 9, fatigue: 0, usedThisActivation: [] });
      s.revealedAreas = ['vestibulo', 'atrio', 'oratorio'];
      if (a.id === 'reappear') h.hidden = { x: hx, y: hy } as never; else delete h.hidden;
      for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
        expect(can(s, h, a, { x, y }), `${a.id} ${x},${y}`).toBe(false);
      }
    }
    // the same cards do land on this side of the door
    for (const a of jumps) { const h = s.units['kael']!; Object.assign(h, { x: 18, y: 12 }); h.hidden = (a.id === 'reappear' ? { x: 18, y: 12 } : undefined) as never; inside += +can(s, h, a, { x: 17, y: 12 }); }
    expect(inside).toBeGreaterThan(2);
    delete s.units['kael']!.hidden;
    put(s, 'kael', 18, 11); // the hero beside the door cannot just open it
    expect(applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: 'gate_18_10' }).ok).toBe(false);
  });

  it('un sello pide estar al lado, el turno propio y una acción; si falla cobra y sigue ahí', () => {
    const s = start(5);
    put(s, 'kael', 18, 23);
    expect(applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: 'seal_grave' }).ok).toBe(false);
    let failed = 0, broken = 0;
    for (const id of SEALS) for (let seed = 1; seed <= 30; seed++) {
      const g = start(seed); run(ctxOf(g), [{ type: 'reveal', area: getMap(ID).areaAt(g.objects[id]!.x, g.objects[id]!.y)! }]);
      put(g, 'eldric', ...near(g, id));
      expect(applyCommand({ ...g, phase: 'enemies' }, 'p', { type: 'interact', heroId: 'eldric', objectId: id }).ok).toBe(false);
      expect(applyCommand(g, 'q', { type: 'interact', heroId: 'eldric', objectId: id }).ok).toBe(false);
      const before = { hp: g.units['eldric']!.hp, tired: g.units['eldric']!.fatigue }, r = applyCommand(g, 'p', { type: 'interact', heroId: 'eldric', objectId: id });
      expect(r.ok).toBe(true);
      const u = r.state.units['eldric']!;
      expect(u.ap).toBe(1);
      if (r.state.flags[id]) { broken++; expect(r.state.objects[id]!.state).toBe('open'); expect(applyCommand(r.state, 'p', { type: 'interact', heroId: 'eldric', objectId: id }).ok).toBe(false); }
      else { failed++; expect(r.state.objects[id]!.state).toBe('closed'); expect(u.hp < before.hp || u.fatigue > before.tired || stains(r.state).length > 0, id).toBe(true); }
    }
    expect(failed).toBeGreaterThan(5); expect(broken).toBeGreaterThan(5);
  });

  it('en cualquier orden, el tercer sello abre la puerta una sola vez', () => {
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const s = start(), ctx = ctxOf(s);
      for (const [k, i] of order.entries()) {
        expect(s.objects['gate_18_10']!.state).toBe('closed');
        run(ctx, [{ type: 'flag', id: SEALS[i]! }, { type: 'objective', id: 'seals', add: 1 }]);
        if (k < 2) expect(s.objective).toMatchObject({ id: 'seals', progress: k + 1 });
      }
      expect(s.objects['gate_18_10']!.state).toBe('open');
      expect(s.objective.id).toBe('priestess');
      expect(s.revealedAreas).toContain('santuario');
      for (const i of order) run(ctx, [{ type: 'flag', id: SEALS[i]! }]);
      expect(ctx.events.filter((e) => e.type === 'object' && e.objectId === 'gate_18_10')).toHaveLength(1);
    }
  });
});

describe('el rito', () => {
  it('solo avanza con sus acciones, que se pagan con vida', () => {
    const s = start(2), e = boss(s), r = riteOf(getMap(ID))!;
    s.phase = 'enemies';
    for (const id of ['blood_offering', 'crimson_invocation']) for (let i = 0; i < 12; i++) {
      s.clock!.progress = 0; e.hp = 20;
      const ctx = ctxOf(s), hp = e.hp;
      celebrate(ctx, e, ABILITIES[id]!);
      const did = ctx.events.find((x) => x.type === 'rite')!;
      if (did.type !== 'rite') throw new Error('sin rito');
      expect(hp - e.hp).toBe(did.cost);
      expect(s.clock!.progress).toBe(did.gain);
      const test = ctx.events.find((x) => x.type === 'test');
      if (id === 'blood_offering') expect([did.cost, did.gain]).toEqual([r.minor.cost, r.minor.gain]);
      else expect(did.gain).toBe(r.major.gain + (test?.type === 'test' && test.passed ? did.cost : 0));
    }
    // a whole round with her held: not a step
    s.clock!.progress = 5; e.dead = true;
    runHollowTurn(ctxOf(s));
    expect(s.clock!.progress).toBe(5);
  });

  it('nunca paga por debajo de su reserva, ni muere de ello', () => {
    const s = start(2), e = boss(s), r = riteOf(getMap(ID))!;
    s.phase = 'enemies';
    for (let i = 0; i < 80; i++) { s.clock!.progress = 0; celebrate(ctxOf(s), e, ABILITIES[i % 2 ? 'blood_offering' : 'crimson_invocation']!); expect(e.hp).toBeGreaterThanOrEqual(r.keeps); }
    expect(e.hp).toBe(r.keeps);
    e.cooldowns = {};
    const ctx = ctxOf(s); runEnemyTurn(ctx, e);
    expect(ctx.events.some((x) => x.type === 'rite')).toBe(false); // no longer a legal action
  });

  it('el límite sale del tamaño del grupo y las fases, de cuánto lleva', () => {
    expect([2, 3, 4].map((n) => start(1, n).clock!.limit)).toEqual(riteOf(getMap(ID))!.limit);
    expect([0, 8, 9, 17, 18, 23, 24].map((progress) => ritePhase({ progress, limit: 24 }))).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  it('las cartas de presagio no lo empujan', () => {
    const s = start(3);
    s.hollow = { deck: [], hand: Array(6).fill('hour_of_ash'), discard: [], usedOn: [] };
    boss(s).dead = true;
    s.phase = 'enemies';
    runHollowTurn(ctxOf(s));
    expect(s.clock!.progress).toBe(0);
  });

  it('la última gota es derrota y ya no se deshace; si ella cae antes, es victoria y el rito no vuelve', () => {
    const lost = start(), ctx = ctxOf(lost);
    lost.phase = 'enemies';
    advanceClock(ctx, 99);
    expect([lost.phase, lost.outcomes]).toEqual(['defeat', ['crimson_liturgy:completed']]);
    dealDamage(ctx, boss(lost), 999, 'kael', true);
    advanceClock(ctx, 5);
    expect([lost.phase, lost.outcomes]).toEqual(['defeat', ['crimson_liturgy:completed']]);
    expect(ctx.events.filter((e) => e.type === 'gameOver')).toHaveLength(1);

    for (const [progress, outcome] of [[4, 'silenced'], [29, 'spilled']] as const) {
      const won = start(), w = ctxOf(won);
      won.clock!.progress = progress;
      dealDamage(w, boss(won), 999, 'kael', true);
      advanceClock(w, 99);
      expect([won.phase, won.outcomes]).toEqual(['victory', [`crimson_liturgy:${outcome}`]]);
      expect(w.events.filter((e) => e.type === 'gameOver')).toHaveLength(1);
    }
  });

  it('lo cierra si puede, y explica por qué hace lo que hace', () => {
    const s = start(4); open(s);
    const e = boss(s);
    put(s, 'kael', e.x, e.y + 1); s.phase = 'enemies';
    s.clock!.progress = s.clock!.limit - 1;
    const ctx = ctxOf(s); runEnemyTurn(ctx, e);
    expect(s.phase).toBe('defeat');
    expect(s.aiTrace!.join('\n')).toMatch(/rito 29\/30.*lo cierra/);
  });

  it('a tres cuartos nada la aparta de él, ni un héroe a punto de caer', () => {
    const s = start(4); open(s);
    const e = boss(s), k = s.units['kael']!; Object.assign(k, { x: e.x, y: e.y + 2, hp: 1 });
    s.revealedAreas.push('santuario'); s.phase = 'enemies'; s.clock!.progress = Math.ceil(s.clock!.limit * 0.75);
    const was = s.clock!.progress; runEnemyTurn(ctxOf(s), e);
    expect(s.clock!.progress).toBeGreaterThan(was);
  });

  it('no lo deja parado más de dos rondas por rematar a quien se acaba de levantar', () => {
    for (const [idle, goes] of [[2, false], [3, true]] as const) {
      const s = start(4); open(s);
      const e = boss(s), k = s.units['kael']!; Object.assign(k, { x: e.x, y: e.y + 2, hp: 1 });
      s.revealedAreas.push('santuario'); s.phase = 'enemies'; s.round = 10; s.flags['rite_at'] = 10 - idle;
      const was = s.clock!.progress; runEnemyTurn(ctxOf(s), e);
      expect(s.clock!.progress > was, `${idle} rondas`).toBe(goes);
    }
  });

  it('dos partidas con la misma semilla son la misma', () => {
    const play = () => autoplay(start(9, 3), { maxCommands: 60 });
    const a = play(), b = play();
    expect(a.state).toEqual(b.state); expect(a.events).toEqual(b.events);
  });
});

describe('la sangre del suelo', () => {
  const bled = (seed: number, n = 4) => {
    const s = start(seed, n);
    run(ctxOf(s), [{ type: 'reveal', area: 'atrio' }]);
    HERO_IDS.slice(0, n).forEach((h, i) => Object.assign(s.units[h]!, { x: 16 + i, y: 18 }));
    s.phase = 'enemies';
    return s;
  };

  it('solo cae en suelo libre a la vista, nunca en el vestíbulo ni dos veces en la misma casilla', () => {
    const r = riteOf(getMap(ID))!, map = getMap(ID);
    for (let seed = 1; seed <= 20; seed++) {
      const s = bled(seed);
      for (let i = 0; i < 8; i++) { s.clock!.progress = 0; celebrate(ctxOf(s), boss(s), ABILITIES['crimson_invocation']!); }
      const cells = stains(s);
      expect(cells.length).toBeLessThanOrEqual(r.blood.most);
      expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(cells.length);
      for (const c of cells) {
        expect(isWalkable(s, map, c.x, c.y)).toBe(true);
        expect(r.blood.spare).not.toContain(map.areaAt(c.x, c.y));
        expect(s.revealedAreas).toContain(map.areaAt(c.x, c.y));
        expect(Object.values(s.units).some((u) => !u.dead && u.x === c.x && u.y === c.y)).toBe(false);
      }
    }
  });

  it('quien la pisa se cansa una vez y la borra; sin Aliento, le cuesta vida', () => {
    const s = bled(1), k = s.units['kael']!, ctx = ctxOf(s);
    s.marks = [{ id: 'b', by: boss(s).id, kind: 'blood', cells: [{ x: 15, y: 18 }, { x: 14, y: 18 }], until: 9, once: true }];
    const tired = k.fatigue;
    treadBlood(ctx, k, { x: 15, y: 18 }); treadBlood(ctx, k, { x: 15, y: 18 });
    expect(k.fatigue).toBe(tired + 1);
    expect(stains(s)).toEqual([{ x: 14, y: 18 }]);
    k.fatigue = 99; const hp = k.hp;
    treadBlood(ctx, k, { x: 14, y: 18 });
    expect(k.hp).toBe(hp - 1);
    expect(s.marks).toBeUndefined();
    // walking over it is what counts, with a real command
    const g = bled(1); put(g, 'kael', 16, 18);
    g.marks = [{ id: 'b', by: boss(g).id, kind: 'blood', cells: [17, 18, 19].map((y) => ({ x: 15, y })), until: 9, once: true }];
    const was = g.units['kael']!.fatigue, r = applyCommand(g, 'p', { type: 'move', heroId: 'kael', to: { x: 14, y: 18 } });
    expect([r.ok, stains(r.state).length, r.state.units['kael']!.fatigue]).toEqual([true, 2, was + 1]);
  });

  it('da un turno entero para borrarla, y lo que sale de ella cabe en su grupo y en su casilla', () => {
    for (const n of [2, 3, 4]) {
      const s = bled(3, n), cap = groupSize('risen_penitent', n).commons;
      const cells = [13, 14, 15, 20, 21, 22].map((x) => ({ x, y: 19 }));
      s.marks = [{ id: 'b', by: boss(s).id, kind: 'blood', cells, until: s.round + 1, once: true }];
      raiseBlood(ctxOf(s));
      expect(Object.values(s.units).filter((u) => u.defId === 'risen_penitent')).toHaveLength(0);
      s.round++;
      Object.assign(s.units['kael']!, { x: 13, y: 19 }); // someone on it: nothing can come out there
      const ctx = ctxOf(s); raiseBlood(ctx); raiseBlood(ctx);
      const up = Object.values(s.units).filter((u) => u.defId === 'risen_penitent');
      expect(up).toHaveLength(cap);
      expect(up.every((u) => u.x !== 13)).toBe(true);
      expect(ctx.events.filter((e) => e.type === 'spawned' && e.from === 'grave')).toHaveLength(cap);
      expect(stains(s)).toHaveLength(6 - cap); // the rest stays for the next turn, as its rite says
      const def = structuredClone(MAPS[ID]!) as MapDef; def.id = 'fading'; def.mission!.encounter!.rite!.blood.stays = false; registerMap(def);
      s.mapId = 'fading'; raiseBlood({ ...ctxOf(s) }); s.round++; raiseBlood(ctxOf(s));
      expect(stains(s)).toHaveLength(0);
      unregisterMap('fading');
    }
  });
});

describe('La sangre más floja del Acto II', () => {
  const at = (area: string, y: number, x: number, n: number, act: 1 | 2) => {
    const s = start(5, n, ID, act);
    run(ctxOf(s), [{ type: 'reveal', area }]);
    HERO_IDS.slice(0, n).forEach((h, i) => Object.assign(s.units[h]!, { x: x + i, y }));
    s.phase = 'enemies';
    return s;
  };
  const shed = (s: GameState, id: string) => { const was = stains(s).length; celebrate(ctxOf(s), boss(s), ABILITIES[id]!); return stains(s).length - was; };

  it.each([[1, 2, 1, 1], [1, 3, 1, 2], [1, 4, 1, 3], [2, 2, 0, 1], [2, 3, 0, 1], [2, 4, 0, 2]] as const)('acto %i con %i héroes: la ofrenda mancha %i y la invocación %i', (act, n, minor, major) => {
    const s = at('atrio', 18, 16, n, act);
    expect([shed(s, 'blood_offering'), shed(s, 'crimson_invocation')]).toEqual([minor, major]);
  });

  it.each([[1, 2, true], [1, 4, true], [2, 2, false], [2, 3, false], [2, 4, false]] as const)('acto %i con %i héroes: que su sangre baje a la gruta es %s, y un sello que falla mancha siempre', (act, n, falls) => {
    const s = at('funeraria', 19, 3, n, act);
    expect(shed(s, 'crimson_invocation') > 0).toBe(falls);
    const was = stains(s).length;
    run(ctxOf(s), [{ type: 'stain', n: 2 }], s.units['kael']);
    expect(stains(s).length).toBe(was + 2);
  });

  it.each([[1, 2, undefined], [2, 2, 'oratorio'], [2, 3, undefined]] as const)('acto %i con %i héroes: el cultista guarda %s', (act, n, area) => {
    const role = Object.values(start(1, n, ID, act).units).find((u) => u.defId === 'ashen_cultist')!.role;
    expect(role).toEqual(area && { kind: 'guard', area });
  });
});

describe('el golpe compartido', () => {
  const ready = () => { const s = start(6); open(s); const e = boss(s), [a, b] = wardens(s); Object.assign(a!, { x: e.x - 1, y: e.y, awake: true }); Object.assign(b!, { x: e.x + 1, y: e.y, awake: true }); put(s, 'kael', e.x, e.y + 1); return { s, e, a: a!, b: b!, k: s.units['kael']! }; };

  it('lo que recibe el guardián es justo lo que ella no recibe, y nunca más de la mitad', () => {
    let shared = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { s, e, a, b, k } = ready(); s.rngState = seed * 7919; e.hp = 40;
      const plain = structuredClone(s); for (const u of Object.values(plain.units)) if (u.defId === 'chalice_warden') u.dead = true;
      const before = e.hp + a.hp + b.hp, ctx = ctxOf(s);
      resolveAttack(ctx, k, e, ABILITIES['crushing_maul']!);
      const alone = plain.units[e.id]!, was = alone.hp;
      resolveAttack(ctxOf(plain), plain.units['kael']!, alone, ABILITIES['crushing_maul']!);
      expect(before - e.hp - a.hp - b.hp).toBe(was - alone.hp);
      const links = ctx.events.filter((x) => x.type === 'link');
      expect(links.length).toBeLessThanOrEqual(1);
      for (const l of links) if (l.type === 'link') { shared++; expect(l.amount).toBeGreaterThan(0); expect(l.amount).toBeLessThanOrEqual(Math.min(3, 40 - e.hp)); }
    }
    expect(shared).toBeGreaterThan(20);
  });

  it('cada guardián una vez por ronda, al lado y en pie; nunca con más de la vida que le queda', () => {
    const { s, e, a, b, k } = ready(), ctx = ctxOf(s);
    a.hp = 1; b.hp = 6;
    expect(shareOf(ctx, e, k, 8)).toMatchObject({ guard: { id: b.id }, n: 3 });
    (b.notes ??= {})['shared'] = s.round;
    expect(shareOf(ctx, e, k, 8)).toMatchObject({ guard: { id: a.id }, n: 1 });
    a.x = e.x - 3;
    expect(shareOf(ctx, e, k, 8)).toBeUndefined();
    delete b.notes; b.statuses = [{ id: 'stunned', rounds: 1 }];
    expect(shareOf(ctx, e, k, 8)).toBeUndefined();
    b.statuses = []; b.dead = true;
    expect(shareOf(ctx, e, k, 8)).toBeUndefined();
    b.dead = false;
    expect(shareOf(ctx, b, k, 8)).toBeUndefined(); // a blow at a guardian goes to nobody else
    expect(shareOf(ctx, e, a, 8)).toBeUndefined();
    expect(shareOf(ctx, e, k, 1)).toBeUndefined();
  });
});

describe('red y guardado del rito', () => {
  it('una partida guardada a medias sigue igual, sin abrir ni pagar nada otra vez', () => {
    const s = start(8); open(s, ['seal_grave', 'seal_font']);
    s.clock!.progress = 11; s.phase = 'enemies';
    celebrate(ctxOf(s), boss(s), ABILITIES['blood_offering']!);
    s.phase = 'heroes';
    const back = JSON.parse(JSON.stringify(s)) as GameState;
    expect(back).toEqual(s);
    expect([back.flags['seal_grave'], back.flags['seal_font'], back.flags['seal_deep'], back.clock!.progress]).toEqual([true, true, undefined, 12]);
    fire(ctxOf(back), { type: 'start' }); fire(ctxOf(back), { type: 'flag', id: 'seal_grave' });
    expect(back.objects['gate_18_10']!.state).toBe('closed');
    expect(back.objective.progress).toBe(2);
    const a = autoplay(back, { maxCommands: 20 }), b = autoplay(s, { maxCommands: 20 });
    expect(a.state).toEqual(b.state);
  });

  it('el cliente no ve a quien canta tras la puerta, pero sí cuánto lleva y qué ha manchado', () => {
    const s = start(8); run(ctxOf(s), [{ type: 'reveal', area: 'atrio' }]); Object.assign(s.units['kael']!, { x: 18, y: 17 });
    s.phase = 'enemies';
    const ctx = ctxOf(s); celebrate(ctx, boss(s), ABILITIES['crimson_invocation']!);
    const seen = redactState(s), told = redactEvents(ctx.events, seen, seen);
    expect(Object.values(seen.units).some((u) => u.defId === 'chalice_priestess')).toBe(false);
    expect(told.some((e) => e.type === 'rite' || e.type === 'test' || (e.type === 'damage' && e.targetId === boss(s).id))).toBe(false);
    expect(told.some((e) => e.type === 'clock')).toBe(true);
    expect(told.filter((e) => e.type === 'marks').length).toBe(stains(s).length ? 1 : 0);
    expect(JSON.stringify(told)).not.toContain('Ivenna');
  });
});

describe('las reglas valen para cualquier mapa', () => {
  it('otro mapa celebra su rito con otra figura, y uno mal escrito se explica', () => {
    const def = structuredClone(MAPS[ID]!) as MapDef; def.id = 'other_rite';
    def.enemies = def.enemies.map((e) => (e.defId === 'chalice_warden' ? { ...e, defId: 'hollow_guard' } : e));
    def.mission!.encounter!.rite!.shield = { by: 'hollow_guard', most: 2 };
    def.mission!.encounter!.rite!.blood.rises = 'drowned';
    expect(validateMapDef(def)).toEqual([]);
    const bad = structuredClone(def); bad.mission!.encounter!.rite!.by = 'merick'; delete bad.clock;
    bad.mission!.encounter!.rite!.blood.mild = [{ minor: 0 }, { when: [{ type: 'gauge', id: 'nada' }], minor: -1, spare: ['ninguna'] }];
    expect(validateMapDef(bad).join('\n')).toMatch(/reloj «rite»[\s\S]*ninguna carta de ofrenda/);
    expect(validateMapDef(bad).join('\n')).toMatch(/medidor «nada»[\s\S]*área «ninguna»[\s\S]*sangre más floja/);
  });

  it('sin rito en el mapa, ella solo pelea', () => {
    const s = start(1, 4, 'rellegar_archives'), ctx = ctxOf(s);
    spawnAt(ctx, 'chalice_priestess', 1, [{ x: 20, y: 22 }]);
    s.phase = 'enemies';
    const e = boss(s); runEnemyTurn(ctx, e);
    expect(ctx.events.some((x) => x.type === 'rite')).toBe(false);
    expect(ctx.events.some((x) => x.type === 'attack' && x.attackerId === e.id) || chebyshev(e, { x: 20, y: 22 }) > 0).toBe(true);
    expect(encounterOf(getMap('rellegar_archives'))!.rite).toBeUndefined();
  });
});
