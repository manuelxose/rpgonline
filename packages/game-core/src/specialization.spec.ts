// Specializations (REGLAMENTO §19): data, every card's effect and limits, reactions, saves from before them.
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import {
  ABILITIES, ASHES_BOOK, CLASSES, ENEMIES, HEROES, ITEMS, LEGACY_CLASSES, ROSTER, SPEC_OF, ZONES, abilitiesOf, applyCommand, attackDiceOf, bonusOf, bookStep, botCommand, classesOf, computeReach,
  countSymbols, createGame, gearOf, getMap, inZone, migrateState, redactState, registerMap, restoreBook, startBook, startingLoadout, staminaOf, undoRespecialize, unregisterMap, veiled,
  type BookProgress, type Cell, type GameCommand, type GameEvent, type GameState, type HeroId, type MapDef, type Unit,
} from './index';
import { activateEnemy, knockback, resolveAttack, runHollowTurn, walkPath, type Ctx } from './engine';
import { ability } from './content/abilities';
import { SPEC_CARDS } from './content/spec-cards';
import { PLAYS } from './bot-spec';
import { attackOdds } from './dice';
import { beastOptions } from './beasts';
import { spendBonus } from './specialization';
import { isAttack } from './stats';
import { handsClash } from './content/items';

const MAP: MapDef = {
  id: 'spec_test', name: 'Spec test', intro: '',
  rows: ['##############', ...Array(8).fill('#............#'), '##############'],
  areas: [{ id: 'all', name: 'All', rect: { x0: 1, y0: 1, x1: 12, y1: 8 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 12, y: 8 }, { defId: 'hollow_guard', x: 11, y: 8 }],
  reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }],
};
/** The same room with a cliff two levels high from column 7 on. */
const WALLED: MapDef = { ...MAP, id: 'spec_walled', rows: MAP.rows.map((r) => r.slice(0, 5) + '#' + r.slice(6)) };
const CLIFF: MapDef = { ...MAP, id: 'spec_cliff', elevation: ['00000000000000', ...Array(8).fill('00000003333333'), '00000000000000'] };
registerMap(MAP); registerMap(CLIFF); registerMap(WALLED);
afterAll(() => { unregisterMap(MAP.id); unregisterMap(CLIFF.id); unregisterMap(WALLED.id); });

const P = 'p1';
const foes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy');
const at = (s: GameState, id: string, x: number, y: number) => { Object.assign(s.units[id]!, { x, y }); };
/** `hero` and `mate` with both guards awake, sturdy and far away, no omens. */
function game(hero: HeroId, mate: HeroId = 'silvia', seed = 3, mapId = MAP.id) {
  const s = createGame({ seed, owners: { [hero]: P, [mate]: P }, heroes: [hero, mate], mapId });
  s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
  for (const e of foes(s)) { e.awake = true; e.hp = e.maxHp = 90; }
  at(s, mate, 1, 8);
  return { s, me: s.units[hero]!, mate: s.units[mate]!, foe: foes(s)[0]!, foe2: foes(s)[1]! };
}
function play(s: GameState, ...cmds: GameCommand[]): { s: GameState; ev: GameEvent[] } {
  const ev: GameEvent[] = [];
  for (const cmd of cmds) {
    const r = applyCommand(s, P, cmd);
    if (!r.ok) throw new Error(`${cmd.type}: ${r.errorMsg?.key} ${r.error}`);
    s = r.state; ev.push(...r.events);
  }
  return { s, ev };
}
const card = (heroId: string, abilityId: string, target: { unitId?: string; cell?: Cell } = {}): GameCommand => ({ type: 'ability', heroId, abilityId, target });
const move = (heroId: string, x: number, y: number): GameCommand => ({ type: 'move', heroId, to: { x, y } });
const end = (heroId: string): GameCommand => ({ type: 'endActivation', heroId });
const why = (s: GameState, cmd: GameCommand) => applyCommand(s, P, cmd).errorMsg?.key;
const said = (ev: GameEvent[], id: string) => ev.some((e) => e.type === 'answer' && e.abilityId === id);
type Hit = Extract<GameEvent, { type: 'attack' }>;
const hits = (ev: GameEvent[]) => ev.filter((e): e is Hit => e.type === 'attack');
/** ♥ and ▲ over what the dice show (cards whose ✦ gives no ♥). */
const extra = (h: Hit) => h.breakdown.attack - countSymbols(h.breakdown.attackDice).damage;
const shields = (h: Hit) => h.breakdown.defense - countSymbols(h.breakdown.defenseDice).shield;
/** First seed where the dice give what the rule needs to show. */
function some<T>(run: (seed: number) => T, want: (t: T) => boolean): T {
  for (let seed = 1; seed < 400; seed++) { const t = run(seed); if (want(t)) return t; }
  throw new Error('never happened in 400 seeds');
}
const landed = (r: { ev: GameEvent[] }) => hits(r.ev).length > 0 && !hits(r.ev).at(-1)!.breakdown.miss;
const hollow = (s: GameState): Ctx => { s.phase = 'enemies'; return { s, map: getMap(s.mapId), events: [], debug: false }; };
/** A guard strikes `target` once, in the Hollow's phase. */
function strike(s: GameState, foe: Unit, target: Unit, id = 'rusty_blade') {
  const c = hollow(s);
  const taken = resolveAttack(c, foe, target, ability(id));
  return { s, ev: c.events, taken, hit: hits(c.events)[0]! };
}

describe('data', () => {
  it('every deck: a free card and five worth 9 XP, all real, none twice', () => {
    for (const k of Object.values(CLASSES)) {
      expect(k.deck.map((d) => d.xp), k.id).toEqual([1, 1, 2, 2, 3]);
      const ids = [k.basic, ...k.deck.map((d) => d.ability)];
      expect(new Set(ids).size, k.id).toBe(6);
      for (const id of ids) expect(ABILITIES[id], id).toBeTruthy();
      for (const id of k.gear) expect([ITEMS[id]?.kind, !!ITEMS[id]?.classSkill], id).toEqual(['equipment', true]);
    }
  });
  it('every hero has its specialization first, a playable kit and two hands', () => {
    for (const h of ROSTER) for (const k of classesOf(h)) {
      const kit = startingLoadout(h, k.id);
      expect(Object.values(kit.equipment).sort(), `${h}/${k.id}`).toEqual([...gearOf(h, k.id)].sort());
      expect(handsClash(kit.equipment), `${h}/${k.id}`).toBe(false);
      const u = { ...createGame({ seed: 1, owners: {}, heroes: [h] }).units[h]!, ...kit, cls: k.id };
      const now = abilitiesOf(u as Unit);
      expect(now, `${h}/${k.id}`).toContain(k.basic);
      expect(now.some((id) => ABILITIES[id]!.dice && ABILITIES[id]!.style !== 'support'), `${h}/${k.id} attacks`).toBe(true);
    }
    for (const h of ROSTER) expect(classesOf(h)[0]!.id).toBe(SPEC_OF[h]);
  });
  it('every new card belongs to one specialization and says what it costs', () => {
    for (const a of Object.values(SPEC_CARDS)) {
      const owners = Object.values(CLASSES).filter((k) => [k.basic, ...k.deck.map((d) => d.ability), ...k.gear.map((i) => ITEMS[i]!.classSkill)].includes(a.id));
      expect(owners.length, a.id).toBe(1);
      const told = /Cuesta (\d) de fatiga/.exec(a.description);
      expect(Number(told?.[1] ?? 0), a.id).toBe(a.fatigue ?? 0);
      if (a.kind === 'reaction') expect(a.window, a.id).toBeTruthy();
      if (a.zone) expect(ZONES[a.zone.kind], a.id).toBeTruthy();
    }
  });
  it('the old kits are gone from everyone but the five protected heroes', () => {
    const old: Partial<Record<HeroId, string[]>> = {
      kael: ['protective_stance', 'interception'], ingrith: ['protective_stance', 'challenge'], jarek: ['brutal_cleave', 'whirling_axe', 'ram', 'rending_blow'], torvald: ['whirling_axe', 'rending_blow', 'challenge'],
      eldric: ['fireball', 'frost_nova', 'teleport'], sabeth: ['ice_shard', 'frost_nova', 'glacial_prison'], vesna: ['kindle', 'frost_nova', 'teleport'], ismere: ['fireball', 'ice_shard', 'teleport'],
      sylra: ['double_shot', 'disengage', 'detect_trap'], liss: ['double_shot', 'pinning_arrow', 'disengage'], kerra: ['throwing_knives', 'venom_blade', 'disengage'], nilo: ['throwing_knives', 'disengage', 'detect_trap'],
      runa: ['mending_prayer', 'purification', 'blessing'], maelis: ['divine_shield', 'purification'], aldous: ['healing_light', 'purification', 'divine_shield'], orsen: ['healing_light', 'divine_shield', 'blessing'],
    };
    for (const [h, ids] of Object.entries(old) as [HeroId, string[]][]) for (const id of ids) {
      expect(HEROES[h]!.abilities, h).not.toContain(id);
      expect(why(createGame({ seed: 1, owners: { [h]: P }, heroes: [h], mapId: MAP.id }), card(h, id, { unitId: h })), `${h}/${id}`).toBe('unknownToHero');
    }
    expect(Object.keys(LEGACY_CLASSES).some((id) => id in CLASSES)).toBe(false);
  });
});

