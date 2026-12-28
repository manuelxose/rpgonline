// Tokens of a secret colour (tokens.ts), a commander who gets up again (undying.ts) and the red door, on the monastery they were made for.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  HERO_IDS, addStatus, applyCommand, canTrade, createGame, dealDamage, getMap, isUnitVisible, redactState, resolveAttack, revealToken, runHollowTurn, tokenAtHand, unitAt, walkPath,
  ABILITIES, type Cell, type Ctx, type GameCommand, type GameState, type TokenColour, type Unit,
} from './index';

const P = 'p1', owners = Object.fromEntries(HERO_IDS.map((h) => [h, P])), MAP = 'saradyn_monastery';
let s: GameState, ctx: Ctx, party: Unit[], kael: Unit, sylra: Unit;
const put = (u: Unit, x: number, y: number) => Object.assign(u, { x, y });
const send = (command: GameCommand) => { const r = applyCommand(s, P, command); if (r.ok) { s = r.state; rebind(); } return r; };
const rebind = () => { ctx = { s, map: getMap(MAP), events: [], debug: false }; party = HERO_IDS.map((h) => s.units[h]!).filter(Boolean); [kael, sylra] = [s.units['kael']!, s.units['sylra']!]; };
const foe = (defId: string) => Object.values(s.units).find((u) => u.defId === defId)!;
const alone = (...keep: Unit[]) => { for (const u of Object.values(s.units)) if (u.side === 'enemy' && !keep.includes(u)) delete s.units[u.id]; };
const hands = (o: Partial<Record<string, TokenColour[]>>) => { for (const h of party) h.tokens = [...(o[h.id] ?? [])]; };
/** Sir Alric, already in. */
const alric = (x: number, y: number) => {
  s.round = 2; ctx.s.phase = 'heroes'; s.fired = (s.fired ?? []).filter((t) => t !== 'alric');
  const u = structuredClone(foe('eliza')); Object.assign(u, { id: 'alric_1', defId: 'alric', name: 'Sir Alric Farrow', hp: 34, maxHp: 34, awake: true, x, y }); s.units[u.id] = u; s.fired!.push('alric'); return u;
};
beforeEach(() => { s = createGame({ seed: 5, owners, mapId: MAP }); rebind(); });

