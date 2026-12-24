// The roster (docs/HEROES.md): data, capacities and feats of the twelve added heroes.
import { afterAll, describe, expect, it } from 'vitest';
import {
  ABILITIES, ASHES_BOOK, HERO_IDS, ITEMS, ROSTER, UNIT_DEFS, abilitiesOf, applyCommand, autoplay, classesOf, createGame, registerMap,
  startBook, startingLoadout, unregisterMap, validParty, castBook, fillParty,
  type GameCommand, type GameEvent, type GameState, type HeroId, type MapDef,
} from './index';
import { VIGIL_BOOK } from './content/blood-books';

const MAP: MapDef = {
  id: 'heroes_test', name: 'Heroes test', intro: '',
  rows: ['##############', ...Array(8).fill('#............#'), '##############'],
  areas: [{ id: 'all', name: 'All', rect: { x0: 1, y0: 1, x1: 12, y1: 8 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 12, y: 8 }, { defId: 'hollow_guard', x: 11, y: 8 }],
  reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }],
};
registerMap(MAP);
afterAll(() => unregisterMap(MAP.id));

const P = 'p1';
/** `hero` with Kael, both awake guards far away and no omens. */
function game(hero: HeroId, seed = 3, mate: HeroId = 'kael') {
  const s = createGame({ seed, owners: { [hero]: P, [mate]: P }, heroes: [hero, mate], mapId: MAP.id });
  s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
  for (const e of foes(s)) e.awake = true;
  return s;
}
const foes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy');
const at = (s: GameState, id: string, x: number, y: number) => { Object.assign(s.units[id]!, { x, y }); };
function play(s: GameState, cmd: GameCommand): { s: GameState; ev: GameEvent[] } {
  const r = applyCommand(s, P, cmd);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return { s: r.state, ev: r.events };
}
const cast = (s: GameState, heroId: string, abilityId: string, target = {}) => play(s, { type: 'ability', heroId, abilityId, target });
const cap = (ev: GameEvent[], c: string) => ev.some((e) => e.type === 'capacity' && e.capacity === c);
/** First seed where `run` meets `want`: dice decide, the rule must show up in some of them. */
function some<T>(run: (seed: number) => T, want: (t: T) => boolean): T {
  for (let seed = 1; seed < 300; seed++) { const t = run(seed); if (want(t)) return t; }
  throw new Error('never happened in 300 seeds');
}
/** The Hollow's phase with one guard beside `hero`. */
function struck(hero: HeroId, seed: number, prep: (s: GameState) => void = () => {}, mate: HeroId = 'kael') {
  let s = game(hero, seed, mate);
  const [g, far] = foes(s);
  far!.awake = false;
  at(s, hero, 6, 4); at(s, g!.id, 7, 4); at(s, mate, 1, 8);
  prep(s);
  const ev: GameEvent[] = [];
  for (const h of [hero, mate]) { if (s.phase !== 'heroes' || s.units[h]!.activated) continue; const r = play(s, { type: 'endActivation', heroId: h }); s = r.s; ev.push(...r.ev); }
  if (s.phase === 'heroes' && s.round === 1) { const r = play(s, { type: 'endRound' }); s = r.s; ev.push(...r.ev); }
  return { s, ev };
}

describe('roster', () => {
  it('twenty-one heroes, each with cards, gear of its archetype and a basic attack its own weapon gives', () => {
    expect(ROSTER).toHaveLength(21);
    for (const id of ROSTER) {
      const d = UNIT_DEFS[id]!;
      expect(classesOf(id), id).toHaveLength(({ silvia: 2, dorrin: 1, inigo: 1, manveth: 1, martino: 1 } as Record<string, number>)[id] ?? 3);
      for (const a of d.abilities) expect(ABILITIES[a], a).toBeTruthy();
      const kit = startingLoadout(id);
      expect(ITEMS[kit.equipment.weapon!]?.classSkill, id).toBe(d.basic);
      expect(Object.values(d.attributes!).reduce((n, x) => n + x, 0), id).toBe(11);
    }
  });
  it('a party is 1 to 4 different heroes, two per archetype at most', () => {
    expect(validParty(HERO_IDS)).toBe(true);
    expect(validParty(['kael', 'torvald', 'liss'])).toBe(true);
    expect(validParty(['kael', 'torvald', 'ingrith'])).toBe(false);
    expect(validParty(['kael', 'kael'])).toBe(false);
    expect(fillParty(['torvald', 'jarek'])).toEqual(expect.arrayContaining(['torvald', 'jarek', 'sylra', 'eldric']));
    expect(validParty(fillParty(['torvald', 'jarek']))).toBe(true);
    expect(fillParty([])).toEqual(HERO_IDS);
    expect(validParty(['nadie'])).toBe(false);
    expect(validParty([])).toBe(false);
  });
});