describe('the party bot', () => {
  it('has a rule for every card of a deck that is played and is not a plain attack', () => {
    const elsewhere = ['healing_light']; // bot.ts
    const skipped = ['teleport', 'disengage', 'detect_trap']; // the bot walks instead, and does not look for traps
    const active = Object.values(CLASSES).flatMap((k) => [k.basic, ...k.deck.map((d) => d.ability)]).map((id) => ABILITIES[id]!).filter((a) => a.kind !== 'passive' && a.kind !== 'reaction' && !isAttack(a));
    expect([...new Set(active.map((a) => a.id))].filter((id) => !PLAYS[id] && ![...elsewhere, ...skipped].includes(id))).toEqual([]);
  });
  it('spends its bought cards: a prayer for a badly hurt companion', () => {
    const g = game('orsen', 'kael'); Object.assign(g.me, { cls: 'echochronicler', skills: ['mending_prayer'] });
    at(g.s, 'orsen', 3, 4); at(g.s, 'kael', 5, 4); g.s.units.kael!.hp = 4;
    const played: string[] = [];
    let s = play(g.s, { type: 'activate', heroId: 'orsen' }).s;
    for (let i = 0; i < 3; i++) { const cmd = botCommand(s); if (!cmd || cmd.type !== 'ability') break; played.push(cmd.abilityId); s = play(s, cmd).s; }
    expect(played).toContain('mending_prayer');
    expect(s.units.kael!.hp).toBeGreaterThan(4);
  });
});

describe('costs and requirements', () => {
  it('passives and reactions are never played by hand', () => {
    const { s } = game('jarek');
    expect(why(s, card('jarek', 'iron_rhythm'))).toBe('cardPassive');
    expect(why(s, card('jarek', 'ashen_feint'))).toBe('cardReaction');
  });
  it('a refused card spends nothing', () => {
    const { s, me } = game('vesna');
    me.fatigue = staminaOf(me);
    const r = applyCommand(s, P, card('vesna', 'anchor_point', { cell: { x: 2, y: 2 } }));
    expect([r.ok, r.errorMsg?.key, r.state]).toEqual([false, 'tooTired', s]);
    for (const [id, key] of [['space_fold', 'needAnchor'], ['impossible_chamber', 'needAnchor']] as const) expect(why(s, card('vesna', id)), id).toBe(key);
  });
  it('each requirement names what is missing', () => {
    const cases: [HeroId, string, string][] = [['jarek', 'steel_step', 'needMoved'], ['torvald', 'last_gasp_flash', 'needFury'], ['eldric', 'convergence', 'needSeals'], ['sabeth', 'ember_pact', 'needServant'],
      ['kerra', 'veil_slip', 'needGloom'], ['runa', 'memory_circle', 'needBond'], ['orsen', 'ember_chorus', 'needMotif']];
    for (const [h, id, key] of cases) expect(why(game(h).s, card(h, id, { cell: { x: 2, y: 2 }, unitId: h })), id).toBe(key);
  });
});

describe('Segador', () => {
  it('steel step: after moving and before attacking, one cell and +1', () => {
    const r = some((seed) => { const g = game('jarek', 'silvia', seed); at(g.s, 'jarek', 3, 4); at(g.s, g.foe.id, 6, 4); return play(g.s, move('jarek', 4, 4), card('jarek', 'steel_step', { cell: { x: 5, y: 4 } }), card('jarek', 'saber_cut', { unitId: g.foe.id })); }, landed);
    expect([r.s.units.jarek!.x, r.s.units.jarek!.fatigue >= 0, extra(hits(r.ev)[0]!)]).toEqual([5, true, 1]);
    const g = game('jarek'); at(g.s, 'jarek', 5, 4); at(g.s, g.foe.id, 6, 4);
    const hit = play(g.s, card('jarek', 'saber_cut', { unitId: g.foe.id }), move('jarek', 5, 5)).s;
    expect(why(hit, card('jarek', 'steel_step', { cell: { x: 5, y: 4 } }))).toBe('needBeforeAttack');
  });
  it('iron rhythm: a different card than the last, once a round', () => {
    const r = some((seed) => { const g = game('jarek', 'silvia', seed); at(g.s, 'jarek', 5, 4); at(g.s, g.foe.id, 6, 4); return play(g.s, card('jarek', 'saber_cut', { unitId: g.foe.id }), card('jarek', 'dirk_lunge', { unitId: g.foe.id })); }, landed);
    expect(hits(r.ev).map(extra)).toEqual([0, 1]);
    r.s.units.jarek!.lastCard = 'saber_cut'; r.s.units.jarek!.reacted = ['iron_rhythm'];
    expect(bonusOf(r.s, getMap(MAP.id), r.s.units.jarek!, foes(r.s)[0]!, ability('dirk_lunge')).damage).toBe(0);
  });
  it('two blades never add their dice up', () => {
    const { me } = game('jarek');
    expect(attackDiceOf(me, ability('saber_cut'))).toEqual(['ivory', 'crimson', 'amber']);
    expect(attackDiceOf(me, ability('dirk_lunge'))).toEqual(['ivory', 'crimson']);
  });
  it('ashen feint: unhurt by a neighbour, steps away; not when kept back, tired or spent', () => {
    const run = (seed: number, prep: (u: Unit) => void = () => {}) => { const g = game('jarek', 'silvia', seed); at(g.s, 'jarek', 5, 4); at(g.s, g.foe.id, 6, 4); prep(g.me); return strike(g.s, g.foe, g.me); };
    const r = some(run, (x) => x.taken === 0);
    expect([said(r.ev, 'ashen_feint'), r.s.units.jarek!.fatigue, Math.abs(r.s.units.jarek!.x - 6)]).toEqual([true, 1, 2]);
    for (const prep of [(u: Unit) => { u.held = ['ashen_feint']; }, (u: Unit) => { u.fatigue = staminaOf(u); }, (u: Unit) => { u.reacted = ['ashen_feint']; }]) {
      const no = some((seed) => run(seed, prep), (x) => x.taken === 0);
      expect(said(no.ev, 'ashen_feint')).toBe(false);
      expect(no.s.units.jarek!.x).toBe(5);
    }
  });
  it('breach dance: each new enemy wounded gives 2 movement and +1', () => {
    const r = some((seed) => { const g = game('jarek', 'silvia', seed); at(g.s, 'jarek', 5, 4); at(g.s, g.foe.id, 6, 4); at(g.s, g.foe2.id, 6, 5);
      return play(g.s, card('jarek', 'breach_dance'), card('jarek', 'saber_cut', { unitId: g.foe.id }), card('jarek', 'saber_cut', { unitId: g.foe2.id })); }, (x) => hits(x.ev).every((h) => h.breakdown.damage > 0));
    expect(hits(r.ev).map(extra)).toEqual([0, 1]);
    expect(r.s.units.jarek).toMatchObject({ move: 4, fatigue: expect.any(Number) });
    expect(play(r.s, end('jarek')).s.units.jarek!.stance).toBeUndefined();
  });
});

