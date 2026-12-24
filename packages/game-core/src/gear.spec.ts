// What items, chests and relics do on the table (docs/OBJETOS.md): costs, limits, sight, chests without replacement, the Hollow's side.
import { afterAll, describe, expect, it } from 'vitest';
import {
  ITEMS, POOLS, abilityRange, applyCommand, attackDiceOf, countSymbols, createGame, drawPool, getMap, gearBonus, migrateState, movementOf, oddsOf, redactState, registerMap, staminaOf, unregisterMap, useBlock, useTargets,
  type EquipSlot, type GameCommand, type GameEvent, type GameState, type HeroId, type MapDef, type NewGameOptions, type Unit,
} from './index';
import { activateEnemy, dealDamage, resolveAttack, runHollowTurn, type Ctx } from './engine';
import { ability } from './content/abilities';
import { fieldMoment, moment } from './gear';
import { considerRelic, planArsenal } from './arsenal';

const MAP: MapDef = {
  id: 'gear_test', name: 'Gear test', intro: '',
  rows: ['##############', ...Array(8).fill('#............#'), '##############'],
  areas: [{ id: 'all', name: 'All', rect: { x0: 1, y0: 1, x1: 12, y1: 8 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 12, y: 8 }, { defId: 'hollow_guard', x: 11, y: 8 }],
  reinforcementSpawns: [{ x: 12, y: 1 }], loot: { '2,2': ['pool:chest_act1'] }, decor: [],
  objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }],
};
MAP.rows = MAP.rows.map((r, y) => (y === 2 ? `${r.slice(0, 2)}C${r.slice(3)}` : r));
registerMap(MAP);
afterAll(() => unregisterMap(MAP.id));

const P = 'p1';
const foes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy');
const put = (u: Unit, x: number, y: number) => Object.assign(u, { x, y });
/** `hero` with these things on, sturdy guards awake and far away, no omens. */
function game(hero: HeroId, gear: Partial<Record<EquipSlot, string>> = {}, seed = 3, more: Partial<NewGameOptions> = {}) {
  const s = createGame({ seed, owners: { [hero]: P, silvia: P }, heroes: [hero, 'silvia'], mapId: MAP.id, ...more });
  s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
  for (const e of foes(s)) { e.awake = true; e.hp = e.maxHp = 90; }
  const me = s.units[hero]!, mate = s.units['silvia']!, [foe, foe2] = foes(s) as [Unit, Unit];
  me.equipment = { ...gear };
  put(me, 5, 5); put(mate, 1, 8);
  return { s, me, mate, foe, foe2 };
}
const ctx = (s: GameState): Ctx => ({ s, map: getMap(s.mapId), events: [], debug: false });
function play(s: GameState, ...cmds: GameCommand[]) {
  const ev: GameEvent[] = [];
  for (const cmd of cmds) {
    const r = applyCommand(s, P, cmd);
    if (!r.ok) throw new Error(`${cmd.type}: ${r.errorMsg?.key} ${r.error}`);
    s = r.state; ev.push(...r.events);
  }
  return { s, ev };
}
const why = (s: GameState, cmd: GameCommand) => applyCommand(s, P, cmd).errorMsg?.key;
/** One blow with the hero's own weapon (or another card), with the dice of the first seed that satisfies `want`. */
function blow(set: () => ReturnType<typeof game>, id: string, want: (e: Extract<GameEvent, { type: 'attack' }>) => boolean, by: 'me' | 'foe' = 'me') {
  for (let seed = 1; seed < 600; seed++) {
    const g = set(); g.s.rngState = seed * 7919;
    const c = ctx(g.s), [a, t] = by === 'me' ? [g.me, g.foe] : [g.foe, g.me];
    const taken = resolveAttack(c, a, t, ability(id)), hit = c.events.find((e): e is Extract<GameEvent, { type: 'attack' }> => e.type === 'attack')!;
    if (want(hit)) return { ...g, hit, taken, ev: c.events, extra: hit.breakdown.attack - countSymbols(hit.breakdown.attackDice).damage, shields: hit.breakdown.defense - countSymbols(hit.breakdown.defenseDice).shield };
  }
  throw new Error('never happened in 600 seeds');
}
const ember = (e: Extract<GameEvent, { type: 'attack' }>) => countSymbols(e.breakdown.attackDice).ember;
const wounds = (e: Extract<GameEvent, { type: 'attack' }>) => !e.breakdown.miss && e.breakdown.damage > 0;
const near = (hero: HeroId, gear: Partial<Record<EquipSlot, string>>, more: Partial<NewGameOptions> = {}) => () => { const g = game(hero, gear, 3, more); put(g.foe, 6, 5); return g; };