describe('capacities', () => {
  it('orsen: a spare ✦ near him gives 1 ♥ back', () => {
    some((seed) => {
      const s = game('orsen', seed); at(s, 'orsen', 5, 4); at(s, 'kael', 6, 4); at(s, foes(s)[0]!.id, 7, 4); s.units.kael!.hp = 5; s.activeHeroId = 'kael';
      return cast(s, 'kael', 'sword_strike', { unitId: foes(s)[0]!.id });
    }, (r) => cap(r.ev, 'war_litany') && r.s.units.kael!.hp === 6);
  });
  it('nilo: borrows the dice of the hero beside him', () => {
    const r = some((seed) => struck('nilo', seed, (s) => at(s, 'kael', 5, 4)), (x) => cap(x.ev, 'borrowed_cover'));
    expect(r.ev.some((e) => e.type === 'attack' && e.targetId === 'nilo')).toBe(true);
    expect(cap(struck('nilo', 1).ev, 'borrowed_cover')).toBe(false); // nobody beside him
  });
  it('vesna: a blank defence face is worth 1 ▲', () => { some((seed) => struck('vesna', seed), (r) => cap(r.ev, 'storm_ward')); });
  it('torvald: resting ends the worst state', () => {
    const s = game('torvald');
    s.units.torvald!.statuses = [{ id: 'weakened', rounds: 3 }, { id: 'immobilized', rounds: 3 }] as never;
    expect(play(s, { type: 'rest', heroId: 'torvald' }).s.units.torvald!.statuses.map((x) => x.id)).toEqual(['weakened']);
  });
  it('runa: a common monster beside her strikes but does not move', () => {
    const r = struck('runa', 4);
    expect(cap(r.ev, 'crow_eyes')).toBe(true);
    expect(foes(r.s)[0]).toMatchObject({ x: 7, y: 4 });
    // a barghest howls and bites beside anyone else; beside her there is one action, the bite
    const howl = (hero: HeroId) => struck(hero, 4, (s) => { const g = foes(s)[0]!; g.defId = 'barghest'; }).ev;
    const howled = (ev: GameEvent[]) => ev.some((e) => e.type === 'abilityCast' && e.abilityId === 'howl');
    expect(howled(howl('orsen'))).toBe(true);
    expect(howled(howl('runa'))).toBe(false);
    expect(howl('runa').some((e) => e.type === 'attack')).toBe(true);
  });
  it('aldous: reviving someone pays him back', () => {
    const s = game('aldous'); at(s, 'aldous', 5, 4); at(s, 'kael', 6, 4);
    Object.assign(s.units.kael!, { downed: true, hp: 0 }); Object.assign(s.units.aldous!, { hp: 4, fatigue: 3 });
    expect(play(s, { type: 'revive', heroId: 'aldous', targetId: 'kael' }).s.units.aldous).toMatchObject({ hp: 6, fatigue: 1 });
  });
  it('liss: harm becomes fatigue while there is Aliento', () => {
    const r = some((seed) => struck('liss', seed), (x) => cap(x.ev, 'river_calm'));
    expect(r.s.units.liss!.fatigue).toBeGreaterThan(0);
  });
  it('kerra: a kill takes 1 fatigue off', () => {
    some((seed) => {
      const s = game('kerra', seed), g = foes(s)[0]!; at(s, 'kerra', 6, 4); at(s, g.id, 7, 4); g.hp = 1; s.units.kerra!.fatigue = 3;
      return cast(s, 'kerra', 'hatchet_chop', { unitId: g.id });
    }, (r) => cap(r.ev, 'blood_rush') && r.s.units.kerra!.fatigue <= 2);
  });
  it('sabeth: rerolls one die, once per round', () => {
    const r = some((seed) => {
      const s = game('sabeth', seed), g = foes(s)[0]!; at(s, 'sabeth', 4, 4); at(s, g.id, 7, 4); g.hp = 40;
      const a = cast(s, 'sabeth', 'frost_bolt', { unitId: g.id });
      return { a, b: cast(a.s, 'sabeth', 'frost_bolt', { unitId: g.id }) };
    }, (x) => cap(x.a.ev, 'second_reading'));
    expect(cap(r.b.ev, 'second_reading')).toBe(false);
  });
  it('ingrith: 2 fatigue less if she did not move, nothing if she did', () => {
    const s = game('ingrith'); s.units.ingrith!.fatigue = 3;
    expect(play(s, { type: 'endActivation', heroId: 'ingrith' }).s.units.ingrith!.fatigue).toBe(1);
    const m = play(s, { type: 'move', heroId: 'ingrith', to: { x: 1, y: 2 } }).s;
    expect(play(m, { type: 'endActivation', heroId: 'ingrith' }).s.units.ingrith!.fatigue).toBe(3);
  });
  it('jarek: steps away after being hurt', () => {
    const r = some((seed) => struck('jarek', seed), (x) => cap(x.ev, 'sidestep'));
    expect([r.s.units.jarek!.x, r.s.units.jarek!.y]).not.toEqual([6, 4]);
  });
});