describe('Bastión', () => {
  it('guard formation: +2 ▲ for the ally, +1 for the shield, spent on the next defence', () => {
    const g = game('kael'); at(g.s, 'kael', 5, 4); at(g.s, 'silvia', 5, 5); at(g.s, g.foe.id, 6, 5);
    const s = play(g.s, card('kael', 'guard_formation', { unitId: 'silvia' })).s;
    expect([s.units.silvia!.guard?.value, s.units.kael!.guard?.value, s.units.kael!.ap]).toEqual([2, 1, 2]);
    s.units.kael!.held = ['iron_escort'];
    const r = some((seed) => { const x = structuredClone(s); x.rngState = seed; return strike(x, x.units[g.foe.id]!, x.units.silvia!); }, landed);
    expect([shields(r.hit), r.s.units.silvia!.guard]).toEqual([2, undefined]);
  });
  it('firm footing: the first push of the round does not move the hero, the second does', () => {
    const g = game('kael'); at(g.s, 'kael', 5, 4); at(g.s, g.foe.id, 6, 4);
    const c = hollow(g.s);
    knockback(c, g.foe, g.me); expect(g.me.x).toBe(5);
    knockback(c, g.foe, g.me); expect(g.me.x).toBe(4);
  });
  it('firm footing: a creature of the expansion that shifts whom it wounds counts as a push', () => {
    const g = game('kael'); at(g.s, 'kael', 5, 4); at(g.s, g.foe.id, 6, 4); g.foe.defId = 'brine_crab'; g.me.hp = 90;
    const c = hollow(g.s), blow = () => { while (!(resolveAttack(c, g.foe, g.me, ability(ENEMIES.brine_crab!.basic)) > 0)) { /* until it wounds */ } };
    blow(); expect([g.me.x, g.me.y, said(c.events, 'firm_footing')]).toEqual([5, 4, true]);
    blow(); expect(g.me.y).not.toBe(4);
  });
  it('iron escort: runs to the ally under attack, one steel die, once a round', () => {
    const go = (seed: number, far = 3) => { const g = game('kael', 'silvia', seed); at(g.s, 'silvia', 5, 4); at(g.s, 'kael', 5 - far, 4); at(g.s, g.foe.id, 6, 4); return strike(g.s, g.foe, g.mate); };
    const r = some(go, landed), kael = r.s.units.kael!;
    expect([said(r.ev, 'iron_escort'), kael.fatigue, Math.abs(kael.x - 5) <= 1]).toEqual([true, 1, true]);
    expect(r.hit.breakdown.defenseDice.filter((d) => d.die === 'steel').length).toBe(HEROES.silvia!.defense.filter((d) => d === 'steel').length + 1);
    r.s.rngState = 5;
    expect(said(strike(r.s, foes(r.s)[0]!, r.s.units.silvia!).ev, 'iron_escort')).toBe(false);
    expect(said(some((seed) => go(seed, 4), landed).ev, 'iron_escort')).toBe(false); // out of its 3 cells
  });
  it('walking wall: guards whoever is pressed and hurries the others', () => {
    const g = game('kael'); at(g.s, 'kael', 5, 4); at(g.s, 'silvia', 5, 5); at(g.s, g.foe.id, 7, 6);
    let s = play(g.s, card('kael', 'walking_wall'), end('kael')).s;
    expect([s.zones?.length, s.units.silvia!.guard?.value]).toEqual([1, 1]);
    const free = play(s, { type: 'activate', heroId: 'silvia' }).s.units.silvia!;
    expect([free.move, free.statuses]).toEqual([2, []]);
    at(s, g.foe.id, 6, 6);
    const held = play(s, { type: 'activate', heroId: 'silvia' }).s.units.silvia!;
    expect([held.move, held.statuses[0]?.id, held.statuses[0]?.value]).toEqual([0, 'shielded', 2]);
  });
});

describe('Quebrantador', () => {
  const pulse = (seed: number) => { const g = game('torvald', 'silvia', seed); at(g.s, 'torvald', 5, 4); at(g.s, g.foe.id, 6, 4); at(g.s, g.foe2.id, 6, 5); g.me.statuses.push({ id: 'shielded', rounds: 2, value: 3 }); return play(g.s, card('torvald', 'savage_pulse')); };
  it('savage pulse: no Shielded, +1; the blaze adds one more, ends it and it does not return this round', () => {
    const p = pulse(3); expect(p.s.units.torvald!.statuses).toEqual([]);
    const map = getMap(MAP.id), t = p.s.units.torvald!, foe = foes(p.s)[0]!;
    expect([bonusOf(p.s, map, t, foe, ability('rupture_blow')).damage, bonusOf(p.s, map, t, foe, ability('last_gasp_flash')).damage]).toEqual([1, 2]);
    const r = play(p.s, card('torvald', 'last_gasp_flash'));
    expect(hits(r.ev)).toHaveLength(2);
    expect(r.s.units.torvald!.stance).toBeUndefined();
    r.s.units.torvald!.fatigue = 0; r.s.units.torvald!.usedThisActivation = ['turn'];
    expect(why(r.s, card('torvald', 'savage_pulse'))).toBe('needRoundBreath');
  });
  it('hardened hide: +2 ▲ for ending the turn in the fray after striking', () => {
    const g = game('torvald'); at(g.s, 'torvald', 5, 4); at(g.s, g.foe.id, 6, 4);
    expect(play(g.s, card('torvald', 'brutal_cleave', { unitId: g.foe.id }), end('torvald')).s.units.torvald!.guard?.value).toBe(2);
    expect(play(g.s, end('torvald')).s.units.torvald!.guard).toBeUndefined();
  });
  it('rupture: pushes, or weakens with a wall behind', () => {
    const go = (x: number) => some((seed) => { const g = game('torvald', 'silvia', seed); at(g.s, 'torvald', x - 1, 4); at(g.s, g.foe.id, x, 4); return play(g.s, card('torvald', 'rupture_blow', { unitId: g.foe.id })); }, (r) => hits(r.ev)[0]!.breakdown.damage > 0).s;
    expect(foes(go(6))[0]).toMatchObject({ x: 7, statuses: [] });
    expect(foes(go(12))[0]).toMatchObject({ x: 12, statuses: [{ id: 'weakened' }] });
  });
});

