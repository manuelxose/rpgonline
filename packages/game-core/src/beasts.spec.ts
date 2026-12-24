// Rules of the expansion bestiary: marks, notes, traits, boss halves, mustered fights.
import { describe, expect, it } from 'vitest';
import {
  ABILITIES, BEASTS, BUDGET, CONTENT_EN, ENEMIES, HEROES, HERO_IDS, applyCommand, cellsOf, computeReach, costOf, createGame, getMap, isWalkable, maxHpOf, movementOf, muster, reachKey, registerMap,
  type Biome, type GameState, type MapDef, type Unit,
} from './index';
import { beastAct, beastEnd, beastOptions, beastStart, edgeOf, note, startingMove } from './beasts';
import { type Ctx, dealDamage, resolveAttack } from './engine';
import { arena, bout } from './tools/arena';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
let count = 0;
/** An arena with these creatures in place and the heroes parked in a corner. */
function set(...ids: string[]): { s: GameState; ctx: Ctx; foe: Unit[]; hero: Unit } {
  const def = arena(`t_${count++}`, { enemies: ids.map((defId, i) => ({ defId, x: 11, y: 9 - i * 3 })) });
  registerMap(def);
  const s = createGame({ seed: 5, owners, mapId: def.id });
  s.phase = 'enemies';
  const foe = Object.values(s.units).filter((u) => u.side === 'enemy');
  for (const u of foe) { u.awake = true; delete u.captain; u.maxHp = u.hp = maxHpOf(u); }
  return { s, ctx: { s, map: getMap(def.id), events: [], debug: false }, foe, hero: s.units['kael']! };
}
const put = (u: Unit, x: number, y: number) => Object.assign(u, { x, y });
const use = (ctx: Ctx, e: Unit) => {
  const a = ABILITIES[BEASTS[e.defId]!.act.id]!;
  const o = beastOptions(ctx, e, a, [{ x: e.x, y: e.y, cost: 0 }], Object.values(ctx.s.units).filter((u) => u.side === 'hero')).sort((p, q) => q.score - p.score)[0];
  if (o) beastAct(ctx, e, o);
  return o;
};
/** The round turns: what was announced comes due. */
const next = (ctx: Ctx, e: Unit) => { ctx.s.round++; return beastStart(ctx, e); };

it('no creature of the expansion takes the id of a card that heroes or older monsters play', () => {
  const others = Object.values({ ...HEROES, ...ENEMIES }).filter((u) => !BEASTS[u.id]).flatMap((u) => u.abilities);
  const own = Object.values(BEASTS).flatMap((b) => [b.hit.id, b.act.id, b.trait.id]);
  expect(own.filter((id) => others.includes(id))).toEqual([]);
  expect(ABILITIES.tide_lash!.dice).toEqual(['crimson', 'amber']); // Silvia's
});