describe('manveth', () => {
  /** Kael misses beside Manveth, twice in the same round. */
  const misses = (far = false) => some((seed) => {
    const s = game('manveth', seed), g = foes(s)[0]!;
    at(s, 'manveth', far ? 1 : 5, 4); at(s, 'kael', 6, 4); at(s, g.id, 7, 4); s.units.kael!.fatigue = 3; g.hp = 50; s.activeHeroId = 'kael';
    const a = cast(s, 'kael', 'sword_strike', { unitId: g.id });
    return { a, b: cast(a.s, 'kael', 'sword_strike', { unitId: g.id }) };
  }, (x) => [x.a, x.b].every((r) => r.ev.some((e) => e.type === 'attack' && e.breakdown.miss)));
  it('laughs off one miss per round, within 3 cells', () => {
    const { a, b } = misses();
    expect(cap(a.ev, 'belly_laugh')).toBe(true);
    expect(a.s.units.kael!.fatigue).toBe(2);
    expect(cap(b.ev, 'belly_laugh')).toBe(false);
    expect(b.s.units.kael!.fatigue).toBe(2);
    expect(misses(true).b.s.units.kael!.fatigue).toBe(3);
  });
  it('last round: 2 fatigue less for every hero near, never below 0', () => {
    const s = game('manveth'); s.units.kael!.fatigue = 3; s.units.manveth!.fatigue = 1;
    const r = cast(s, 'manveth', 'last_round').s;
    expect([r.units.kael!.fatigue, r.units.manveth!.fatigue]).toEqual([1, 0]);
    const far = game('manveth'); at(far, 'kael', 8, 8); far.units.kael!.fatigue = 3;
    expect(cast(far, 'manveth', 'last_round').s.units.kael!.fatigue).toBe(3);
  });
});