describe('weapons', () => {
  it('put their own card in hand, with their dice and reach', () => {
    const { me } = game('silvia', { weapon: 'boar_spear' });
    const card = ability('w_boar_spear');
    expect(attackDiceOf(me, card)).toEqual(['ivory', 'crimson', 'crimson']);
    expect([card.range, abilityRange(me, card)]).toEqual([2, 2]);
  });
  it('never help the weapon in the other hand, nor a spell', () => {
    const { s, me, foe } = game('kael', { weapon: 'fishwife_knife', offhand: 'guard_shield' });
    put(foe, 6, 5); foe.statuses.push({ id: 'poisoned', rounds: 2 });
    const on = (id: string) => gearBonus(s, getMap(s.mapId), me, foe, ability(id)).damage;
    expect([on('w_fishwife_knife'), on(ITEMS['guard_shield']!.classSkill!)]).toEqual([2, 0]);
  });
  it('count a condition only when it holds', () => {
    const { s, me, foe, foe2 } = game('kael', { weapon: 'doorway_blade' }), n = () => gearBonus(s, getMap(s.mapId), me, foe, ability('w_doorway_blade')).damage;
    put(foe, 6, 5); put(foe2, 9, 5);
    expect(n()).toBe(0);
    put(foe2, 5, 4);
    expect(n()).toBe(1);
  });
});

describe('✦ options', () => {
  it('each one costs its own ✦: one ✦ does not pay for two', () => {
    // the wand's own card takes the first ✦ (it sets on fire); the orb asks for one more
    const gear = { weapon: 'cinder_wand', offhand: 'prism_heart' }, base = (e: Extract<GameEvent, { type: 'attack' }>) => !e.breakdown.miss;
    const with_ = (n: number) => blow(near('eldric', gear), 'w_cinder_wand', (e) => base(e) && ember(e) === n && wounds(e));
    const seen = [0, 1, 2].map((n) => { const r = with_(n); return [r.foe.statuses.some((x) => x.id === 'burning'), r.extra]; });
    expect(seen).toEqual([[false, 0], [true, 0], [true, 2]]);
  });
  it('are not paid by a missed attack', () => {
    const r = blow(near('eldric', { weapon: 'cinder_wand', offhand: 'prism_heart' }), 'w_cinder_wand', (e) => e.breakdown.miss);
    expect([r.extra <= 0, r.ev.some((e) => e.type === 'gear'), r.taken]).toEqual([true, false, 0]);
  });
});

describe('limits', () => {
  it('once a round means once, whatever is taken off and put on again', () => {
    const g = near('kael', { offhand: 'oak_kite' })(), c = ctx(g.s), map = getMap(g.s.mapId), n = () => gearBonus(g.s, map, g.foe, g.me, ability('rusty_blade')).armor;
    expect(n()).toBe(2);
    while (n()) resolveAttack(c, g.foe, g.me, ability('rusty_blade')), g.me.hp = g.me.maxHp;
    delete g.me.equipment.offhand;
    g.me.equipment.offhand = 'oak_kite';
    expect(n()).toBe(0);
    g.s.round++;
    expect(n()).toBe(2);
  });
  it('the reroll of a miss is spent only when it rolls', () => {
    const r = blow(near('kael', { weapon: 'long_vigil_sword', trinket: 'player_ring' }), 'w_long_vigil_sword', (e) => !e.breakdown.miss);
    const rolled = r.ev.some((e) => e.type === 'gear' && e.itemId === 'player_ring');
    expect(r.me.spent?.['player_ring#0']?.n ?? 0).toBe(rolled ? 1 : 0);
    // the table shows which die was thrown again
    expect(r.hit.breakdown.rerolls?.some((x) => x.by === 'gear') ?? false).toBe(rolled);
    expect(blow(near('kael', { weapon: 'long_vigil_sword', trinket: 'player_ring' }), 'w_long_vigil_sword', (e) => e.breakdown.miss && !!e.breakdown.rerolls?.some((x) => x.by === 'gear')).me.spent?.['player_ring#0']?.n).toBe(1);
  });
});

