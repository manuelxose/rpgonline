import { describe, expect, it } from 'vitest';
import { ASHES_CHAPTER_1 } from './content/ashes-chapter-1';
import { ROSTER } from './content/units';
import {
  ASHES_BOOK as book, bookGame, bookHealth, bookStep, castBook, choicesOf, classesOf, destinations, entrance, gradeOf, ITEMS, marketDeck, shopAt, pageOf, restoreBook, startBook,
  type BookAction, type BookProgress, type Condition, type Grade, type HeroId, type MissionReport, type Victor,
} from './index';

const enlist = (p: BookProgress, b = book) => Object.keys(p.party).reduce((x, hero) => bookStep(b, x, { type: 'class', hero, cls: classesOf(hero)[0]!.id }), p);
/** SIMULATED outcome of the board the party is about to enter. */
const fight = (p: BookProgress, by: Victor, b = book, more: Partial<MissionReport> = {}) => {
  const run = bookStep(b, p, { type: 'start', seed: 1 });
  return bookStep(b, run, { type: 'resolve', report: { seed: 1, mapId: entrance(b, p)!.mapId!, by, rounds: 9, kills: 7, party: run.party, hp: {}, ...more } });
};
const down = { hp: { kael: { hp: 0, max: 12 } } };
/** Every way each skirmish of the chapter can end. */
const WAYS: Record<string, Partial<Record<Grade, [Victor, Partial<MissionReport>]>>> = {
  c1_e1: { complete: ['heroes', {}], costly: ['heroes', down], defeat: ['hollow', {}] },
  c1_e2: { complete: ['heroes', { npcs: { npc_tiso: { hp: 4, max: 8 } } }], costly: ['heroes', { npcs: { npc_tiso: { hp: 3, max: 8 } } }], defeat: ['hollow', {}] },
  c1_e3: { complete: ['heroes', { rescued: 3, ...down }], costly: ['heroes', { rescued: 3, npcs: { m: { hp: 0, max: 4 } } }], partial: ['hollow', { rescued: 2 }], defeat: ['hollow', { rescued: 1 }] },
  c1_e4: { complete: ['heroes', { npcs: { cart: { hp: 6, max: 12 } }, ...down }], partial: ['heroes', { npcs: { cart: { hp: 5, max: 12 } } }], defeat: ['hollow', {}] },
};
const skirmish = (p: BookProgress, grade: Grade = 'complete', b = book) => fight(p, WAYS[p.scene!]![grade]![0], b, WAYS[p.scene!]![grade]![1]);
/** Reads on with these decisions (the first open one in any other scene) up to the camp after the crypt. */
function play(by: Victor, prefer: Record<string, string>, b = book, p = enlist(startBook(b, 7), b), grades: Record<string, Grade> = {}) {
  for (let i = 0; i < 200 && p.phase !== 'camp'; i++) {
    if (p.phase === 'map') p = bookStep(b, p, { type: 'go', to: 'crypt' });
    else if (p.phase === 'mission') p = fight(p, by, b);
    else if (entrance(b, p)) p = skirmish(p, grades[p.scene!], b);
    else {
      const open = p.chosen ? [] : choicesOf(b, p, p.scene!).filter((c) => c.open);
      p = bookStep(b, p, open.length ? { type: 'choose', choice: prefer[p.scene!] ?? open[0]!.id } : { type: 'next' });
    }
  }
  return p;
}
const told = (p: BookProgress) => p.journal.flatMap((j) => (j.kind === 'scene' ? [j.scene] : []));