describe('martino', () => {
  /** A guard fells Kael, `gap` cells from Martiño. */
  const fall = (gap: number) => some((seed) => struck('kael', seed, (s) => {
    s.units.kael!.hp = 1; s.units.martino!.hp = 8; s.units.martino!.fatigue = 3; at(s, 'martino', 6 - gap, 4);
  }, 'martino'), (x) => x.s.units.kael!.downed);
  it("captain's debt: 3 ♥ and 2 fatigue when a hero falls within 3 cells, nothing farther away", () => {
    const healed = (ev: GameEvent[]) => ev.flatMap((e) => (e.type === 'heal' && e.targetId === 'martino' ? [e.amount] : [])); // the guard may strike him afterwards
    const near = fall(3);
    expect(cap(near.ev, 'captains_debt')).toBe(true);
    expect([healed(near.ev), near.s.units.martino!.fatigue]).toEqual([[3], 1]);
    const far = fall(4);
    expect(cap(far.ev, 'captains_debt')).toBe(false);
    expect([healed(far.ev), far.s.units.martino!.fatigue]).toEqual([[], 3]);
  });
  it('to the last: every adjacent enemy, +1 damage for each, allies spared, once per section', () => {
    const run = (seed: number, second: boolean) => {
      const s = game('martino', seed), [g, h] = foes(s);
      at(s, 'martino', 5, 4); at(s, 'kael', 5, 5); at(s, g!.id, 6, 4); at(s, h!.id, second ? 4 : 10, 4);
      const r = cast(s, 'martino', 'to_the_last');
      return { s: r.s, hits: r.ev.flatMap((e) => (e.type === 'attack' ? [e] : [])) };
    };
    const seed = some((n) => n, (n) => !run(n, true).hits[0]!.breakdown.miss);
    const one = run(seed, false), two = run(seed, true);
    expect([one.hits.length, two.hits.length]).toEqual([1, 2]);
    expect(two.hits.some((e) => e.targetId === 'kael')).toBe(false);
    for (const e of two.hits) expect(e.breakdown.attack).toBe(one.hits[0]!.breakdown.attack + 1); // same dice, one more enemy
    expect(applyCommand(two.s, P, { type: 'ability', heroId: 'martino', abilityId: 'to_the_last', target: {} }).ok).toBe(false);
  });
});

describe('capacities and feats at their edges', () => {
  it('sidestep needs a less crowded cell: a lone archer far away moves nobody', () => {
    for (let seed = 1; seed < 60; seed++) {
      const r = struck('jarek', seed, (s) => { const g = foes(s)[0]!; g.defId = 'grave_archer'; at(s, g.id, 11, 4); });
      expect(cap(r.ev, 'sidestep')).toBe(false);
    }
  });
  it('steady guard does not pay after a leap', () => {
    const s = game('ingrith'); at(s, 'ingrith', 3, 4); at(s, 'kael', 6, 4);
    Object.assign(s.units.ingrith!, { cls: 'bastion', skills: ['interception'], fatigue: 1 });
    const r = applyCommand(s, P, { type: 'ability', heroId: 'ingrith', abilityId: 'interception', target: { unitId: 'kael' } });
    if (!r.ok) throw new Error(r.error);
    const before = r.state.units.ingrith!.fatigue;
    expect(play(r.state, { type: 'endActivation', heroId: 'ingrith' }).s.units.ingrith!.fatigue).toBe(before);
  });
  it('resting stunned and poisoned ends the poison: the stun leaves with the turn', () => {
    const s = game('torvald');
    s.units.torvald!.statuses = [{ id: 'stunned', rounds: 1 }, { id: 'poisoned', rounds: 3 }] as never;
    const r = applyCommand(s, P, { type: 'rest', heroId: 'torvald' });
    if (r.ok) expect(r.state.units.torvald!.statuses.some((x) => x.id === 'poisoned')).toBe(false);
  });
  it('hold the line: the companion can still march after Ingrith has walked her own', () => {
    const s = game('ingrith'); at(s, 'ingrith', 3, 4); at(s, 'kael', 4, 4); s.units.ingrith!.ap = 0;
    let r = cast(s, 'ingrith', 'hold_the_line', { unitId: 'kael' }).s;
    const n = r.units.ingrith!.move;
    r = play(r, { type: 'move', heroId: 'ingrith', to: { x: 3 + n, y: 5 } }).s;
    expect(r.units.ingrith).toMatchObject({ activated: false, move: 0 });
    expect(play(r, { type: 'move', heroId: 'kael', to: { x: 5, y: 3 } }).s.units.kael).toMatchObject({ x: 5, y: 3, ap: 2 });
  });
  it('the river run pays for the weapon in hand even if the class has no card for it', () => {
    const s = game('liss'), g = foes(s)[0]!; at(s, 'liss', 3, 4); at(s, g.id, 7, 4); g.hp = 90;
    Object.assign(s.units.liss!, { cls: 'veinseeker', skills: [] }); s.units.liss!.equipment.weapon = 'longshot_bow';
    const r = cast(s, 'liss', 'river_run').s;
    expect(cast(r, 'liss', 'precise_shot', { unitId: g.id }).s.units.liss!.freeAttack).toBeUndefined();
  });
});