describe('marks', () => {
  it('a brazier burns whoever is still on it, once, and goes out', () => {
    const { s, ctx, foe: [e], hero } = set('forge_cinder');
    put(hero, 9, 9);
    expect(use(ctx, e!)!.marks).toEqual([{ x: 9, y: 9 }]);
    const hp = hero.hp;
    next(ctx, e!);
    expect(hero.hp).toBe(hp - 1);
    expect(s.marks).toBeUndefined();
  });
  it('leaves alone who stepped off, and two marks on one hero still harm once', () => {
    const { s, ctx, foe: [e], hero } = set('black_salt_alchemist');
    put(hero, 9, 9);
    put(s.units['maelis']!, 9, 8);
    expect(use(ctx, e!)!.marks).toHaveLength(2);
    put(s.units['maelis']!, 2, 2);
    s.marks!.push({ ...s.marks![0]!, id: 'twin' });
    const [a, b] = [hero.hp, s.units['maelis']!.hp];
    next(ctx, e!);
    expect([hero.hp, s.units['maelis']!.hp]).toEqual([a - 1, b]);
  });
  it('mud costs one more to enter and wears out where a figure steps, if it says so', () => {
    const { s, ctx, hero } = set('sump_larva');
    put(hero, 3, 9);
    const cost = () => computeReach(s, ctx.map, hero, 9).get(reachKey(ctx.map, { x: 5, y: 9 }))!.cost;
    const row = (y: number) => [4, 5].map((x) => ({ x, y }));
    s.marks = [{ id: 'm', by: 'x', kind: 'mud', cells: [8, 9, 10].flatMap(row), until: 9, once: true }];
    expect(cost()).toBe(4);
    s.phase = 'heroes'; s.activeHeroId = 'kael'; hero.ap = 2;
    const r = applyCommand(s, 'p', { type: 'move', heroId: 'kael', to: { x: 4, y: 9 } });
    expect(r.ok && r.state.marks![0]!.cells).toHaveLength(5);
  });
  it('a toll takes one point of movement from the next turn only', () => {
    const { s, ctx, foe: [e], hero } = set('vault_echo');
    put(hero, 9, 9);
    use(ctx, e!);
    next(ctx, e!);
    expect(startingMove(s, hero)).toBe(-1);
    expect(startingMove(s, hero)).toBe(0);
  });
  it('a trident stops a hero where they step in; a thorn pricks whoever ends there', () => {
    const { s, hero } = set('sluice_newt');
    put(hero, 3, 9);
    s.phase = 'heroes'; s.activeHeroId = 'kael'; hero.ap = 2;
    s.marks = [{ id: 'a', by: 'x', kind: 'snare', cells: [8, 9, 10].map((y) => ({ x: 4, y })), until: 9 }];
    let r = applyCommand(s, 'p', { type: 'move', heroId: 'kael', to: { x: 6, y: 9 } });
    expect(r.ok && r.state.units['kael']!.x).toBe(4);
    s.marks = [{ id: 'b', by: 'x', kind: 'spike', cells: [{ x: 5, y: 9 }], until: 9 }];
    r = applyCommand(s, 'p', { type: 'move', heroId: 'kael', to: { x: 5, y: 9 } });
    expect(r.ok && r.state.units['kael']!.hp).toBe(hero.hp - 1);
    expect(r.ok && r.state.marks).toBeUndefined();
  });
  it('an announced line strikes everyone on it with one roll, and takes the whole turn', () => {
    const { ctx, s, foe: [e], hero } = set('counterweight_warden');
    put(hero, 10, 9); put(s.units['sylra']!, 9, 9);
    expect(use(ctx, e!)!.marks!.length).toBeGreaterThanOrEqual(2);
    ctx.events.length = 0;
    expect(next(ctx, e!)).toBe(true);
    const hits = ctx.events.flatMap((x) => (x.type === 'attack' ? [x.breakdown.attackDice] : []));
    expect(hits).toHaveLength(2);
    expect(hits[0]).toEqual(hits[1]);
  });
  it('fall with whoever left them', () => {
    const { s, ctx, foe: [e], hero } = set('forge_cinder');
    put(hero, 9, 9);
    use(ctx, e!);
    dealDamage(ctx, e!, 99, 'kael', false);
    expect(s.marks).toBeUndefined();
  });
});