describe('the hidden tokens', () => {
  it('eight lie face down and two start on two different heroes; what lies there is secret, what a hero carries is the party\'s', () => {
    const lying = Object.values(s.objects).filter((o) => o.kind === 'token');
    expect(lying.map((o) => o.holds).sort()).toEqual([...Array(4).fill('blue'), ...Array(4).fill('red')]);
    expect(party.flatMap((h) => h.tokens!).sort()).toEqual(['green', 'white']);
    expect(party.filter((h) => h.tokens!.length === 1)).toHaveLength(2);
    const seen = redactState(s);
    expect(Object.values(seen.objects).filter((o) => o.kind === 'token' && o.holds)).toEqual([]);
    expect(Object.values(seen.units).flatMap((u) => u.tokens ?? []).sort()).toEqual(['green', 'white']);
  });

  it('before anybody plays the party hands them out as it likes; afterwards only on the move, to whoever is beside', () => {
    hands({ kael: ['white', 'green'] });
    expect(send({ type: 'trade', heroId: 'kael', withId: 'sylra', give: [0], take: [] }).ok).toBe(true);
    expect([kael.tokens, sylra.tokens]).toEqual([['green'], ['white']]);
    expect(s.activeHeroId).toBeNull();
    expect(canTrade(s, ctx.map, kael, structuredClone(kael))).toBe(false); // the screen works on copies
    expect(send({ type: 'activate', heroId: 'kael' }).ok).toBe(true);
    expect(canTrade(s, ctx.map, kael, sylra)).toBe(false); // beside, but it has not taken a step
    put(kael, 34, 4); walkPath(ctx, kael, [{ x: 34, y: 4 }, { x: 34, y: 5 }], 'walk');
    expect(canTrade(s, ctx.map, kael, sylra)).toBe(Math.abs(sylra.x - 34) <= 1);
    put(sylra, 33, 5);
    expect(send({ type: 'trade', heroId: 'kael', withId: 'sylra', give: [0], take: [0] }).ok).toBe(true);
    expect([kael.tokens, sylra.tokens]).toEqual([['white'], ['green']]);
    put(sylra, 30, 5);
    expect(send({ type: 'trade', heroId: 'kael', withId: 'sylra', give: [0], take: [] }).ok).toBe(false);
  });

  it('refuses places that are not in the hand, the same one twice, an empty trade and more than five', () => {
    hands({ kael: ['white'], sylra: ['red', 'red', 'red', 'red', 'blue'] });
    const bad = (give: unknown, take: unknown) => send({ type: 'trade', heroId: 'kael', withId: 'sylra', give, take } as GameCommand).ok;
    expect([bad([1], []), bad([0, 0], []), bad([], []), bad([-1], []), bad('0', []), bad([0.5], []), bad([0], [])]).toEqual(Array(7).fill(false));
    expect(bad([0], [4])).toBe(true);
  });

  it('a hero takes one from beside it for nothing, five at most, and its turn waits while one is at hand', () => {
    const o = Object.values(s.objects).find((x) => x.kind === 'token')!, colour = o.holds;
    s.revealedAreas.push(ctx.map.areaAt(o.x, o.y)!);
    hands({}); alone(); put(kael, o.x + 1, o.y); kael.ap = 0;
    expect(tokenAtHand(s, ctx.map, kael)).toBe(true);
    const ap = send({ type: 'activate', heroId: 'kael' }) && kael.ap;
    expect(send({ type: 'interact', heroId: 'kael', objectId: o.id }).ok).toBe(true);
    expect([kael.tokens, kael.ap, s.objects[o.id]]).toEqual([[colour], ap, undefined]);
    const next = Object.values(s.objects).find((x) => x.kind === 'token')!;
    s.revealedAreas.push(ctx.map.areaAt(next.x, next.y)!); put(kael, next.x + 1, next.y); kael.tokens = Array(5).fill('red');
    expect(send({ type: 'interact', heroId: 'kael', objectId: next.id }).ok).toBe(false);
  });

  it('a monk is only a monk; Helena burns every monster within 3 and mends every hero within 3; Tyrus loses the mission', () => {
    const eliza = foe('eliza'), far = foe('drowned');
    hands({ kael: ['red'] }); revealToken(ctx, kael, eliza);
    expect([kael.tokens, s.phase]).toEqual([[], 'heroes']);
    put(kael, 28, 28); put(sylra, 27, 27); put(eliza, 28, 30); put(far, 14, 4);
    for (const h of [kael, sylra]) { h.hp = 3; h.fatigue = 3; }
    const was = [eliza.hp, far.hp]; hands({ kael: ['green'] });
    revealToken(ctx, kael, eliza);
    expect([was[0]! - eliza.hp, was[1]! - far.hp]).toEqual([2, 0]);
    expect([kael.hp, kael.fatigue, sylra.hp, sylra.fatigue]).toEqual([5, 1, 5, 1]);
    hands({ sylra: ['white'] }); revealToken(ctx, sylra, eliza);
    expect(s.phase).toBe('defeat');
    expect(s.outcomes).toEqual([`${MAP}:taken`, `${MAP}:shown:green`, `${MAP}:shown:white`]); // who was found out, for the campaign
  });

  it('a commander pays a ✦ to find one out; a common monster never does', () => {
    const eliza = foe('eliza'), basic = ABILITIES['eliza_blade']!;
    let found = 0, embers = 0;
    for (let i = 0; i < 60; i++) {
      kael.hp = 99; kael.downed = false; hands({ kael: ['red', 'blue'] }); put(kael, 28, 29); put(eliza, 28, 30); ctx.events = [];
      resolveAttack(ctx, eliza, kael, basic);
      const hit = ctx.events.find((e) => e.type === 'attack')!.breakdown;
      if (!hit.miss && hit.embers) embers++;
      expect(2 - kael.tokens!.length).toBe(!hit.miss && hit.embers ? 1 : 0);
      found += 2 - kael.tokens!.length;
    }
    expect([found, embers > 0]).toEqual([embers, true]);
    const guard = foe('hollow_guard'); hands({ kael: ['red'] });
    for (let i = 0; i < 30; i++) { kael.hp = 99; put(guard, 27, 29); resolveAttack(ctx, guard, kael, ABILITIES['guard_strike'] ?? ABILITIES[Object.keys(ABILITIES).find((a) => a.startsWith('guard'))!]!); }
    expect(kael.tokens).toEqual(['red']);
  });

  it('on the Hollow\'s turn a monster goes to whoever lies unconscious with tokens and searches them', () => {
    const guard = foe('hollow_guard'); alone(guard); guard.awake = true; s.round = 1;
    for (const [i, h] of party.entries()) { put(h, 35 + (i % 2), 4 + (i >> 1)); h.activated = true; }
    put(kael, 27, 27); put(guard, 27, 24); Object.assign(kael, { hp: 0, downed: true }); hands({ kael: ['red', 'blue', 'red'] });
    runHollowTurn(ctx);
    expect(kael.tokens).toHaveLength(2);
    // already beside: a search is an action like any other, and it has two
    s.phase = 'heroes'; for (const h of party) h.activated = true;
    runHollowTurn(ctx);
    expect(kael.tokens).toHaveLength(0);
  });
});