describe('Artífice', () => {
  const sealed = (seed = 3) => { const g = game('eldric', 'kael', seed); at(g.s, 'eldric', 3, 4); at(g.s, 'kael', 4, 5); return { ...g, s: play(g.s, card('eldric', 'trace_seal', { cell: { x: 5, y: 4 } })).s }; };
  it('a seal helps one attack a round, two stand at most, and they expire', () => {
    const { s } = sealed(), map = getMap(MAP.id);
    at(s, 'kael', 5, 4); const foe = foes(s)[0]!; at(s, foe.id, 6, 4);
    expect(bonusOf(s, map, s.units.kael!, foe, ability('sword_strike')).damage).toBe(1);
    s.activeHeroId = null;
    const r = play(play(s, end('eldric')).s, card('kael', 'shield_bash', { unitId: foe.id }));
    expect(bonusOf(r.s, map, r.s.units.kael!, foes(r.s)[0]!, ability('sword_strike')).damage).toBe(0);
    expect([said(r.ev, 'latent_resonance'), r.s.units.kael!.move]).toEqual([true, 2]);
    const more = structuredClone(s); more.units.eldric!.usedThisActivation = []; more.activeHeroId = 'eldric'; at(more, 'kael', 1, 8); at(more, foe.id, 12, 8);
    let m = play(more, card('eldric', 'trace_seal', { cell: { x: 4, y: 3 } })).s; m.units.eldric!.usedThisActivation = [];
    m = play(m, card('eldric', 'trace_seal', { cell: { x: 4, y: 2 } })).s;
    expect(m.zones!.map((z) => z.y)).toEqual([3, 2]);
    m = play(m, { type: 'endRound' }).s; expect(m.zones).toHaveLength(2);
    m.zones!.forEach((z) => { z.x = 1; z.y = 1; }); m.units.eldric!.held = ['threshold_closing'];
    expect(play(m, { type: 'endRound' }).s.zones).toBeUndefined();
  });
  it('resonance lengthens an ally\'s shot by 2', () => {
    const g = game('eldric', 'sylra'); at(g.s, 'eldric', 2, 4);
    const s = play(g.s, card('eldric', 'trace_seal', { cell: { x: 3, y: 4 } }), end('eldric')).s; at(s, 'sylra', 3, 4); at(s, g.foe.id, 12, 4);
    expect(why(s, card('sylra', 'precise_shot', { unitId: g.foe.id }))).toBeUndefined(); // 9 cells, the bow reaches 7
    s.zones = []; expect(why(s, card('sylra', 'precise_shot', { unitId: g.foe.id }))).toBe('targetOutOfRange');
  });
  it('closing the threshold: a monster near a seal loses 2 Speed and the seal goes', () => {
    const { s } = sealed(); at(s, 'eldric', 1, 1); at(s, 'kael', 1, 8); at(s, foes(s)[0]!.id, 8, 4); foes(s)[1]!.dead = true;
    const c = hollow(s), foe = foes(s)[0]!; activateEnemy(c, foe);
    expect([said(c.events, 'threshold_closing'), s.zones, s.units.eldric!.fatigue, foe.slow]).toEqual([true, undefined, 2, undefined]);
    const walked = c.events.find((e) => e.type === 'moved') as Extract<GameEvent, { type: 'moved' }>;
    expect(walked.path.length - 1).toBeLessThanOrEqual(2 * Math.max(1, ENEMIES.hollow_guard!.movement - 2));
  });
  it('convergence: two seals become a zone of +1 ♥ and +1 ▲', () => {
    const { s } = sealed(); s.units.eldric!.usedThisActivation = [];
    const two = play(s, card('eldric', 'trace_seal', { cell: { x: 4, y: 3 } })).s;
    expect(why(two, card('eldric', 'convergence', { cell: { x: 1, y: 1 } }))).toBe('needSealCell');
    const r = play(two, card('eldric', 'convergence', { cell: { x: 4, y: 3 } })).s, map = getMap(MAP.id);
    expect(r.zones!.map((z) => [z.kind, z.x, z.y])).toEqual([['convergence', 4, 3]]);
    expect(bonusOf(r, map, r.units.eldric!, foes(r)[0]!, ability('arcane_bolt')).damage).toBe(1);
    expect(bonusOf(r, map, foes(r)[0]!, r.units.eldric!, ability('rusty_blade')).armor).toBe(1);
  });
});

describe('Custodio', () => {
  it('vestiges: one to begin with, one per fallen enemy nearby, two at most; each one gives breath', () => {
    const r = some((seed) => { const g = game('sabeth', 'kael', seed); at(g.s, 'sabeth', 5, 4); at(g.s, g.foe.id, 7, 4); g.foe.hp = 1; g.me.fatigue = 3; return play(g.s, card('sabeth', 'frost_bolt', { unitId: g.foe.id })); }, (x) => hits(x.ev)[0]!.killed);
    expect(r.s.units.sabeth!.vestiges).toBe(2);
    expect(r.s.units.sabeth!.fatigue).toBeLessThanOrEqual(2);
  });
  it('servant: costs a vestige, exposes its neighbours, follows them, and the pact dissolves it', () => {
    const g = game('sabeth', 'kael'); at(g.s, 'sabeth', 3, 4); at(g.s, g.foe.id, 9, 4);
    let s = play(g.s, card('sabeth', 'soot_servant', { cell: { x: 5, y: 4 } })).s; const map = getMap(MAP.id);
    expect([s.units.sabeth!.vestiges, why(s, card('sabeth', 'veil_of_remains', { cell: { x: 3, y: 4 } }))]).toEqual([0, 'needVestige']);
    const pact = play(s, card('sabeth', 'ember_pact', { unitId: 'sabeth' })).s;
    expect([pact.zones, pact.units.sabeth!.edge?.damage, pact.units.sabeth!.guard?.value]).toEqual([undefined, 3, 2]);
    s = play(s, end('sabeth')).s;
    expect([s.zones![0]!.x, Math.abs(s.zones![0]!.y - 4) <= 1]).toEqual([8, true]); // beside the guard
    expect(bonusOf(s, map, s.units.kael!, foes(s)[0]!, ability('sword_strike')).pierce).toBe(1);
    expect(computeReach(s, map, s.units.kael!, 20).size).toBeGreaterThan(80); // it blocks nobody
  });
  it('veil of remains covers whoever stands in the cell', () => {
    const g = game('sabeth', 'kael'); at(g.s, 'sabeth', 3, 4); at(g.s, 'kael', 5, 4);
    const s = play(g.s, card('sabeth', 'veil_of_remains', { cell: { x: 5, y: 4 } })).s;
    expect(bonusOf(s, getMap(MAP.id), g.foe, s.units.kael!, ability('rusty_blade')).armor).toBe(2);
  });
});

describe('Geómetra', () => {
  const anchored = () => { const g = game('vesna', 'kael'); at(g.s, 'vesna', 3, 4); at(g.s, 'kael', 5, 5); return play(g.s, card('vesna', 'anchor_point', { cell: { x: 6, y: 4 } })).s; };
  it('anchor and echo: exposes monsters beside it and puts movement by for the first to stop there', () => {
    const s = anchored(); at(s, foes(s)[0]!.id, 7, 4);
    expect(bonusOf(s, getMap(MAP.id), s.units.vesna!, foes(s)[0]!, ability('storm_lash')).pierce).toBe(1);
    at(s, foes(s)[0]!.id, 12, 8);
    const r = play(s, end('vesna'), end('kael')); // the round turns over with it
    expect([said(r.ev, 'position_echo'), r.s.units.kael!.saved]).toEqual([true, 2]);
    expect(play(r.s, { type: 'activate', heroId: 'kael' }).s.units.kael).toMatchObject({ move: 2 });
  });
  it('fold: to the anchor, or in exchange with whoever stands on it; an enemy on it stops it', () => {
    const s = anchored();
    expect(play(s, card('vesna', 'space_fold')).s.units.vesna).toMatchObject({ x: 6, y: 4, ap: 2 });
    at(s, 'kael', 6, 4);
    const r = play(s, card('vesna', 'space_fold')).s;
    expect([r.units.vesna!.x, r.units.kael!.x, r.units.kael!.y, r.zones]).toEqual([6, 3, 4, undefined]);
    at(s, 'kael', 1, 8); at(s, foes(s)[0]!.id, 6, 4);
    expect(why(s, card('vesna', 'space_fold'))).toBe('cellMustBeFree');
  });
  it('chamber: every cell costs monsters one more, heroes nothing', () => {
    const s = play(anchored(), card('vesna', 'impossible_chamber')).s, map = getMap(MAP.id), foe = foes(s)[0]!;
    at(s, foe.id, 8, 4); at(s, 'kael', 8, 5);
    const cost = (u: Unit) => computeReach(s, map, u, 30).get(4 * 14 + 5)!.cost;
    expect(cost(foe) - 3).toBeGreaterThan(0);
    expect(cost(s.units.kael!)).toBe(3);
    at(s, 'kael', 6, 5);
    expect(play(s, end('vesna'), { type: 'activate', heroId: 'kael' }).s.units.kael!.move).toBe(3);
  });
});