describe('feats: once per section', () => {
  it('stay spent when the round turns and come back in the next section; jarek has none', () => {
    const s = game('runa'); at(s, 'runa', 6, 4); at(s, foes(s)[0]!.id, 8, 4);
    let r = cast(s, 'runa', 'murder_of_crows', { unitId: foes(s)[0]!.id }).s;
    expect(foes(r).every((e) => e.statuses.some((x) => x.id === 'stunned'))).toBe(true);
    r = play(r, { type: 'endRound' }).s;
    expect(r.round).toBe(2);
    expect(r.units.runa!.heroicUsed).toBe(true);
    expect(UNIT_DEFS.jarek!.abilities.some((a) => ABILITIES[a]!.heroic)).toBe(false);
  });
  it('orsen heals everyone near with one roll', () => {
    const r = some((seed) => { const s = game('orsen', seed); s.units.orsen!.hp = 2; s.units.kael!.hp = 2; return cast(s, 'orsen', 'bell_of_mercy').s; }, (x) => x.units.kael!.hp > 3);
    expect(r.units.orsen!.hp).toBe(r.units.kael!.hp);
  });
  it('ismere strikes allies too', () => {
    const s = game('ismere'); at(s, 'ismere', 5, 4); at(s, 'kael', 6, 4); at(s, foes(s)[0]!.id, 4, 4);
    const hit = cast(s, 'ismere', 'open_page').ev.filter((e) => e.type === 'attack').map((e) => (e as { targetId: string }).targetId).sort();
    expect(hit).toEqual([foes(s)[0]!.id, 'kael'].sort());
  });
  it('nilo leaves the board, cannot be reached, and comes back within 4 of his token', () => {
    const s = game('nilo'); at(s, 'nilo', 5, 4); at(s, foes(s)[0]!.id, 6, 4);
    let r = cast(s, 'nilo', 'vanish').s;
    expect(r.units.nilo).toMatchObject({ hidden: { x: 5, y: 4 }, activated: true });
    r = play(r, { type: 'endRound' }).s;
    expect(r.units.nilo!.hp).toBe(s.units.nilo!.hp);
    expect(abilitiesOf(r.units.nilo!)).toEqual(['reappear']);
    expect(applyCommand(r, P, { type: 'move', heroId: 'nilo', to: { x: 5, y: 5 } }).ok).toBe(false);
    expect(applyCommand(r, P, { type: 'ability', heroId: 'nilo', abilityId: 'reappear', target: { cell: { x: 10, y: 4 } } }).ok).toBe(false);
    r = cast(r, 'nilo', 'reappear', { cell: { x: 2, y: 5 } }).s;
    expect(r.units.nilo).toMatchObject({ x: 2, y: 5, ap: 2 });
    expect(r.units.nilo!.hidden).toBeUndefined();
  });
  it('nilo comes back even if his next turn is skipped', () => {
    let r = cast(game('nilo'), 'nilo', 'vanish').s;
    r = play(r, { type: 'endRound' }).s;
    r = play(r, { type: 'endActivation', heroId: 'nilo' }).s;
    expect(r.units.nilo!.hidden).toBeUndefined();
    expect(r.units.nilo!.x).toBeGreaterThan(0);
  });
  it('vesna spends the eye only on a blow that would hurt', () => {
    const r = some((seed) => struck('vesna', seed, (s) => { s.units.vesna!.armed = 'eye_of_storm'; }), (x) => !x.s.units.vesna!.armed);
    expect(r.ev.some((e) => e.type === 'abilityCast' && e.abilityId === 'eye_of_storm')).toBe(true);
    some((seed) => struck('vesna', seed, (s) => { s.units.vesna!.armed = 'eye_of_storm'; }), (x) => x.s.units.vesna!.armed === 'eye_of_storm');
  });
  it('torvald still has his extra swing with no actions left', () => {
    const s = game('torvald'), g = foes(s)[0]!; at(s, 'torvald', 6, 4); at(s, g.id, 7, 4); g.hp = 90;
    let r = cast(s, 'torvald', 'brutal_cleave', { unitId: g.id }).s;
    r = cast(r, 'torvald', 'brutal_cleave', { unitId: g.id }).s;
    expect(r.units.torvald).toMatchObject({ ap: 0, activated: false });
    r = cast(r, 'torvald', 'one_more_tree', { unitId: g.id }).s;
    expect(r.units.torvald!.activated).toBe(true);
  });
  it('aldous brings a companion back whole', () => {
    const s = game('aldous'); at(s, 'aldous', 5, 4); at(s, 'kael', 6, 4); Object.assign(s.units.kael!, { downed: true, hp: 0, fatigue: 4 });
    expect(cast(s, 'aldous', 'last_stitch', { unitId: 'kael' }).s.units.kael).toMatchObject({ downed: false, hp: 14, fatigue: 0 });
  });
  it('liss runs twice her speed and shoots once for free', () => {
    const s = game('liss'), g = foes(s)[0]!; at(s, 'liss', 3, 4); at(s, g.id, 7, 4); g.hp = 90;
    let r = cast(s, 'liss', 'river_run').s;
    expect(r.units.liss).toMatchObject({ ap: 1, move: 10, freeAttack: true });
    r = cast(r, 'liss', 'precise_shot', { unitId: g.id }).s;
    expect(r.units.liss!.ap).toBe(1);
    expect(cast(r, 'liss', 'precise_shot', { unitId: g.id }).s.units.liss!.ap).toBe(0);
  });
  it('kerra steps through without an action', () => {
    const s = game('kerra'); at(s, 'kerra', 3, 4);
    expect(cast(s, 'kerra', 'between_steps', { cell: { x: 6, y: 4 } }).s.units.kerra).toMatchObject({ x: 6, y: 4, ap: 2 });
  });
  it('sabeth hits two monsters with one roll', () => {
    const s = game('sabeth'), [a, b] = foes(s); at(s, 'sabeth', 4, 4); at(s, a!.id, 6, 4); at(s, b!.id, 6, 5);
    const rolls = cast(s, 'sabeth', 'two_names', { unitId: a!.id, second: b!.id }).ev.filter((e) => e.type === 'attack') as { targetId: string; breakdown: { attackDice?: unknown } }[];
    expect(rolls.map((e) => e.targetId)).toEqual([a!.id, b!.id]);
    expect(applyCommand(s, P, { type: 'ability', heroId: 'sabeth', abilityId: 'two_names', target: { unitId: a!.id, second: 'kael' } }).ok).toBe(false);
  });
  it('ingrith lets a companion move during her turn, and only during it', () => {
    const s = game('ingrith'); at(s, 'ingrith', 5, 4); at(s, 'kael', 6, 4);
    let r = cast(s, 'ingrith', 'hold_the_line', { unitId: 'kael' }).s;
    r = play(r, { type: 'move', heroId: 'kael', to: { x: 6, y: 6 } }).s;
    expect(r).toMatchObject({ activeHeroId: 'ingrith' });
    expect(r.units.kael).toMatchObject({ x: 6, y: 6, activated: false });
    r = play(r, { type: 'endActivation', heroId: 'ingrith' }).s;
    expect(r.units.kael!.march).toBeUndefined();
  });
});