describe('Sir Alric', () => {
  it('is never immobilized; out of health he lies unconscious, out of everybody\'s way but in sight', () => {
    const a = alric(28, 28); addStatus(ctx, a, 'immobilized', 1); addStatus(ctx, a, 'weakened', 1);
    expect(a.statuses.map((x) => x.id)).toEqual(['weakened']);
    put(kael, 27, 28); s.revealedAreas.push('profundidades');
    dealDamage(ctx, a, 99, 'kael', true);
    expect([a.dead, a.downed, a.hidden]).toEqual([false, true, { x: 28, y: 28 }]);
    expect(unitAt(s, 28, 28)).toBeUndefined();
    expect(isUnitVisible(s, ctx.map, a)).toBe(true);
    expect(redactState(s).units[a.id]?.hidden).toEqual({ x: 28, y: 28 });
  });

  it('comes round on the Hollow\'s turn with 3 for each hero, dazed: he keeps one of his two actions, so nobody can hold him down for ever', () => {
    const a = alric(28, 28); alone(a); s.revealedAreas.push('profundidades');
    for (const h of party) h.activated = true;
    put(kael, 28, 26);
    dealDamage(ctx, a, 99, 'kael', true); put(kael, 28, 28); // somebody stands where he fell
    hands({ sylra: ['white'] }); put(sylra, 28, 20);
    const hp = party.map((h) => h.hp);
    runHollowTurn(ctx);
    const walked = ctx.events.flatMap((e) => (e.type === 'moved' && e.unitId === a.id && e.mode === 'walk' ? [e.path.length - 1] : []));
    expect(walked).toHaveLength(1); expect(walked[0]).toBeLessThanOrEqual(3);
    expect([a.downed, a.hidden, a.hp]).toEqual([false, undefined, 3 * party.length]);
    expect(party.map((h) => h.hp)).toEqual(hp);
    expect(a.statuses).toEqual([]);
    expect(s.phase).toBe('heroes');
  });

  it('is there for the tokens: he walks past whoever carries none, and strikes them only when nobody carries any', () => {
    const turn = (carried: Partial<Record<string, TokenColour[]>>) => {
      s = createGame({ seed: 5, owners, mapId: MAP }); rebind();
      const a = alric(28, 28); alone(a); s.revealedAreas.push('profundidades'); hands(carried);
      for (const h of party) h.activated = true;
      put(sylra, 29, 28); put(kael, 28, 20); for (const h of party) if (h !== sylra && h !== kael) put(h, 24, 20);
      runHollowTurn(ctx);
      return [ctx.events.some((e) => e.type === 'attack' && e.attackerId === a.id && e.targetId === sylra.id), a.y < 28];
    };
    expect(turn({ kael: ['white', 'red'] })).toEqual([false, true]);
    expect(turn({})).toEqual([true, false]);
  });
});