describe('notes and traits', () => {
  it('shields lent absorb one harm; the vault takes one for a neighbour', () => {
    const { ctx, foe: [taper, vault], hero } = set('last_taper', 'walking_vault');
    Object.assign(vault!, { x: 12, y: 8, tail: { x: 1, y: -1 } });
    put(hero, 10, 9);
    use(ctx, taper!);
    expect(vault!.statuses.map((x) => [x.id, x.value])).toEqual([['shielded', 1]]);
    const before = vault!.hp;
    let struck = 0;
    for (let i = 0; i < 12 && !struck; i++) { const hp = taper!.hp; resolveAttack(ctx, hero, taper!, ABILITIES['sword_strike'] ?? ABILITIES[ENEMIES['crypt_brute']!.basic]!); struck = hp - taper!.hp; taper!.hp = 50; }
    expect(struck).toBeGreaterThan(0);
    // its own shield soaked the first, or it paid with health
    expect(vault!.hp < before || !vault!.statuses.length).toBe(true);
  });
  it('augury, aim and marks are spent by the blow that uses them', () => {
    const { s, ctx, foe: [e], hero } = set('ossuary_archer');
    note(s, e!, 'aim', 1); note(s, e!, 'reread', 1); note(s, hero, 'marked', 1); note(s, hero, 'cracked');
    const a = ABILITIES['collarbone_bow']!;
    expect(edgeOf(ctx, e!, hero, a)).toEqual({ damage: 1, pierce: 1, range: 1, reread: true });
    expect(edgeOf(ctx, e!, hero, a)).toEqual({ damage: 0, pierce: 0, range: 0, reread: false });
  });
  it('a pegged warden and a ram on its hooves do not slide; the ram only once a round', () => {
    const { s, ctx, foe: [e], hero } = set('cliff_ram');
    put(hero, 10, 9);
    const shove = { ...ABILITIES[ENEMIES['bell_golem']!.basic]!, dice: ['crimson', 'crimson', 'crimson'] as const } as never;
    e!.hp = e!.maxHp = 500; delete e!.tail;
    const slides = () => ctx.events.filter((x) => x.type === 'moved' && x.unitId === e!.id).length;
    for (let i = 0; i < 20 && !e!.notes?.['hooves']; i++) resolveAttack(ctx, hero, e!, shove);
    expect(e!.notes!['hooves']).toBe(s.round);
    expect(slides()).toBe(0);
    for (let i = 0; i < 20 && !slides(); i++) resolveAttack(ctx, hero, e!, shove);
    expect(slides()).toBe(1);
  });
  it('cards that need their own ground do their work there and are left alone elsewhere', () => {
    const lone = (id: string) => { const f = set(id), e = f.foe[0]!; for (const h of Object.values(f.s.units)) if (h.side === 'hero') h.awake = true; return { ...f, e }; };
    const leave = (f: ReturnType<typeof lone>, kind: 'harm' | 'echo', x: number, y: number) => { f.s.marks = [{ id: 'm', by: f.e.id, kind, cells: [{ x, y }], until: f.s.round + 2 }]; };
    { // the wader swims towards its prey, under water only
      const f = lone('carrion_wader');
      expect(use(f.ctx, f.e)).toBeUndefined();
      Object.assign(f.e, { x: 13, y: 6, tail: { x: 0, y: 1 } });
      expect(use(f.ctx, f.e)?.why).toBe('se zambulle');
      expect(f.e.x).toBeLessThan(13);
    }
    { // the mastiff puts out its own fire and backs off
      const f = lone('cauldron_mastiff');
      expect(use(f.ctx, f.e)).toBeUndefined();
      Object.assign(f.e, { x: 11, y: 9, tail: { x: 1, y: 0 } }); leave(f, 'harm', 10, 9);
      expect(use(f.ctx, f.e)).toBeDefined();
      expect(f.s.marks ?? []).toEqual([]);
    }
    for (const id of ['slab_borer', 'charcoal_bear']) { // a barrel in the way
      const f = lone(id), barrel = Object.values(f.s.objects).find((o) => o.kind === 'barrel' && o.x === 13)!;
      Object.assign(f.e, { x: 14, y: 3, tail: id === 'slab_borer' ? { x: 1, y: 0 } : { x: 1, y: 1 } });
      expect(use(f.ctx, f.e)?.why).toBe('abre paso');
      expect(f.s.objects[barrel.id]?.state).not.toBe('intact');
    }
    { // the mirror goes back to where it left its reflection when it is surrounded
      const f = lone('mirror_wanderer');
      put(f.e, 5, 5); put(f.hero, 4, 5); leave(f, 'echo', 5, 8);
      expect(use(f.ctx, f.e)?.why).toMatch(/^vuelve/);
      expect([f.e.x, f.e.y]).toEqual([5, 8]);
    }
    { // the Mouth of the Sluice floods the water it shares with a hero
      const f = lone('sluice_mouth');
      Object.assign(f.e, { x: 9, y: 1, tail: { x: 1, y: 2 } }); put(f.hero, 8, 3); // both in the same water
      expect(use(f.ctx, f.e)).toBeDefined();
      expect(f.s.marks!.some((m) => m.kind === 'surge')).toBe(true);
    }
  });
  it('standing still raises the crab’s shell; the flayer’s next blow reaches two squares', () => {
    const { s, ctx, foe: [crab, flayer] } = set('brine_crab', 'root_flayer');
    beastEnd(ctx, crab!); beastEnd(ctx, flayer!);
    expect(crab!.statuses[0]!.id).toBe('shielded');
    expect(flayer!.notes!['taut']).toBe(s.round + 1);
    note(s, crab!, 'moved'); crab!.statuses = [];
    beastEnd(ctx, crab!);
    expect(crab!.statuses).toEqual([]);
  });
  it('the urn heals two, once', () => {
    const { ctx, foe: [urn, ox] } = set('urn_bearer', 'lead_ox');
    Object.assign(ox!, { x: 12, y: 9, tail: { x: 1, y: 1 }, hp: 5 });
    expect(use(ctx, urn!)).toBeTruthy();
    expect(ox!.hp).toBe(7);
    expect(use(ctx, urn!)).toBeUndefined();
  });
});