describe('campaign with any party', () => {
  const party: HeroId[] = ['torvald', 'liss', 'vesna', 'aldous'];
  it('casts stand-ins of the same archetype and leaves no absent hero in the text', () => {
    for (const book of [ASHES_BOOK, VIGIL_BOOK]) {
      const text = JSON.stringify(castBook(book, party));
      for (const gone of ['Kael', 'Sylra', 'Eldric', 'Maelis']) expect(new RegExp(`\\b${gone}\\b`).test(text), `${book.id} ${gone}`).toBe(false);
      expect(castBook(book, HERO_IDS)).toBe(book);
    }
    const p = startBook(ASHES_BOOK, 5, party);
    expect(Object.keys(p.party)).toEqual(party);
  });
});

it('the bot finishes games with every hero without a broken rule', () => {
  const groups: HeroId[][] = [['orsen', 'ismere', 'nilo', 'torvald'], ['vesna', 'runa', 'liss', 'ingrith'], ['aldous', 'kerra', 'sabeth', 'jarek']];
  for (const heroes of groups) for (const seed of [1, 2]) {
    const s = createGame({ seed, owners: Object.fromEntries(heroes.map((h) => [h, P])), heroes});
    const r = autoplay(s, { maxCommands: 4000 }).state;
    expect(['victory', 'defeat'], heroes.join()).toContain(r.phase);
  }
}, 60000);