describe('the red door', () => {
  const doors = () => ['gate_27_19', 'gate_28_19'].map((id) => s.objects[id]!.state);
  const kill = () => dealDamage(ctx, foe('eliza'), 99, 'kael', true);
  const key = () => { const o = Object.values(s.objects).find((x) => x.holds === 'key')!; s.revealedAreas.push(ctx.map.areaAt(o.x, o.y)!); s.activeHeroId = null; kael.activated = false; put(kael, o.x, o.y); expect(send({ type: 'interact', heroId: 'kael', objectId: o.id }).ok).toBe(true); };

  it('asks for both, in either order', () => {
    alone(foe('eliza')); key(); expect(doors()).toEqual(['closed', 'closed']); kill(); expect(doors()).toEqual(['open', 'open']);
    s = createGame({ seed: 9, owners, mapId: MAP }); rebind();
    alone(foe('eliza')); kill(); expect(doors()).toEqual(['closed', 'closed']); key(); expect(doors()).toEqual(['open', 'open']);
    expect(s.goals).toEqual({ key: 1, eliza: 1 });
  });

  it('the key is never lost with a room: whatever holds it gets to the bottom whole, and the rest goes', () => {
    const upstairs = Object.values(s.objects).find((o) => o.pool && !['profundidades', 'salida'].includes(ctx.map.roomAt(o.x, o.y)!))!, was = Object.values(s.objects).find((o) => o.holds === 'key')!;
    if (was !== upstairs) [was.holds, upstairs.holds] = [upstairs.holds!, 'key'];
    const room = ctx.map.roomAt(upstairs.x, upstairs.y)!, others = Object.values(s.objects).filter((o) => o !== upstairs && ctx.map.roomAt(o.x, o.y) === room).map((o) => o.id);
    const next = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy])), a = alric(upstairs.x, upstairs.y);
    let out: Cell | undefined;
    for (let y = 0; y < ctx.map.height && !out; y++) for (let x = 0; x < ctx.map.width && !out; x++) if (ctx.map.roomAt(x, y) === room) for (const [dx, dy] of next) { const r = ctx.map.inBounds(x + dx!, y + dy!) && ctx.map.roomAt(x + dx!, y + dy!); if (r && r !== room) out = { x: x + dx!, y: y + dy! }; }
    walkPath(ctx, a, [{ x: upstairs.x, y: upstairs.y }, out!], 'walk');
    const o = s.objects[upstairs.id]!;
    expect([ctx.map.roomAt(o.x, o.y), o.holds, o.state]).toEqual(['profundidades', 'key', 'closed']);
    expect(others.filter((id) => s.objects[id])).toEqual([]);
  });

  it('cannot be opened by hand, and says why', () => {
    alone(); s.revealedAreas.push('profundidades'); put(kael, 27, 20);
    const r = send({ type: 'interact', heroId: 'kael', objectId: 'gate_27_19' });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).toContain('puerta roja');
  });

  it('whoever goes through it with Tyrus wins; without him, nothing happens', () => {
    for (const o of Object.values(s.objects)) if (o.kind === 'gate') o.state = 'open';
    const out = (u: Unit) => { put(u, 27, 20); walkPath(ctx, u, [{ x: 27, y: 20 }, { x: 27, y: 19 }, { x: 27, y: 18 }] as Cell[], 'walk'); };
    hands({ kael: ['green', 'red'], sylra: ['white'] });
    out(kael); expect(s.phase).toBe('heroes');
    put(kael, 30, 25); out(sylra); expect(s.phase).toBe('victory');
    expect(s.outcomes).toEqual([`${MAP}:saved`]); // Helena and Tyrus still hooded
  });
});