describe('answers', () => {
  it('what stands its bearer up does so once', () => {
    const { s, me, foe } = game('kael', { trinket: 'split_coin' });
    dealDamage(ctx(s), me, 99, foe.id, true);
    expect([me.downed, me.hp]).toEqual([false, 1]);
    dealDamage(ctx(s), me, 99, foe.id, true);
    expect(me.downed).toBe(true);
  });
  it('harm from an item sets off no other item', () => {
    const r = blow(() => { const g = near('kael', { offhand: 'spiked_targe' })(); g.me.hp = g.me.maxHp = 60; return g; }, 'rusty_blade', wounds, 'foe');
    expect(r.ev.filter((e) => e.type === 'gear').map((e) => e.type === 'gear' && e.itemId)).toEqual(['spiked_targe']);
    expect(r.foe.hp).toBe(88);
  });
  it('immunity keeps the state off', () => {
    const { s, me } = game('kael', { weapon: 'long_vigil_sword' }), id = Object.values(ITEMS).find((i) => i.resist?.includes('weakened'))!;
    me.equipment.trinket = id.id;
    const c = ctx(s); s.phase = 'enemies';
    moment(c, me, 'turnStart');
    expect(me.statuses).toEqual([]);
  });
  it('taking a thing off and on again does not heal', () => {
    let { s } = game('kael', { trinket: 'vital_band' });
    s.units['kael']!.hp = 3;
    for (let i = 0; i < 3; i++) s = play(s, { type: 'unequip', heroId: 'kael', slot: 'trinket' }, { type: 'equip', heroId: 'kael', itemId: 'vital_band' }).s;
    expect(s.units['kael']!.hp).toBe(3);
  });
  it('a slot that is not one is refused, not reached into', () => {
    const { s } = game('kael');
    expect(applyCommand(s, P, { type: 'unequip', heroId: 'kael', slot: 'constructor' as never })).toMatchObject({ ok: false, errorMsg: { key: 'slotEmpty' } });
  });
  it('gear weighs and breathes: speed and Breath follow what is worn', () => {
    const { me } = game('kael'), v = movementOf(me), b = staminaOf(me);
    me.equipment = { armor: 'black_iron_harness' };
    expect([movementOf(me), staminaOf(me)]).toEqual([v - 1, b - 1]);
  });
});

describe('using things by hand', () => {
  it('a flask reaches only what can be seen and within its throw', () => {
    const { s, me, foe } = game('kael');
    me.inventory = ['pitch_flask'];
    put(foe, 8, 5); s.activeHeroId = null;
    const at = (x: number, y: number): GameCommand => ({ type: 'useItem', heroId: 'kael', itemId: 'pitch_flask', cell: { x, y } });
    const on = play(s, { type: 'activate', heroId: 'kael' }).s;
    expect([why(on, at(9, 5)), why(on, at(5, 8)), why(on, at(8, 5))]).toEqual(['cellOutOfRange', 'itemNoUse', undefined]);
    const r = play(on, at(8, 5)).s;
    expect([r.units['kael']!.inventory, r.units[foe.id]!.hp, r.units['kael']!.ap]).toEqual([[], 89, on.units['kael']!.ap - 1]);
  });
  it('a cell that is not made of whole numbers is refused', () => {
    const { s, me } = game('kael');
    me.inventory = ['pitch_flask'];
    for (const cell of [{ x: 7, y: '5' }, { x: 7.5, y: 5 }, { x: 7, y: 5, z: 3 }]) expect(useBlock(s, getMap(s.mapId), me, 'pitch_flask', { cell: cell as never })).toBe('pickCell');
  });
  it('the interface, the bot and the engine agree on where it can go', () => {
    const { s, me, foe } = game('kael', { offhand: 'moth_lantern' }), map = getMap(s.mapId);
    put(foe, 8, 5);
    expect(useTargets(s, map, me, 'moth_lantern')).toEqual([{ unitId: foe.id }]);
    expect(useBlock(s, map, me, 'moth_lantern', { unitId: 'silvia' })).toBe('pickEnemy');
    me.fatigue = staminaOf(me);
    expect(useBlock(s, map, me, 'moth_lantern', { unitId: foe.id })).toBe('itemTooTired');
  });
  it('what the hero cannot lift stays in the pack, and says why', () => {
    const { s, me } = game('eldric'), heavy = Object.values(ITEMS).find((i) => (i.needs?.strength ?? 0) >= 3 && i.kind === 'equipment')!;
    me.inventory = [heavy.id];
    expect(why(s, { type: 'equip', heroId: 'eldric', itemId: heavy.id })).toBe('needsAttribute');
  });
  it('two trinkets fit, the same one twice does not', () => {
    const { s, me } = game('kael');
    me.inventory = ['copper_brooch', 'knotted_cord', 'copper_brooch'];
    const on = play(s, { type: 'equip', heroId: 'kael', itemId: 'copper_brooch' }, { type: 'equip', heroId: 'kael', itemId: 'knotted_cord' }).s;
    expect(on.units['kael']!.equipment).toEqual({ trinket: 'copper_brooch', trinket2: 'knotted_cord' });
    expect(why(on, { type: 'equip', heroId: 'kael', itemId: 'copper_brooch' })).toBe('wornTwice');
  });
});