describe('Vigía', () => {
  it('high post: +1 and 2 more range until the hero moves', () => {
    const g = game('sylra'); at(g.s, 'sylra', 2, 4); at(g.s, g.foe.id, 11, 4);
    expect(why(g.s, card('sylra', 'precise_shot', { unitId: g.foe.id }))).toBe('targetOutOfRange');
    const s = play(g.s, card('sylra', 'high_post')).s;
    expect(bonusOf(s, getMap(MAP.id), s.units.sylra!, foes(s)[0]!, ability('precise_shot')).damage).toBe(1);
    expect(why(s, card('sylra', 'precise_shot', { unitId: g.foe.id }))).toBeUndefined();
    const moved = play(s, move('sylra', 3, 4)).s;
    expect([moved.units.sylra!.stance, why(moved, card('sylra', 'high_post'))]).toEqual([undefined, 'needStill']);
    expect(why(play(g.s, move('sylra', 3, 4)).s, card('sylra', 'high_post'))).toBe('needStill');
  });
  it('containing shot: only on a monster in sight, within 5, that still has to walk', () => {
    const go = (x: number, prep: (s: GameState) => void = () => {}) => { const g = game('sylra'); at(g.s, 'sylra', 3, 4); at(g.s, g.foe.id, x, 4); prep(g.s); const c = hollow(g.s); activateEnemy(c, g.foe); return said(c.events, 'containing_shot'); };
    expect([go(8), go(9), go(4), go(8, (s) => { s.units.sylra!.held = ['containing_shot']; })]).toEqual([true, false, false, false]);
  });
  it('terrain mastery: hinders, hurries, and is lost with a wound or a fall', () => {
    const g = game('sylra'); at(g.s, 'sylra', 3, 4); at(g.s, 'silvia', 5, 5);
    const s = play(g.s, card('sylra', 'terrain_mastery', { cell: { x: 6, y: 4 } }), end('sylra')).s;
    expect(play(s, { type: 'activate', heroId: 'silvia' }).s.units.silvia!.move).toBe(2);
    const r = some((seed) => { const x = structuredClone(s); x.rngState = seed; at(x, g.foe.id, 4, 4); return strike(x, x.units[g.foe.id]!, x.units.sylra!); }, (x) => x.taken > 0);
    expect(r.s.zones).toBeUndefined();
  });
  it('read the trail: traps of a new area nearby, and 1 movement for the next turn', () => {
    const s = createGame({ seed: 5, owners: { sylra: P }, heroes: ['sylra'], mapId: 'crypt_of_ashes' });
    expect(s.units.sylra!.saved).toBeUndefined();
    const door = Object.values(s.objects).find((o) => o.kind === 'door' && getMap(s.mapId).areasAround(o.x, o.y).includes(getMap(s.mapId).def.startArea))!;
    const c = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: door.x + dx!, y: door.y + dy! })).find((p) => getMap(s.mapId).areaAt(p.x, p.y) === getMap(s.mapId).def.startArea)!;
    at(s, 'sylra', c.x, c.y);
    const r = play(s, { type: 'interact', heroId: 'sylra', objectId: door.id }).s;
    expect(r.units.sylra!.saved).toBe(1);
  });
});

it('the odds count what the cards add to a blow that hits, and nothing on a miss', () => {
  const plain = attackOdds(['ivory', 'crimson'], []), more = attackOdds(['ivory', 'crimson'], [], { bonus: 2 });
  expect(more.miss).toBe(plain.miss);
  expect(more.harm).toBeCloseTo(plain.harm + 2 * (1 - plain.miss));
});

describe('Tejedor', () => {
  const gloom = () => { const g = game('kerra'); at(g.s, 'kerra', 4, 4); return { ...g, s: play(g.s, card('kerra', 'veiled_trail')).s }; };
  it('gloom hides who is quiet from more than 2 cells away; the AI finds no one', () => {
    const { s } = gloom(), map = getMap(MAP.id), foe = foes(s)[0]!;
    expect(veiled(s, map, s.units.kerra!)).toBe(true);
    foe.defId = 'grave_archer'; at(s, foe.id, 9, 4); at(s, 'silvia', 4, 5); foes(s)[1]!.dead = true;
    const c = hollow(s); activateEnemy(c, foe);
    expect([hits(c.events).length, c.events.some((e) => e.type === 'moved')]).toEqual([0, true]);
    s.units.kerra!.loud = s.round; expect(veiled(s, map, s.units.kerra!)).toBe(false);
  });
  it('gloom also hides from the floor marks of the expansion bestiary', () => {
    const { s } = gloom(), foe = foes(s)[0]!;
    foe.defId = 'black_salt_alchemist'; at(s, foe.id, 7, 4); at(s, 'silvia', 1, 8); foes(s)[1]!.dead = true;
    const c = hollow(s), zone = ENEMIES.black_salt_alchemist!.abilities.map((id) => ABILITIES[id]!).find((a) => a.beast?.kind === 'zone')!;
    const plans = () => beastOptions(c, foe, zone, [{ x: foe.x, y: foe.y, cost: 0 }], [s.units.kerra!]).length;
    expect(plans()).toBe(0);
    s.units.kerra!.loud = s.round; expect(plans()).toBeGreaterThan(0);
  });
  it('edge: leaving it once a round gives 2 movement and +1', () => {
    const { s } = gloom();
    const r = play(s, move('kerra', 7, 4));
    expect([said(r.ev, 'shade_edge'), r.s.units.kerra!.edge?.damage, r.s.units.kerra!.move]).toEqual([true, 1, HEROES.kerra!.movement - 3 + 2]);
  });
  it('slip: from gloom to gloom only', () => {
    const { s } = gloom();
    expect(why(s, card('kerra', 'veil_slip', { cell: { x: 8, y: 4 } }))).toBe('needGloomCell');
    expect(play(s, card('kerra', 'veil_slip', { cell: { x: 5, y: 5 } })).s.units.kerra).toMatchObject({ x: 5, y: 5, ap: 2 });
    at(s, 'kerra', 9, 4); expect(why(s, card('kerra', 'veil_slip', { cell: { x: 5, y: 5 } }))).toBe('needGloom');
  });
  it('eclipse: a wide gloom, and 2 movement for each hero inside', () => {
    const g = game('kerra'); at(g.s, 'kerra', 4, 4); at(g.s, 'silvia', 5, 5);
    const s = play(g.s, card('kerra', 'tactical_eclipse', { cell: { x: 5, y: 4 } })).s;
    expect([s.units.kerra!.move, s.units.silvia!.saved, s.zones![0]!.radius]).toEqual([2, 2, 2]);
  });
});