describe('Chapter I in the campaign book', () => {
  // each plan needs its own day: the formula, the miners or the proof
  const relief = { c1_hub: 'vigil', c1_vigil: 'promise', c1_plan: 'relief' }, seal = { c1_hub: 'mine', c1_plan: 'seal' };
  const truth = { c1_hub: 'tower', c1_lot: 'take', c1_plan: 'truth' }, steel = { c1_plan: 'steel' };
  it.each([
    ['V1', 'heroes', relief, 'c1_won_relief'], ['V2', 'heroes', seal, 'c1_won_seal'], ['V3', 'heroes', truth, 'c1_won_truth'], ['V4', 'heroes', steel, 'c1_won_steel'],
    ['D1', 'hollow', steel, 'c1_streets'], ['D2', 'hollow', relief, 'c1_lost_relief'], ['D3', 'hollow', seal, 'c1_lost_seal'],
  ] as const)('%s: %s', (_, by, prefer, ending) => {
    const p = play(by, prefer);
    expect(told(p)).toContain(ending);
    expect(told(p).at(-1)).toBe(by === 'heroes' ? 'c1_dawn' : 'c1_smoke');
    expect(p.results.crypt).toBe(by);
  });

  it('has no dead end: every decision, in every order, reaches the camp, and every scene is told', () => {
    const read = new Set<string>();
    const cond = (c: Condition): void => { if ('not' in c) cond(c.not); else if ('flag' in c) read.add(c.flag); };
    for (const s of Object.values(book.scenes)) for (const x of [...(s.next ?? []), ...(s.choices ?? [])]) x.when?.forEach(cond);
    const seen = new Set<string>(), scenes = new Set<string>(), ends = new Set<string>(), queue = [enlist(startBook(book, 7))];
    while (queue.length) {
      const p = queue.pop()!, key = [p.phase, p.scene, p.chosen, p.results.crypt, p.reports.crypt?.rounds, p.journal.at(-2)?.kind === 'mission' && p.reports[Object.keys(p.reports).at(-1)!] && gradeOf(p.reports[Object.keys(p.reports).at(-1)!]!), ...p.flags.filter((f) => read.has(f)).sort()].join();
      if (seen.has(key)) continue;
      seen.add(key);
      if (p.scene) { scenes.add(p.scene); expect(pageOf(book, p).beats.length, key).toBeGreaterThan(0); }
      if (p.phase === 'camp') { ends.add(`${p.results.crypt} ${p.flags.find((f) => f.startsWith('plan_'))}`); continue; }
      if (p.phase === 'map') { expect(destinations(book, p).map((x) => x.id)).toEqual(['crypt']); queue.push(bookStep(book, p, { type: 'go', to: 'crypt' })); continue; }
      if (p.phase === 'mission') {
        for (const h of Object.keys(p.party)) expect(bookHealth(p, h).hp, h).toBeGreaterThan(bookHealth(p, h).max / 2); // the road tires the party, it does not decide the fight
        queue.push(fight(p, 'heroes'), fight(p, 'heroes', book, { rounds: 14 }), fight(p, 'hollow'), fight(p, 'hollow', book, { withdrew: true }));
        continue;
      }
      if (entrance(book, p)) {
        for (const g of Object.keys(WAYS[p.scene!]!) as Grade[]) { const q = skirmish(p, g); expect(gradeOf(q.reports[p.scene!]!)).toBe(g); queue.push(q); }
        continue;
      }
      const choices = p.chosen ? [] : choicesOf(book, p, p.scene!), open = choices.filter((c) => c.open);
      if (choices.length) expect(open.length, key).toBeGreaterThan(0);
      if (choices.length) for (const c of open) queue.push(bookStep(book, p, { type: 'choose', choice: c.id }));
      else queue.push(bookStep(book, p, { type: 'next' }));
    }
    expect(Object.keys(ASHES_CHAPTER_1).filter((s) => !scenes.has(s))).toEqual([]);
    expect(Object.keys(ASHES_CHAPTER_1)).toEqual(expect.arrayContaining(['c1_ridge_lost', 'c1_hounds_lost', 'c1_mine_partial', 'c1_mine_lost', 'c1_streets_partial', 'c1_streets_lost']));
    expect([...ends].sort()).toEqual(['heroes', 'hollow'].flatMap((by) => ['relief', 'seal', 'steel', 'truth'].map((plan) => `${by} plan_${plan}`)));
  }, 60_000);

  it('leaves the books saved before it as they were: the bells lead to the map, and the crypt to the camp', () => {
    let p = enlist(startBook({ ...book, prologue: 'prologue_bells' }, 7));
    p = bookStep(book, restoreBook(book, JSON.parse(JSON.stringify(p)))!, { type: 'next' });
    expect(p.phase).toBe('map');
    for (const by of ['heroes', 'hollow'] as const) expect(told(play(by, {}, book, p)).filter((s) => s.startsWith('c1_'))).toEqual([]);
  });

  it('is told by whoever stands in for an absent hero', () => {
    const party: HeroId[] = ['torvald', 'liss', 'vesna', 'aldous'], b = castBook(book, party);
    const p = play('heroes', relief, b, enlist(startBook(book, 7, party), b));
    expect(told(p)).toContain('c1_won_relief');
    const voices = new Set(p.journal.flatMap((j, i) => (j.kind === 'scene' ? pageOf(b, p, i).beats.map((x) => x.who) : [])));
    for (const h of party) expect(voices).toContain(h);
    expect(restoreBook(book, JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('stages every page with what its scene has', () => {
    const staged = Object.entries(book.scenes).filter(([, s]) => s.shots || s.zones || s.find);
    expect(staged.length).toBeGreaterThan(50);
    for (const [id, s] of staged) {
      const beats = [...s.beats, ...(s.choices ?? []).flatMap((c) => c.outcome ?? [])];
      for (const b of beats) if (b.shot !== undefined) expect(s.shots?.[b.shot], `${id}: ${b.text}`).toBeDefined();
      for (const z of Object.keys(s.zones ?? {})) expect(s.choices?.map((c) => c.id), id).toContain(z);
    }
    expect(staged.filter(([, s]) => s.find).map(([id]) => id).sort()).toEqual(['c1_anselmo', 'c1_coffin', 'c1_gate', 'c1_supper', 'c1_tower', 'crypt']);
  });

  it('gives every hero of the roster something of their own to tell', () => {
    const told = new Set(Object.values(book.scenes).flatMap((s) => [...s.beats, ...(s.choices ?? []).flatMap((c) => c.outcome ?? [])]).map((b) => b.id));
    expect(ROSTER.filter((h) => !told.has(`c1_eve.hv_eve.${h}`) && !told.has(`hv_eve.${h}`))).toEqual([]);
  });

  it('lends the Hollow the hand of whoever made the promise, also when it was a stand-in', () => {
    const echo = (b: typeof book) => b.scenes['c1_voice_promise']!.beats.flatMap((x) => (x.who === 'hueco' ? [x.echo] : []));
    const said = (b: typeof book) => b.scenes['c1_vigil']!.choices!.find((c) => c.id === 'promise')!.outcome![0]!.who;
    const other = castBook(book, ['torvald', 'liss', 'vesna', 'aldous']);
    expect(said(other)).not.toBe(said(book));
    for (const b of [book, other]) expect(echo(b)).toEqual(['bastian', said(b)]);
  });

  /** Ids of the lines read on the last telling of a scene. */
  const read = (p: BookProgress, scene: string, b = book) => {
    const page = pageOf(b, p, p.journal.map((j) => (j.kind === 'scene' ? j.scene : '')).lastIndexOf(scene));
    return [...page.beats, ...page.outcome].map((x) => x.id!.replace(scene + '.', ''));
  };

  it('tells each line only to the party and the past it was written for', () => {
    const shown = play('heroes', { ...steel, c1_lead: 'table' }), hidden = play('heroes', { ...steel, c1_lead: 'keep' });
    expect(read(hidden, 'c1_eve')).toEqual(expect.arrayContaining(['03', '04']));
    expect(read(shown, 'c1_eve')).not.toContain('03');
    // a decision brings its own lines, and the personal ones of whoever is at the table
    const eve = read(play('heroes', { ...steel, c1_eve: 'stories' }), 'c1_eve');
    expect(eve.slice(eve.indexOf('stories.1'))).toEqual(['stories.1', 'hv_eve.kael', 'hv_eve.sylra', 'hv_eve.eldric', 'hv_eve.maelis', 'stories.2']);
    // a line about Kael is not handed to whoever plays his part
    const party: HeroId[] = ['torvald', 'liss', 'vesna', 'aldous'], b = castBook(book, party);
    const others = play('heroes', { ...truth, c1_eve: 'stories' }, b, enlist(startBook(book, 7, party), b));
    expect(read(others, 'c1_eve', b).filter((x) => x.startsWith('hv_')).sort()).toEqual(party.map((h) => 'hv_eve.' + h).sort());
    expect(read(others, 'c1_plan', b)).toContain('truth.1b');
    expect(read(play('heroes', truth), 'c1_plan')).toContain('truth.1');
  });

  it('reads a past page as it was told, whatever happened later', () => {
    let p = play('heroes', relief);
    const at = p.journal.flatMap((j, i) => (j.kind === 'scene' ? [i] : [])), pages = at.map((i) => pageOf(book, p, i));
    let q = enlist(startBook(book, 7));
    for (let n = 0; n < at.length; n++) {
      expect(pageOf(book, q).beats, told(p)[n]).toEqual(pages[n]!.beats);
      const opened = q.journal.filter((j) => j.kind === 'scene').length;
      for (let i = 0; i < 9 && q.phase !== 'camp' && q.journal.filter((j) => j.kind === 'scene').length === opened; i++) {
        const c = p.journal.slice(at[n]).find((j) => j.kind === 'decision' && j.scene === q.scene);
        if (q.phase === 'map') q = bookStep(book, q, { type: 'go', to: 'crypt' });
        else if (q.phase === 'mission') q = fight(q, 'heroes');
        else if (entrance(book, q)) q = skirmish(q);
        else if (c?.kind === 'decision' && !q.chosen && choicesOf(book, q, q.scene!).length) {
          q = bookStep(book, q, { type: 'choose', choice: c.choice });
          if (q.chosen) expect(pageOf(book, q)).toEqual(pages[n]); // deciding does not rewrite what was read
        } else q = bookStep(book, q, { type: 'next' });
      }
    }
    expect(q.phase).toBe('camp');
  });

  it('grades the crypt by who is left standing and how long it took', () => {
    const r = { mapId: 'crypt_of_ashes', by: 'heroes' as Victor, rounds: 13, hp: { kael: { hp: 1, max: 12 } } };
    expect(gradeOf(r)).toBe('complete');
    expect(gradeOf({ ...r, rounds: 14 })).toBe('costly');
    expect(gradeOf({ ...r, hp: { kael: { hp: 0, max: 12 } } })).toBe('costly');
    expect(gradeOf({ ...r, by: 'hollow' })).toBe('defeat');
    expect(gradeOf({ ...r, by: 'hollow', withdrew: true })).toBe('retreat');
    expect(gradeOf({ ...r, mapId: 'other', rounds: 40 })).toBe('complete');
  });

  it('brings to the crypt what the day left, and tells the retreat in its own page', () => {
    const inside = (prefer: Record<string, string>, b = book, flags?: string[]) => {
      let p = enlist(startBook(b, 7), b);
      for (let i = 0; i < 200 && p.phase !== 'mission'; i++) {
        if (p.phase === 'map') p = bookStep(b, p, { type: 'go', to: 'crypt' });
        else if (entrance(b, p)) p = skirmish(p, 'complete', b);
        else { const open = p.chosen ? [] : choicesOf(b, p, p.scene!).filter((c) => c.open); p = bookStep(b, p, open.length ? { type: 'choose', choice: prefer[p.scene!] ?? open[0]!.id } : { type: 'next' }); }
      }
      return flags ? { ...p, flags } : p;
    };
    const board = (p: BookProgress) => bookGame(book, bookStep(book, p, { type: 'start', seed: 3 }), {});
    const p = inside(relief), s = board(p);
    expect(s.flags).toMatchObject({ stair: 1, relief: 1 });
    expect(s.units['e1_hollow_guard']!.still).toBe(true);
    expect(board(inside(steel)).flags['relief']).toBeUndefined();
    const scouted = board({ ...p, flags: [...p.flags.filter((f) => f !== 'plan_relief'), 'plan_steel', 'stair_scouted', 'rope_answered'] });
    expect([scouted.scouted, scouted.flags['bell']]).toEqual([['hall'], 1]);
    const old = board({ ...p, flags: [] }); // saved before Chapter I: the crypt of always
    expect([old.flags['stair'], old.scouted, old.units['e1_hollow_guard']!.still]).toEqual([undefined, undefined, undefined]);

    const q = fight(p, 'hollow', book, { withdrew: true });
    expect([q.scene, q.results.crypt, q.xp.kael]).toEqual(['c1_retreat', 'hollow', 1]);
    expect(q.purse.gold).toBe(p.purse.gold); // no prize
    expect(told(q)).not.toContain('crypt_lost');
    expect(restoreBook(book, JSON.parse(JSON.stringify(q)))).toEqual(q);
    expect(() => fight(p, 'heroes', book, { withdrew: true })).toThrow();
  });

  it('opens the books saved while some scenes were still told twice', () => {
    const p = play('heroes', { ...steel, c1_hub: 'tower', c1_tower: 'cut' }), was = JSON.parse(JSON.stringify(p).replaceAll('"c1_anselmo"', '"c1_anselmo_rope_cut"'));
    expect(told(was)).toContain('c1_anselmo_rope_cut');
    expect(restoreBook(book, was)).toEqual(p);
  });

  describe('skirmishes', () => {
    /** The book open at the page before a skirmish, with whatever was done before. */
    const before = (scene: string, more: Partial<BookProgress> = {}): BookProgress => {
      const p = startBook(book, 7);
      return { ...p, scene, journal: [...p.journal, { kind: 'scene', scene }], ...more };
    };
    const next = (p: BookProgress) => bookStep(book, p, { type: 'next' });

    it('are fought where the story is, with no class, and give nothing but the story', () => {
      const p = before('c1_e1', { wounds: { kael: 2 } });
      expect(entrance(book, p)!.id).toBe('c1_e1');
      expect(() => next(p)).toThrow();
      expect(() => bookStep(book, p, { type: 'retreat' })).toThrow();
      const run = bookStep(book, p, { type: 'start', seed: 5 }), s = bookGame(book, run, {});
      expect(s.mapId).toBe('c1_e1');
      expect(s.units.kael!.hp).toBe(s.units.kael!.maxHp - 2);
      const q = skirmish(p);
      expect([q.phase, q.scene, q.run]).toEqual(['prologue', 'c1_ridge_won', undefined]);
      expect([q.xp, q.purse, q.hollow, q.wounds, q.market]).toEqual([p.xp, p.purse, p.hollow, {}, undefined]);
      expect(entrance(book, q)).toBeUndefined();
      expect(next(q).scene).toBe('c1_gate');
      expect(() => fight(q, 'heroes')).toThrow(); // it cannot be fought twice
      for (const at of [p, q]) expect(destinations(book, at).map((x) => x.id)).toEqual(['crypt']);
      expect(restoreBook(book, JSON.parse(JSON.stringify(run)))).toEqual(run);
    });

    it('leave their mark by how they went, and the page says so', () => {
      const costly = skirmish(before('c1_e2'), 'costly');
      expect(Object.values(costly.wounds)).toEqual([2]);
      expect(pageOf(book, costly).left).toEqual([{ type: 'wound', hero: 'random', n: 2 }]);
      const elias = skirmish(before('c1_e3'), 'costly');
      expect(elias.flags).toContain('elias_dead');
      expect(pageOf(book, elias).beats.map((b) => b.id)).toEqual(expect.arrayContaining(['c1_mine_full.01b', 'c1_mine_full.02b']));
      expect(pageOf(book, skirmish(before('c1_e3'))).beats.map((b) => b.id)).not.toContain('c1_mine_full.01b');
      expect(skirmish(before('c1_e3')).purse.gold).toBe(75); // the scene pays, not each miner
      expect(skirmish(before('c1_e4')).purse.gold).toBe(50);
    });

    it('keep the phase they were in: after the crypt, the smoke still leads to the camp', () => {
      const p = play('hollow', { c1_plan: 'steel' }, book, undefined, { c1_e4: 'defeat' });
      expect(told(p)).toEqual(expect.arrayContaining(['c1_streets', 'c1_e4', 'c1_streets_lost', 'c1_smoke']));
      expect([p.phase, p.xp.kael]).toEqual(['camp', 1]);
    });

    it('carry what was done before to the board', () => {
      const open = (scene: string, flags: string[]) => bookGame(book, bookStep(book, before(scene, { flags }), { type: 'start', seed: 5 }), {});
      expect(open('c1_e2', ['market_saved']).flags).toMatchObject({ shut: 2 });
      expect(open('c1_e2', ['streets_saved', 'hounds_thinned']).flags).toMatchObject({ shut: 1, calm: 1 });
      expect(open('c1_e4', []).clock!.limit).toBe(13);
      const guards = (flags: string[]) => Object.values(open('c1_e4', flags).units).filter((u) => u.defId === 'hollow_guard').length;
      expect([guards([]), guards(['crypt_retreat'])]).toEqual([5, 3]); // whoever left the crypt in time meets fewer of them
      for (const f of [['streets_saved'], ['town_knows'], ['streets_saved', 'town_knows']]) expect(open('c1_e4', f).clock!.limit).toBe(15);
    });
  });

  describe('merchants', () => {
    const at = (scene: string, more: Partial<BookProgress> = {}): BookProgress => {
      const p = startBook(book, 7);
      return { ...p, scene, journal: [...p.journal, { kind: 'scene', scene }], purse: { gold: 200, xp: 0 }, ...more };
    };
    const step = (p: BookProgress, ...as: BookAction[]) => as.reduce((q, a) => bookStep(book, q, a), p);

    it('sell what their sheet says, by what was done before', () => {
      expect(shopAt(book, at('c1_market'))!.wares).toEqual(['healing_potion', 'healing_potion', 'antidote', 'reinforced_shield']);
      expect(shopAt(book, at('c1_market', { flags: ['market_saved'] }))!.wares.slice(4)).toEqual(['iron_sword', 'prayer_beads']);
      expect(shopAt(book, at('c1_gate'))).toBeUndefined();
      // Oda and Candela sell once the page is decided
      expect(shopAt(book, at('c1_oda'))).toBeUndefined();
      expect(shopAt(book, step(at('c1_oda'), { type: 'choose', choice: 'ask' }))!.wares).toEqual(['healing_potion', 'antidote', 'ward_charm']);
      expect(shopAt(book, step(at('c1_oda'), { type: 'choose', choice: 'help' }))!.wares).toEqual(['antidote', 'ward_charm']);
      expect(shopAt(book, step(at('c1_vigil'), { type: 'choose', choice: 'promise' }))!.wares).toEqual(['antidote', 'antidote']);
      expect(shopAt(book, step(at('c1_vigil'), { type: 'choose', choice: 'refuse' }))).toBeUndefined();
      for (const s of Object.values(book.shops!)) { expect(book.characters[s.keeper]).toBeDefined(); for (const x of s.stock) expect(ITEMS[x.item]!.market).toBe(1); }
    });

    it('spend the common purse, run out, and remember it in the save', () => {
      const buy = { type: 'buy', item: 'healing_potion', hero: 'kael' } as const;
      const p = step(at('c1_market'), buy, buy);
      expect([p.purse.gold, p.party.kael!.inventory.filter((i) => i === 'healing_potion').length]).toEqual([100, 3]);
      expect(() => step(p, buy)).toThrow(/puesto/);
      expect(() => step(p, { ...buy, item: 'reinforced_shield' })).toThrow(/oro/);
      expect(() => step(p, { ...buy, item: 'iron_sword' })).toThrow(/puesto/);
      expect(restoreBook(book, JSON.parse(JSON.stringify(p)))).toEqual(p);
      expect(restoreBook(book, JSON.parse(JSON.stringify({ ...p, bought: { nobody: [] } })))).toBeNull();
      expect(step(p, { type: 'next' }).scene).toBe('c1_eve');
      expect(() => step(at('c1_gate'), buy)).toThrow(/puesto/);
      expect(() => step(at('c1_gate'), { type: 'sell', hero: 'kael', item: 'healing_potion' })).toThrow();
    });

    it('buy no gear that choosing a class would give back, and the class keeps what was bought', () => {
      let p = at('c1_market');
      expect(() => step(p, { type: 'sell', hero: 'kael', item: 'guard_blade' })).toThrow(/especialización/);
      p = step(p, { type: 'sell', hero: 'kael', item: 'healing_potion' }, { type: 'buy', item: 'reinforced_shield', hero: 'kael' }, { type: 'equip', hero: 'kael', item: 'reinforced_shield' });
      expect(p.purse.gold).toBe(75);
      p = step(p, { type: 'class', hero: 'kael', cls: 'bastion' });
      expect(p.party.kael!.equipment).toEqual({ weapon: 'guard_blade', offhand: 'reinforced_shield' });
      expect(p.party.kael!.inventory).toEqual(['guard_shield']); // and the potion sold does not come back
      p = step(p, { type: 'class', hero: 'kael', cls: 'breaker' });
      expect([p.party.kael!.equipment, p.party.kael!.inventory]).toEqual([{ weapon: 'twin_axe' }, ['reinforced_shield']]); // the axe takes both hands; the shield goes to the pack
    });

    it('the Act I market lays out three cards where the streets were lost', () => {
      for (const [flags, n] of [[[], 5], [['streets_lost'], 3]] as const) {
        const camp = { ...at('c1_dawn', { flags: [...flags], events: book.events.map((e) => e.id) }), phase: 'camp' as const, scene: undefined };
        const p = step(camp, { type: 'next' });
        expect([p.phase, p.market!.shown.length, p.market!.shown.length + p.market!.deck.length]).toEqual(['shop', n, marketDeck(1).length]);
      }
    });
  });
});