describe('chests', () => {
  const chest = (s: GameState) => Object.values(s.objects).find((o) => o.kind === 'chest' || o.kind === 'trapped_chest')!;
  const open = (seed: number, bags?: GameState['bags']) => {
    const g = game('kael', {}, seed, { bags });
    const o = chest(g.s);
    put(g.me, o.x, o.y + 1);
    return { o, ...play(g.s, { type: 'activate', heroId: 'kael' }, { type: 'interact', heroId: 'kael', objectId: o.id }) };
  };
  it('a chest draws once from its bag, is saved with the game and cannot be opened again', () => {
    const { s, o } = open(5);
    expect(s.bags!['chest_act1']!.reduce((a, b) => a + b, 0)).toBe(12);
    expect(why(s, { type: 'interact', heroId: 'kael', objectId: o.id })).toBeTruthy();
    const back = migrateState(JSON.parse(JSON.stringify(s)) as GameState);
    expect([back.bags, back.rngState]).toEqual([s.bags, s.rngState]);
    expect(open(5).s.bags).toEqual(s.bags); // the same seed gives the same result
    expect(redactState(s).bags).toBeUndefined();
  });
  it('gives the thirteen copies once each before filling the bag again', () => {
    const { s } = game('kael'), pool = POOLS['chest_act1']!, seen = pool.entries.map(() => 0);
    for (let i = 0; i < 13; i++) seen[pool.entries.indexOf(drawPool(s, pool).entry)]!++;
    expect(seen).toEqual(pool.entries.map((e) => e.qty));
    drawPool(s, pool);
    expect(s.bags![pool.id]!.reduce((a, b) => a + b, 0)).toBe(12);
  });
  it('a sarcophagus or a sunken bundle draws from its bag too', () => {
    const { s, me } = game('kael'), c = ctx(s);
    s.objects['tomb'] = { id: 'tomb', kind: 'sarcophagus', x: me.x + 1, y: me.y, state: 'closed', loot: ['pool:chest_act1'] };
    s.phase = 'heroes';
    const r = applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'tomb' });
    expect([r.ok, r.state.bags?.['chest_act1']?.reduce((a, b) => a + b, 0), r.state.units['kael']!.inventory.every((i) => i in ITEMS)]).toEqual([true, 12, true]);
    expect(c.events).toEqual([]);
  });
  it('comes out as often as it says', () => {
    const { s } = game('kael'), N = 20000;
    for (const pool of Object.values(POOLS)) {
      const seen = new Map<unknown, number>();
      for (let i = 0; i < N; i++) { if (pool.mode === 'bag') delete s.bags; const { entry } = drawPool(s, pool); seen.set(entry, (seen.get(entry) ?? 0) + 1); }
      for (const { entry, chance } of oddsOf(pool)) expect(Math.abs((seen.get(entry) ?? 0) / N - chance), `${pool.id} ${entry.item ?? entry.kind}`).toBeLessThan(0.015);
    }
  });
});