describe('Buscavetas', () => {
  it('quick hands: 2 movement for the first search of the turn', () => {
    const r = play(game('nilo').s, { type: 'search', heroId: 'nilo' }, { type: 'search', heroId: 'nilo' });
    expect(r.s.units.nilo!.move).toBe(2);
  });
  it('step trap: stops the first monster on it, 2 harm, and opens an angle', () => {
    const g = game('nilo'); at(g.s, 'nilo', 3, 4);
    const s = play(g.s, card('nilo', 'step_trap', { cell: { x: 5, y: 4 } })).s, foe = foes(s)[0]!; at(s, foe.id, 8, 4);
    const c = hollow(s); walkPath(c, foe, [8, 7, 6, 5, 4].map((x) => ({ x, y: 4 })), 'walk');
    expect([foe.x, foe.hp, s.zones]).toEqual([5, 88, undefined]);
    expect(s.units.nilo!.angle).toMatchObject({ damage: 2, foe: foe.id });
    expect([bonusOf(s, c.map, s.units.nilo!, foe, ability('dagger_flurry')).damage, bonusOf(s, c.map, s.units.nilo!, foes(s)[1]!, ability('dagger_flurry')).damage]).toEqual([2, 0]);
  });
  it('favorable angle: also when a companion shoves a monster', () => {
    const r = some((seed) => { const g = game('nilo', 'kael', seed); at(g.s, 'nilo', 3, 4); at(g.s, 'kael', 5, 4); at(g.s, g.foe.id, 6, 4); return play(g.s, card('kael', 'shield_bash', { unitId: g.foe.id })); }, (x) => hits(x.ev)[0]!.breakdown.damage > 0);
    expect(r.s.units.nilo!.angle?.damage).toBe(2);
  });
  it('favorable angle and a bonus for any attack live side by side: the best counts, once', () => {
    const { s, foe, foe2, me } = game('nilo'), map = getMap(s.mapId), blow = (f: Unit) => bonusOf(s, map, me, f, ability('dagger_flurry')).damage;
    me.angle = { damage: 2, until: 9, foe: foe.id }; me.edge = { damage: 1, until: 9 };
    expect([blow(foe), blow(foe2)]).toEqual([2, 1]);
    spendBonus(hollow(s), me, [foe2], ability('dagger_flurry'), false);
    expect([me.edge, me.angle?.foe]).toEqual([undefined, foe.id]);
    spendBonus(hollow(s), me, [foe], ability('dagger_flurry'), false);
    expect(me.angle).toBeUndefined();
  });
  it('calculated haul: a state first, then fatigue, then the blow', () => {
    const g = game('nilo'); at(g.s, 'nilo', 3, 4); at(g.s, 'silvia', 4, 4); const haul = (s: GameState) => play(s, card('nilo', 'calculated_haul', { unitId: 'silvia' })).s.units.silvia!;
    expect(haul(g.s).edge?.damage).toBe(2);
    g.mate.fatigue = 3; expect(haul(g.s).fatigue).toBe(1);
    g.mate.statuses.push({ id: 'weakened', rounds: 1 }); expect(haul(g.s)).toMatchObject({ statuses: [], fatigue: 3 });
  });
});

describe('Mediador', () => {
  const linked = (seed = 3) => { const g = game('runa', 'kael', seed); at(g.s, 'runa', 3, 4); at(g.s, 'kael', 5, 4); at(g.s, g.foe.id, 6, 4); return { ...g, s: play(g.s, card('runa', 'ember_signal', { unitId: 'kael' })).s }; };
  it('the link takes 2 harm, goes out, remembers, and guides its ally away', () => {
    const r = some((seed) => { const { s } = linked(seed); s.units.kael!.hp = 9; s.units.runa!.fatigue = 2; return strike(s, foes(s)[0]!, s.units.kael!, 'crushing_maul'); }, (x) => said(x.ev, 'ember_signal') && x.taken > 1);
    expect([said(r.ev, 'memory_of_living'), said(r.ev, 'threshold_guide'), r.s.units.runa!.bond, r.s.units.runa!.fatigue]).toEqual([true, true, undefined, 2]); // -1 and +1
    expect(r.hit.breakdown.attack - Math.max(0, r.hit.breakdown.defense - r.hit.breakdown.pierce) - r.taken).toBe(2);
    expect(Math.max(Math.abs(r.s.units.kael!.x - 6), Math.abs(r.s.units.kael!.y - 4))).toBeGreaterThan(1);
  });
  it('circle: heals now and at the start of each turn inside', () => {
    const { s } = linked(); s.units.kael!.hp = 5; at(s, foes(s)[0]!.id, 12, 8);
    const r = play(s, card('runa', 'memory_circle'), end('runa'), { type: 'activate', heroId: 'kael' });
    expect([r.s.units.kael!.hp, r.s.units.runa!.bond]).toEqual([9, undefined]);
  });
});

describe('Guardaluz', () => {
  it('shelter: Shielded 2, 3 health at half life; vigil once; steady hand when it is spent', () => {
    const g = game('maelis', 'kael'); at(g.s, 'maelis', 3, 4); at(g.s, 'kael', 5, 4); at(g.s, g.foe.id, 6, 4); g.mate.hp = 6;
    const s = play(g.s, card('maelis', 'shelter_light', { unitId: 'kael' })).s;
    expect([s.units.kael!.hp, s.units.kael!.statuses[0]?.value, s.units.maelis!.guard?.value]).toEqual([9, 2, 1]);
    const r = some((seed) => { const x = structuredClone(s); x.rngState = seed; return strike(x, x.units[g.foe.id]!, x.units.kael!); }, (x) => x.taken > 0);
    expect([said(r.ev, 'steady_hand'), r.s.units.kael!.hp]).toEqual([true, 9 - r.taken + 2]);
    s.units.maelis!.held = ['steady_hand'];
    expect(said(some((seed) => { const x = structuredClone(s); x.rngState = seed; return strike(x, x.units[g.foe.id]!, x.units.kael!); }, (x) => x.taken > 0).ev, 'steady_hand')).toBe(false);
  });
  it('moving sanctuary walks with its owner: heals the hurt, shields the rest', () => {
    const g = game('maelis', 'kael'); at(g.s, 'maelis', 3, 4); at(g.s, 'kael', 6, 4);
    const s = play(g.s, card('maelis', 'moving_sanctuary'), move('maelis', 5, 4), end('maelis')).s;
    expect(play(s, { type: 'activate', heroId: 'kael' }).s.units.kael!.statuses[0]).toMatchObject({ id: 'shielded', value: 1 });
    s.units.kael!.hp = 5; expect(play(s, { type: 'activate', heroId: 'kael' }).s.units.kael).toMatchObject({ hp: 7, statuses: [] });
  });
});

describe('Cronista', () => {
  const beat = () => { const g = game('orsen', 'kael'); at(g.s, 'orsen', 3, 4); at(g.s, 'kael', 5, 4); return { ...g, s: play(g.s, card('orsen', 'marching_beat')).s }; };
  it('beat and answer: 2 movement for whoever starts near, +1 for the first', () => {
    const r = play(beat().s, end('orsen'), { type: 'activate', heroId: 'kael' }).s.units.kael!;
    expect([r.move, r.edge?.damage]).toEqual([2, 1]);
  });
  it('the answer is for the first companion, even when the chronicler has started a turn in the motif', () => {
    let { s } = beat();
    s.phase = 'heroes'; s.zones![0]!.used = ['orsen'];
    s = play(s, end('orsen'), { type: 'activate', heroId: 'kael' }).s;
    expect(s.units.kael!.edge?.damage).toBe(1);
  });
  it('beat: 1 ♥ for whoever is hurt', () => {
    const { s } = beat(); s.units.kael!.hp = 9;
    expect(play(s, end('orsen'), { type: 'activate', heroId: 'kael' }).s.units.kael!.hp).toBe(10);
  });
  it('cadence: keeps the motif while the companion is above half health', () => {
    const { s } = beat(); at(s, foes(s)[0]!.id, 6, 4); s.units.kael!.hp = 8;
    expect(strike(s, foes(s)[0]!, s.units.kael!).s.zones).toHaveLength(1);
  });
  it('cadence: the motif ends for 2 ▲', () => {
    const r = some((seed) => { const { s } = beat(); s.rngState = seed; s.units.kael!.hp = 7; at(s, foes(s)[0]!.id, 6, 4); return strike(s, foes(s)[0]!, s.units.kael!); }, landed);
    expect([said(r.ev, 'cadence_change'), shields(r.hit), r.s.zones]).toEqual([true, 2, undefined]);
  });
  it('chorus: breath, movement and heart for everyone near', () => {
    const { s } = beat(); s.units.kael!.fatigue = 2;
    const r = play(s, card('orsen', 'ember_chorus')).s;
    expect([r.units.kael!.fatigue, r.units.kael!.saved, r.units.kael!.edge?.damage, r.zones]).toEqual([1, 2, 1, undefined]);
  });
});