describe('bosses', () => {
  const half = (id: string) => { const g = set(id), [e] = g.foe; put(g.hero, 9, 9); e!.hp = Math.floor(e!.maxHp / 2) + 1; dealDamage(g.ctx, e!, 1, 'kael', true); return { ...g, e: e! }; };
  it('have a quarter more health for the third hero and another for the fourth', () => {
    const hp = [2, 3, 4].map((n) => {
      const def = arena(`t_${count++}`, { enemies: [{ defId: 'blind_cartographer', x: 11, y: 9 }] });
      registerMap(def);
      return Object.values(createGame({ seed: 1, owners, mapId: def.id, heroes: HERO_IDS.slice(0, n) }).units).find((u) => u.side === 'enemy')!.hp;
    });
    expect(hp).toEqual([20, 25, 30]);
  });
  it('change once at half health, without healing or calling anyone', () => {
    for (const id of Object.keys(BEASTS).filter((k) => BEASTS[k]!.hall)) {
      const { ctx, s, e } = half(id), phases = () => ctx.events.filter((x) => x.type === 'bossPhase').length;
      expect([id, phases(), e.hp]).toEqual([id, 1, Math.floor(e.maxHp / 2)]);
      dealDamage(ctx, e, 1, 'kael', true);
      expect(phases()).toBe(1);
      expect(Object.values(s.units).filter((u) => u.side === 'enemy' && u !== e).map((u) => u.defId)).toEqual(id === 'quarry_widow' ? ['mourning_root'] : []);
    }
  });
  it('the counterweight lever cancels the line that is on the floor', () => {
    const { ctx, s, e, hero } = half('counterweight_warden');
    const lever = Object.values(s.objects).find((o) => o.kind === 'lever')!;
    use(ctx, e);
    expect(s.marks!.some((m) => m.kind === 'blow')).toBe(true);
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: lever.x + x!, y: lever.y + y! })).find((c) => isWalkable(s, ctx.map, c.x, c.y) && !Object.values(s.units).some((u) => cellsOf(u).some((b) => b.x === c.x && b.y === c.y)))!;
    put(hero, spot.x, spot.y);
    s.phase = 'heroes'; s.activeHeroId = 'kael'; hero.ap = 2;
    const r = applyCommand(s, 'p', { type: 'interact', heroId: 'kael', objectId: lever.id });
    expect(r.ok && r.state.marks).toBeUndefined();
    expect(r.ok && r.state.units['kael']!.ap).toBe(1);
  });
  it('cutting the mourning root clears the Widow’s ground and bars her roots for a round', () => {
    const { ctx, s, e } = half('quarry_widow');
    use(ctx, e);
    expect(s.marks!.length).toBe(1);
    const root = Object.values(s.units).find((u) => u.defId === 'mourning_root')!;
    dealDamage(ctx, root, 9, 'kael', true);
    expect(s.marks).toBeUndefined();
    s.round++;
    expect(use(ctx, e)).toBeUndefined();
    s.round++;
    expect(use(ctx, e)).toBeTruthy();
  });
  it('the oath runs faster and guards worse; the retort drops one mark instead of two', () => {
    const oath = half('copper_oath');
    expect(movementOf(oath.e, oath.s)).toBe(BEASTS['copper_oath']!.move + 1);
    expect(edgeOf(oath.ctx, oath.hero, oath.e, ABILITIES['charnel_fist']!).pierce).toBe(1);
    expect(edgeOf(oath.ctx, oath.hero, oath.e, ABILITIES['charnel_fist']!).pierce).toBe(0);
    const salt = half('black_salt_alchemist');
    put(salt.s.units['maelis']!, 9, 8);
    expect(use(salt.ctx, salt.e)!.marks).toHaveLength(1);
  });
});