describe("the Hollow's relics", () => {
  const captained = (g: ReturnType<typeof game>) => { g.foe.captain = true; return g; };
  it('answer to the same rules and share their uses across the group', () => {
    const g = game('kael', {}, 3, { relics: ['first_watch_brazier'] });
    expect([g.foe.relic, g.foe2.relic, g.s.arsenal!.why[0]]).toEqual(['first_watch_brazier', 'first_watch_brazier', expect.stringContaining('utilidad')]);
    const set = () => { const x = game('kael', {}, 3, { relics: ['first_watch_brazier'] }); put(x.foe, 6, 5); put(x.foe2, 4, 5); x.me.hp = x.me.maxHp = 60; return x; };
    const r = blow(set, 'rusty_blade', wounds, 'foe');
    expect(r.me.statuses.map((x) => x.id)).toContain('burning');
    r.me.statuses = [];
    for (let i = 0; i < 20; i++) resolveAttack(ctx(r.s), r.foe2, r.me, ability('rusty_blade')); // the use of this round is gone
    expect(r.me.statuses).toEqual([]);
  });
  it('raise fallen monsters, never what the mission asks to destroy', () => {
    const { s, foe, foe2 } = game('kael'), c = ctx(s), n = () => foes(s).filter((e) => !e.dead).length;
    s.arsenal = { why: [], field: 'company_roll' }; foe2.captain = true;
    foe.defId = 'palanquin'; foe.dead = true;
    fieldMoment(c, 'fell', { fallen: foe });
    expect(n()).toBe(1);
    foe.defId = 'hollow_guard';
    fieldMoment(c, 'fell', { fallen: foe });
    expect(n()).toBe(2);
  });
  it('fall silent with the last of the group', () => {
    const { s, foe, foe2 } = game('kael', {}, 3, { relics: ['first_watch_brazier'] }), c = ctx(s);
    dealDamage(c, foe, 999, 'kael', true);
    expect(s.arsenal!.lost).toBeUndefined();
    dealDamage(c, foe2, 999, 'kael', true);
    expect(s.arsenal!.lost).toEqual(['first_watch_brazier']);
    planArsenal(s);
    expect(s.arsenal!.why[0]).toContain('perdida');
  });
  it('are limited by act and by the mercy of a bad run', () => {
    const relics = ['first_watch_brazier', 'she_wolf_collar', 'company_roll', 'sergeant_whistle'];
    const mapId = 'drowned_forges', owners = { kael: P, sylra: P, eldric: P, maelis: P }, on = (more: Partial<NewGameOptions>) => { const s = createGame({ seed: 3, owners, mapId, relics, ...more }); return new Set([...foes(s).flatMap((u) => u.relic ?? []), ...(s.arsenal!.field ? [s.arsenal!.field] : [])]).size; };
    expect([on({}), on({ act: 2 }), on({ mercy: 2 })]).toEqual([2, 3, 1]);
  });
  it('one over the encounter works while somebody leads', () => {
    const g = captained(game('kael', {}, 3)), c = ctx(g.s);
    g.s.arsenal = { why: [], field: 'cradle_bell' };
    g.s.phase = 'enemies';
    fieldMoment(c, 'round');
    expect(Object.values(g.s.units).filter((u) => u.side === 'hero').reduce((n, u) => n + u.fatigue, 0)).toBe(1);
    g.foe.captain = g.foe2.captain = false;
    fieldMoment(c, 'round');
    expect(g.s.arsenal.spent!['cradle_bell#0']!.n).toBe(1);
  });
  it('are used when it pays and kept, with the reason written down, when it does not', () => {
    const g = game('kael'), c = ctx(g.s);
    g.s.phase = 'enemies'; g.foe.relic = 'black_snow_globe';
    put(g.foe, 12, 1); put(g.me, 1, 1);
    activateEnemy(c, g.foe);
    expect(g.s.aiTrace.some((t) => t.includes('guarda'))).toBe(true);
    put(g.me, g.foe.x - 1, g.foe.y); put(g.mate, g.foe.x - 1, g.foe.y + 1);
    activateEnemy(c, g.foe);
    expect(g.s.aiTrace.some((t) => /usa .* utilidad/.test(t))).toBe(true);
    expect([g.me.statuses[0]?.id, g.s.arsenal!.spent!['black_snow_globe#0']!.n]).toEqual(['immobilized', 1]);
  });
  it('wait for a better chance early on, and are not taken to the grave', () => {
    const pull = (round: number) => {
      const g = game('kael'), c = ctx(g.s);
      g.s.phase = 'enemies'; g.s.round = round; g.foe.relic = 'surveyor_chain'; g.foe.hp = g.foe.maxHp;
      put(g.foe, 12, 1); put(g.me, 8, 1); put(g.mate, 8, 2);
      considerRelic(c, g.foe);
      return !!g.s.arsenal?.spent?.['surveyor_chain#0'];
    };
    expect([pull(1), pull(9)]).toEqual([false, true]);
  });
  it('a whole turn of the Hollow with every relic in play never breaks the board', () => {
    const relics = ['last_flame_hammer', 'company_roll', 'sergeant_whistle', 'drummer_sticks', 'souls_box'];
    let s = createGame({ seed: 9, owners: { kael: P, silvia: P }, heroes: ['kael', 'silvia'], mapId: MAP.id, relics, act: 2 });
    for (const e of foes(s)) e.awake = true;
    for (let i = 0; i < 6 && s.phase !== 'defeat'; i++) { s.phase = 'enemies'; const c = ctx(s); runHollowTurn(c); s = c.s; }
    for (const u of Object.values(s.units)) expect([u.hp >= 0, u.hp <= u.maxHp], u.id).toEqual([true, true]);
  });
});