describe('the five protected heroes', () => {
  const with_ = (g: ReturnType<typeof game>, id: HeroId, ...skills: string[]) => Object.assign(g.s.units[id]!, { cls: SPEC_OF[id], skills });
  it('keep the whole kit they had, and only their own specializations', () => {
    expect(HEROES.dorrin!.abilities).toEqual(['votive_smash', 'healing_light', 'divine_shield', 'holy_fire', 'second_dawn']);
    expect(HEROES.martino!.abilities).toEqual(['sword_strike', 'shield_bash', 'protective_stance', 'challenge', 'to_the_last']);
    for (const h of ['silvia', 'dorrin', 'inigo', 'manveth', 'martino']) for (const k of classesOf(h)) {
      expect(k.hero).toBe(h);
      const shared = [k.basic, ...k.deck.map((d) => d.ability)].filter((id) => id in SPEC_CARDS);
      expect(shared.length, h).toBe(h === 'silvia' ? 0 : 1);
    }
  });
  it('Dorrin: +1 on what burns', () => {
    const g = game('dorrin'); with_(g, 'dorrin', 'furnace_temper');
    const b = () => bonusOf(g.s, getMap(MAP.id), g.me, g.foe, ability('votive_smash')).damage;
    expect(b()).toBe(0); g.foe.statuses.push({ id: 'burning', rounds: 1 }); expect(b()).toBe(1);
  });
  it('Íñigo: a sweep that wounds two gives breath and guard', () => {
    const r = some((seed) => { const g = game('inigo', 'silvia', seed); with_(g, 'inigo', 'whirling_axe', 'last_sheaf'); at(g.s, 'inigo', 5, 4); at(g.s, g.foe.id, 6, 4); at(g.s, g.foe2.id, 6, 5); return play(g.s, card('inigo', 'whirling_axe')); }, (x) => hits(x.ev).filter((h) => h.breakdown.damage > 0).length === 2);
    expect([said(r.ev, 'last_sheaf'), r.s.units.inigo!.guard?.value, r.s.units.inigo!.fatigue]).toEqual([true, 1, 0]);
  });
  it('Manveth: the laugh also puts heart in the next blow', () => {
    const r = some((seed) => { const g = game('manveth', 'kael', seed); with_(g, 'manveth', 'house_round'); at(g.s, 'manveth', 5, 5); at(g.s, 'kael', 5, 4); at(g.s, g.foe.id, 6, 4); g.mate.fatigue = 2; return play(g.s, card('kael', 'sword_strike', { unitId: g.foe.id })); }, (x) => hits(x.ev)[0]!.breakdown.miss);
    expect([said(r.ev, 'house_round'), r.s.units.kael!.edge?.damage]).toEqual([true, 1]);
  });
  it('Martiño: guards himself and whoever is about to fall', () => {
    const g = game('martino', 'kael'); with_(g, 'martino', 'roll_call'); at(g.s, 'martino', 5, 4); at(g.s, 'kael', 6, 4);
    expect(play(g.s, { type: 'activate', heroId: 'martino' }).s.units.martino!.guard).toBeUndefined();
    g.mate.hp = 5; const s = play(g.s, { type: 'activate', heroId: 'martino' }).s;
    expect([s.units.martino!.guard?.value, s.units.kael!.guard?.value]).toEqual([2, 2]);
  });
});

describe('zones, reactions and the state', () => {
  it('a card drawn around the hero ignores a cell sent with it', () => {
    const g = game('kerra'); at(g.s, 'kerra', 2, 2);
    expect(play(g.s, card('kerra', 'veiled_trail', { cell: { x: 11, y: 7 } })).s.zones![0]).toMatchObject({ x: 2, y: 2 });
  });
  it('a mark does not cross a wall', () => {
    const g = game('orsen', 'kael', 3, WALLED.id); at(g.s, 'orsen', 4, 4);
    const s = play(g.s, card('orsen', 'marching_beat')).s, z = s.zones![0]!, map = getMap(s.mapId);
    expect([inZone(s, map, z, { x: 2, y: 4 }), inZone(s, map, z, { x: 6, y: 4 })]).toEqual([true, false]);
  });
  it('a zone goes with its owner\'s fall, never climbs a cliff, and survives saving and the snapshot of a reconnection', () => {
    const g = game('eldric', 'kael', 3, CLIFF.id); at(g.s, 'eldric', 5, 4);
    let s = play(g.s, card('eldric', 'trace_seal', { cell: { x: 6, y: 4 } })).s; s.units.eldric!.usedThisActivation = [];
    s = play(s, card('eldric', 'trace_seal', { cell: { x: 6, y: 5 } }), card('eldric', 'convergence', { cell: { x: 6, y: 4 } })).s;
    const armor = (x: number) => { at(s, 'kael', x, 4); return bonusOf(s, getMap(CLIFF.id), foes(s)[0]!, s.units.kael!, ability('rusty_blade')).armor; };
    expect([armor(5), armor(7)]).toEqual([1, 0]);
    expect(JSON.parse(JSON.stringify(s)).zones).toEqual(s.zones);
    expect(redactState(s).zones).toEqual(s.zones);
    const r = play(s, { type: 'endRound' }).s; at(r, 'eldric', 1, 1);
    const down = some((seed) => { const x = structuredClone(r); x.rngState = seed; x.units.eldric!.hp = 1; at(x, g.foe.id, 2, 1); return strike(x, x.units[g.foe.id]!, x.units.eldric!); }, (x) => x.taken > 0).s;
    expect([down.units.eldric!.downed, down.zones]).toEqual([true, undefined]);
  });
  it('holding a reaction back is free, reversible and only for reactions the hero has', () => {
    const { s } = game('jarek');
    const hold = (on: boolean, abilityId = 'ashen_feint'): GameCommand => ({ type: 'hold', heroId: 'jarek', abilityId, on });
    const held = play(s, hold(true)).s; expect([held.units.jarek!.held, held.units.jarek!.ap, held.activeHeroId]).toEqual([['ashen_feint'], 2, null]);
    expect(play(held, hold(false)).s.units.jarek!.held).toBeUndefined();
    for (const id of ['iron_rhythm', 'iron_escort', 'nope']) expect(why(s, hold(true, id)), id).toBe('unknownToHero');
    expect(applyCommand(s, 'other', hold(true)).ok).toBe(false);
  });
  it('the same seed and commands give the same game', () => {
    const run = () => { const g = game('sabeth', 'orsen', 21); at(g.s, 'sabeth', 5, 4); at(g.s, 'orsen', 5, 5); return play(g.s, card('sabeth', 'soot_servant', { cell: { x: 7, y: 4 } }), end('sabeth'), card('orsen', 'marching_beat'), { type: 'endRound' }, { type: 'endRound' }).s; };
    expect(run()).toEqual(run());
  });
  it('everything temporary is over when its rounds are', () => {
    const g = game('kael'); at(g.s, 'kael', 5, 4); at(g.s, 'silvia', 5, 5); for (const e of foes(g.s)) e.dead = true;
    let s = play(g.s, card('kael', 'guard_formation', { unitId: 'silvia' })).s;
    const c = (x: GameState) => { const k = hollow(structuredClone(x)); runHollowTurn(k); return k.s; };
    s = c(s); expect(s.units.silvia!.guard?.value).toBe(2);
    s = c(s); expect(s.units.silvia!.guard).toBeUndefined();
  });
  it('hands: a bow and a shield never go together, whatever is put on goes and the other comes off', () => {
    const g = game('sylra'); g.me.inventory.push('tower_shield');
    const s = play(g.s, { type: 'equip', heroId: 'sylra', itemId: 'tower_shield' }).s.units.sylra!;
    expect(s.equipment).toEqual({ offhand: 'tower_shield' }); expect(s.inventory).toContain('forest_bow');
    const back = play({ ...g.s, units: { ...g.s.units, sylra: s } }, { type: 'equip', heroId: 'sylra', itemId: 'forest_bow' }).s.units.sylra!;
    expect(back.equipment).toEqual({ weapon: 'forest_bow' }); expect(back.inventory).toContain('tower_shield');
  });
});