describe('mustered fights', () => {
  const biomes = [...new Set(Object.values(BEASTS).flatMap((b) => b.biomes))] as Biome[];
  it('never cost more than the budget, belong to the place and repeat with the seed', () => {
    for (const biome of biomes) for (const heroes of [2, 3, 4] as const) for (const act of [1, 2] as const) for (let seed = 1; seed <= 12; seed++) {
      const group = muster({ rngState: seed }, { heroes, act, biome });
      expect(group.length).toBeGreaterThan(0);
      expect(group.reduce((n, r) => n + costOf(r, act), 0)).toBeLessThanOrEqual(BUDGET[heroes]);
      expect(group.every((r) => BEASTS[r.defId]!.biomes.includes(biome))).toBe(true);
      expect(group.filter((r) => r.captain).length).toBeLessThanOrEqual(1);
      expect(muster({ rngState: seed }, { heroes, act, biome })).toEqual(group);
    }
  });
  it('stand on legal ground with their whole body', () => {
    for (const biome of biomes) {
      const def = arena(`t_${count++}`, { muster: { biome, at: { x: 11, y: 6 } } });
      registerMap(def);
      const s = createGame({ seed: 7, owners, mapId: def.id }), taken = new Set<string>();
      const group = Object.values(s.units).filter((u) => u.side === 'enemy');
      expect(group.length).toBeGreaterThan(0);
      for (const u of group) {
        const [w, l] = BEASTS[u.defId]!.size ?? [1, 1];
        expect(cellsOf(u)).toHaveLength(w * l);
        for (const c of cellsOf(u)) { expect(isWalkable(s, getMap(def.id), c.x, c.y)).toBe(true); expect(taken.has(`${c.x},${c.y}`)).toBe(false); taken.add(`${c.x},${c.y}`); }
      }
    }
  });
});

describe('whole fights', () => {
  const def = (biome: Biome): Partial<MapDef> => ({ muster: { biome, at: { x: 11, y: 6 }, radius: 4 } });
  it('end by the rules, with no two bodies on a square (checked after every command)', () => {
    for (const [i, biome] of (['canal', 'forest', 'mine', 'crypt', 'city', 'snow'] as const).entries()) {
      const r = bout(arena(`t_${count++}`, def(biome)), i + 1, 4, i % 2 ? 2 : 1);
      expect(['victory', 'defeat']).toContain(r.state.phase);
    }
  }, 60_000);
  it('play out the same from a saved game', () => {
    const start = (save: boolean) => {
      const d = arena('t_save', def('marsh'));
      return bout(d, 9, 4, 1, save).state;
    };
    expect(start(true)).toEqual(start(false));
  }, 60_000);
  it('leave no trace in a game without these creatures', () => {
    const s = createGame({ seed: 1, owners });
    expect([s.marks, Object.values(s.units).some((u) => u.notes)]).toEqual([undefined, false]);
  });
});

it('every creature has its cards, in both languages', () => {
  expect(Object.keys(BEASTS)).toHaveLength(47);
  for (const [id, b] of Object.entries(BEASTS)) {
    expect(ENEMIES[id]!.abilities).toEqual([b.hit.id, b.act.id, b.trait.id]);
    for (const a of ENEMIES[id]!.abilities) expect(CONTENT_EN.abilities[a]!.description, a).toBeTruthy();
    expect(CONTENT_EN.units[id]!.lore).toBeTruthy();
  }
});