describe('saves from before the specializations', () => {
  /** A campaign saved with the old classes, half way. */
  const old = (): BookProgress => {
    const p = startBook(ASHES_BOOK, 5);
    Object.assign(p.party.kael!, { cls: 'bulwark', skills: ['interception', 'challenge', 'ram'], equipment: { weapon: 'iron_sword', offhand: 'guard_shield', trinket: 'ward_charm' }, inventory: ['guard_blade', 'healing_potion'] });
    Object.assign(p.party.eldric!, { cls: 'cryomancer', skills: ['teleport', 'ice_shard', 'blizzard'], equipment: { weapon: 'frost_rod' }, inventory: ['arcane_ring'] });
    p.xp = { ...p.xp, kael: 1, eldric: 0 };
    return JSON.parse(JSON.stringify(p));
  };
  it('each hero moves on; cards of the new deck stay, the rest and any overpaid XP come back; nothing bought is lost', () => {
    const p = restoreBook(ASHES_BOOK, old())!;
    expect(p.party.kael).toMatchObject({ cls: 'bastion', skills: ['interception'], equipment: { weapon: 'iron_sword', offhand: 'guard_shield', trinket: 'ward_charm' }, inventory: ['guard_blade', 'healing_potion'] });
    expect(p.xp.kael).toBe(1 + 1 + 2); // challenge and ram
    expect(p.party.eldric).toMatchObject({ cls: 'veilwright', skills: ['teleport', 'blizzard'], equipment: { weapon: 'storm_rod', trinket: 'veil_orrery' } });
    expect(p.xp.eldric).toBe(1 + 1); // ice_shard, and blizzard is cheaper now
    expect(p.party.eldric!.inventory).toEqual(expect.arrayContaining(['arcane_ring', 'frost_rod']));
  });
  it('running it again changes nothing, and it can be undone', () => {
    const p = restoreBook(ASHES_BOOK, old())!, again = restoreBook(ASHES_BOOK, JSON.parse(JSON.stringify(p)))!;
    expect(again).toEqual(p);
    const h = structuredClone(p.party.kael!), refund = undoRespecialize(h);
    expect([refund, h]).toEqual([3, old().party.kael]);
  });
  it('an epic game, which has no camp, puts the XP of the cards that left on new ones', () => {
    const load = (epic?: 'expert') => {
      const s = createGame({ seed: 2, owners: { maelis: P }, heroes: ['maelis'], mapId: MAP.id, party: { maelis: { level: 1, upgrades: [], cls: 'lightwarden', skills: [], ...startingLoadout('maelis', 'lightwarden') } } });
      Object.assign(s.units.maelis!, { cls: 'penitent', skills: ['blessing', 'judgement', 'holy_fire'] }); delete s.kits; if (epic) s.epic = epic;
      return migrateState(JSON.parse(JSON.stringify(s)))!.units.maelis!;
    };
    const spent = (u: Unit) => u.skills!.reduce((n, id) => n + CLASSES[u.cls!]!.deck.find((d) => d.ability === id)!.xp, 0);
    expect([spent(load('expert')), spent(load())]).toEqual([4, 1]); // in a campaign the book gives the other 3 back
  });
  it('every old class lands on one the hero may have, and no two of a party on the same', () => {
    for (const hero of ROSTER) for (const id of Object.keys(LEGACY_CLASSES)) {
      const p = old(); p.party = { [hero]: { level: 1, upgrades: [], cls: id, skills: Object.keys(LEGACY_CLASSES[id]!.deck), equipment: {}, inventory: [] } }; p.xp = { [hero]: 0, hollow: 0 };
      const back = restoreBook(ASHES_BOOK, p);
      if (!back) continue; // a hero this book does not cast
      const k = CLASSES[back.party[hero]!.cls!]!;
      expect(classesOf(hero)).toContain(k);
      const kept = back.party[hero]!.skills!.reduce((n, a) => n + k.deck.find((d) => d.ability === a)!.xp, 0);
      expect(back.xp[hero]! + kept, `${hero}/${id}`).toBe(7);
    }
    expect(new Set(Object.values(LEGACY_CLASSES).map((x) => x.to)).size).toBe(8);
  });
  it('a game saved in the middle of a mission goes on with the new kit, wounds and packs as they were', () => {
    const s = game('jarek', 'eldric').s; delete s.kits;
    Object.assign(s.units.jarek!, { hp: 4, fatigue: 2, equipment: { weapon: 'twin_axe' }, inventory: ['healing_potion'] });
    Object.assign(s.units.eldric!, { cls: 'pyromancer', skills: ['fireball', 'pyre'] });
    const m = migrateState(JSON.parse(JSON.stringify(s)));
    expect(m.units.jarek).toMatchObject({ hp: 4, fatigue: 2, equipment: { weapon: 'watch_saber', offhand: 'watch_dirk' }, inventory: ['healing_potion', 'twin_axe'] });
    expect(m.units.eldric).toMatchObject({ cls: 'sealwright', skills: ['fireball'] });
    expect(migrateState(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(play(m, { type: 'endRound' }).s.round).toBe(2);
  });
  it('the campaign plays on: learning, the next dungeon and its report keep the specialization', () => {
    let p = restoreBook(ASHES_BOOK, old())!;
    p = { ...p, phase: 'camp', scene: undefined };
    p = bookStep(ASHES_BOOK, p, { type: 'learn', hero: 'kael', ability: 'walking_wall' });
    expect([p.xp.kael, p.party.kael!.skills]).toEqual([1, ['interception', 'walking_wall']]);
    expect(() => bookStep(ASHES_BOOK, p, { type: 'learn', hero: 'kael', ability: 'walking_wall' })).toThrow(/ya tiene/);
    expect(() => bookStep(ASHES_BOOK, p, { type: 'learn', hero: 'kael', ability: 'last_bastion' })).toThrow(/experiencia/);
  });
});

describe('what is still to be made (docs/especializaciones)', () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../docs/especializaciones/${f}`, import.meta.url), 'utf8')) as { states?: string[]; entries: Record<string, unknown>[] };
  it('every new card and piece of gear has a full painting brief', () => {
    const { entries } = read('art-pending.json'), fields = ['subject', 'action', 'composition', 'materials', 'light', 'palette', 'background', 'silhouette', 'thumbnail', 'variants', 'negative'];
    expect(entries.map((e) => e['id'])).toEqual(expect.arrayContaining(Object.keys(SPEC_CARDS)));
    for (const e of entries) for (const f of fields) expect(e[f], `${e['id']}.${f}`).toBeTruthy();
  });
  it('the production backlog has unique ids, known states and only real heroes, specializations, cards and items', () => {
    const { states, entries } = read('asset-production-backlog.json');
    expect(new Set(entries.map((e) => e['assetId'])).size).toBe(entries.length);
    for (const e of entries) {
      expect(states).toContain(e['status']);
      for (const h of String(e['heroId'] ?? '').split(',').filter(Boolean)) expect(ROSTER).toContain(h);
      if (e['specializationId']) expect(CLASSES[String(e['specializationId'])], String(e['assetId'])).toBeTruthy();
      if (e['skillId']) expect(ABILITIES[String(e['skillId'])], String(e['assetId'])).toBeTruthy();
      if (e['itemId']) expect(ITEMS[String(e['itemId'])], String(e['assetId'])).toBeTruthy();
    }
    for (const id of Object.keys(SPEC_CARDS)) expect(entries.some((e) => e['skillId'] === id), id).toBe(true);
  });
});
