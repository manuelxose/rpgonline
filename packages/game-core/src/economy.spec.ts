// The campaign's purse, market, chests and relics between missions (docs/OBJETOS.md): nothing paid twice, nothing out of nowhere.
import { describe, expect, it } from 'vitest';
import {
  ASHES_BOOK, ITEMS, MISSION_ONLY, actOf, badRun, bookGame, bookStep, choicesOf, classesOf, entrance, marketDeck, missionReport, relicOwner, resaleOf, restoreBook, startBook, suits, withSettings,
  type BookProgress, type CampaignBook, type MissionReport, type Victor,
} from './index';

const book: CampaignBook = ASHES_BOOK;
const goods = (p: BookProgress) => Object.values(p.party).flatMap((h) => [...h.inventory, ...Object.values(h.equipment)]) as string[];
const report = (p: BookProgress, by: Victor, b: CampaignBook, more: Partial<MissionReport> = {}): MissionReport => ({ seed: p.run!.seed, mapId: entrance(b, p)!.mapId!, by, rounds: 9, kills: 7, party: p.party, hp: {}, ...more });
/** Turns pages, winning the skirmishes met on the way, until `until`. */
function read(p: BookProgress, until: (p: BookProgress) => boolean, b = book) {
  for (let i = 0; i < 120 && !until(p); i++) {
    if (entrance(b, p)?.kind === 'skirmish') { p = bookStep(b, p, { type: 'start', seed: p.rev }); p = bookStep(b, p, { type: 'resolve', report: report(p, 'heroes', b) }); continue; }
    const open = p.scene && !p.chosen ? choicesOf(b, p, p.scene).filter((c) => c.open) : [];
    p = bookStep(b, p, open.length ? { type: 'choose', choice: open[0]!.id } : { type: 'next' });
  }
  return p;
}
const start = (seed = 7, b = book) => {
  const p = read(startBook({ ...b, prologue: 'prologue_bells' }, seed), (x) => x.phase === 'map', b);
  return Object.keys(p.party).reduce((x, hero) => bookStep(b, x, { type: 'class', hero, cls: classesOf(hero)[0]!.id }), p);
};
const enter = (p: BookProgress, to: string, b = book) => { p = read(bookStep(b, p, { type: 'go', to }), (x) => x.phase === 'mission', b); return bookStep(b, p, { type: 'start', seed: 100 + p.rev }); };
/** Goes to a mission, ends it as told and walks on to the market, or to the map. */
function play(p: BookProgress, to: string, by: Victor, more: Partial<MissionReport> = {}, stop: 'shop' | 'map' = 'map', b = book) {
  p = enter(p, to, b);
  return read(bookStep(b, p, { type: 'resolve', report: report(p, by, b, more) }), (x) => x.phase === stop || x.phase === 'end', b);
}

describe('the market', () => {
  const at = (gold = 0, seed = 7, b = book) => { const p = play(start(seed, b), 'crypt', 'heroes', {}, 'shop', b); p.purse.gold += gold; return p; };

  it('is dealt from the campaign seed: reading the save again changes nothing', () => {
    const p = at();
    expect(restoreBook(book, JSON.parse(JSON.stringify(p)))!.market).toEqual(p.market);
    expect(at().market).toEqual(p.market);
    expect(at(0, 8).market).not.toEqual(p.market);
  });
  it('has something for every hero, one of them within the purse, and no more rare cards than it may', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const p = at(0, seed), shown = p.market!.shown;
      expect(shown.length, `seed ${seed}`).toBe(5);
      expect(shown.every((i) => ITEMS[i]!.market === 1)).toBe(true);
      for (const h of Object.keys(p.party)) expect(shown.some((i) => suits(p, h, i)), `seed ${seed} ${h}`).toBe(true);
      expect(shown.some((i) => ITEMS[i]!.price! <= p.purse.gold), `seed ${seed}`).toBe(true);
      expect(shown.filter((i) => ITEMS[i]!.rarity === 'rare').length).toBeLessThanOrEqual(1);
    }
  });
  it('sells units: two copies are two sales, and the last one goes to whoever asked first', () => {
    const p = at(1000), id = p.market!.shown[0]!;
    p.market!.shown = [id, id];
    const one = bookStep(book, p, { type: 'buy', item: id, hero: 'kael' }, p.rev);
    expect(one.market!.shown).toEqual([id]);
    // two players press at once on the same page: one sale, one refusal, one payment
    const first = bookStep(book, one, { type: 'buy', item: id, hero: 'sylra' }, one.rev);
    expect(() => bookStep(book, first, { type: 'buy', item: id, hero: 'eldric' }, one.rev)).toThrow(/ya ha pasado/);
    expect(() => bookStep(book, first, { type: 'buy', item: id, hero: 'eldric' })).toThrow(/puesto/);
    expect(p.purse.gold - first.purse.gold).toBe(2 * ITEMS[id]!.price!);
  });
  it('refuses what cannot be paid and what belongs to another act, and changes nothing', () => {
    const p = at(), before = JSON.stringify(p);
    p.purse.gold = 0;
    expect(() => bookStep(book, p, { type: 'buy', item: p.market!.shown[0]!, hero: 'kael' })).toThrow(/oro/);
    expect(() => bookStep(book, p, { type: 'buy', item: marketDeck(2)[0]!, hero: 'kael' })).toThrow(/puesto/);
    p.purse.gold = (JSON.parse(before) as BookProgress).purse.gold;
    expect(JSON.stringify(p)).toBe(before);
  });
  it('never pays more for a card than it cost: buying and selling back always loses', () => {
    for (const id of [...new Set([...marketDeck(1), ...marketDeck(2)])]) expect(resaleOf(id), id).toBeLessThanOrEqual(ITEMS[id]!.price! / 2);
    const p = at(1000), id = p.market!.shown[0]!, copies = [...p.market!.deck, ...p.market!.shown, ...goods(p)].filter((i) => i === id).length;
    const back = bookStep(book, bookStep(book, p, { type: 'buy', item: id, hero: 'kael' }), { type: 'sell', hero: 'kael', item: id });
    expect(back.purse.gold).toBe(p.purse.gold - ITEMS[id]!.price! + resaleOf(id));
    expect([...back.market!.deck, ...back.market!.shown, ...goods(back)].filter((i) => i === id)).toHaveLength(copies);
    expect(back.ledger!.slice(-2).map((t) => [t.kind, t.gold[1] - t.gold[0]])).toEqual([['buy', -ITEMS[id]!.price!], ['sell', resaleOf(id)]]);
  });
  it('has one copy fewer of what a chest gave, whether it was laid out or its act had not opened', () => {
    const p = enter(read(at(), (x) => x.phase === 'map'), 'i1'), seen = p.market!.shown.find((i) => !marketDeck(1).some((x, k, l) => x === i && l.indexOf(x) !== k))!, late = marketDeck(2).find((i) => ITEMS[i]!.slot && marketDeck(2).filter((x) => x === i).length === 1)!;
    const party = structuredClone(p.party);
    party['kael']!.inventory.push(seen, late);
    let q = bookStep(book, p, { type: 'resolve', report: report(p, 'heroes', book, { party }) });
    expect([...q.market!.shown, ...q.market!.deck]).not.toContain(seen);
    q = ['i2', 'i3', 'intA', 'ii1a'].reduce((x, to) => play(x, to, 'heroes'), read(q, (x) => x.phase === 'map'));
    expect(q.market!.act).toBe(2);
    expect([...q.market!.shown, ...q.market!.deck]).not.toContain(late);
  });
  it('class gear is paid for once: what was sold does not come back with the next mission', () => {
    const p = at(), item = p.party['kael']!.equipment.offhand!;
    const q = enter(read(bookStep(book, p, { type: 'sell', hero: 'kael', item }), (x) => x.phase === 'map'), 'i1');
    const u = bookGame(book, q, {}).units['kael']!;
    expect([item, ...Object.values(u.equipment), ...u.inventory].filter((i) => i === item)).toHaveLength(1);
    expect(Object.values(bookGame(book, enter(read(p, (x) => x.phase === 'map'), 'i1'), {}).units['kael']!.equipment)).toContain(item);
  });
  it('follows the rules the editor sets', () => {
    const b = withSettings(book, { schemaVersion: 1, market: { 1: { extra: 3, reserve: ['split_coin'], stock: { iron_sword: 0, tracker_chalk: 6 }, keep: true } } });
    const p = at(0, 7, b), all = [...p.market!.deck, ...p.market!.shown];
    expect([p.market!.shown.length, p.market!.shown[0], all.includes('iron_sword'), all.filter((i) => i === 'tracker_chalk').length]).toEqual([7, 'split_coin', false, 6]);
  });
  it('a hero without what a card asks for can carry it but not wear it', () => {
    const p = at(1000), heavy = Object.values(ITEMS).find((i) => (i.needs?.strength ?? 0) >= 4 && i.slot)!;
    p.party['eldric']!.inventory.push(heavy.id);
    expect(() => bookStep(book, p, { type: 'equip', hero: 'eldric', item: heavy.id })).toThrow(/no cumple/);
  });
});

describe('what a mission pays', () => {
  it('is paid once: gold found, the prize and the market copy a chest gave', () => {
    const p = enter(start(), 'crypt'), party = structuredClone(p.party);
    party['kael']!.inventory.push('hedge_bow');
    const r = report(p, 'heroes', book, { party, gold: 45, loot: ['healing_potion'] });
    const done = bookStep(book, p, { type: 'resolve', report: r });
    expect(done.purse.gold).toBe(p.purse.gold + 45 + ITEMS['healing_potion']!.gold! + 100); // and 25 per hero from the Crypt
    expect(done.ledger!.at(-1)).toMatchObject({ id: `crypt#${r.seed}`, kind: 'mission', by: 'heroes', gold: [p.purse.gold, done.purse.gold], items: ['hedge_bow'] });
    expect(() => bookStep(book, done, { type: 'resolve', report: r })).toThrow();
    // even if somebody put the finished run back in the save
    expect(() => bookStep(book, { ...done, results: p.results, phase: p.phase, target: p.target, scene: p.scene, run: p.run }, { type: 'resolve', report: r })).toThrow(/ya se cobró/);
  });
  it('what a mission lent stays there, and never opens the exit of the next one', () => {
    const p = enter(start(), 'crypt'), s = bookGame(book, p, {});
    s.phase = 'defeat';
    for (const u of Object.values(s.units)) if (u.side === 'hero') u.inventory.push(...MISSION_ONLY);
    expect(Object.values(missionReport(s)!.party).flatMap((h) => h.inventory).filter((i) => MISSION_ONLY.includes(i))).toEqual([]);
    p.party['kael']!.inventory.push('vein_map'); // a book saved before
    expect(restoreBook(book, p)!.party['kael']!.inventory).not.toContain('vein_map');
  });
  it('refuses made up gold and bags', () => {
    const p = enter(start(), 'crypt');
    for (const more of [{ gold: -5 }, { gold: 1e6 }, { gold: 1.5 }, { bags: { chest_act1: [99] } }, { bags: { nope: [1] } }]) expect(() => bookStep(book, p, { type: 'resolve', report: report(p, 'heroes', book, more as Partial<MissionReport>) }), JSON.stringify(more)).toThrow(/no es válido/);
  });
  it("the act's chests go on from where the last mission left them, and start afresh in Act II", () => {
    const left = [2, 2, 1, 1, 0, 1, 1, 1, 1, 1];
    const p = play(start(), 'crypt', 'heroes', { bags: { chest_act1: left, chest_wilds: [0, 1, 1, 2, 1, 1, 1, 1] } });
    expect(p.bags).toEqual({ chest_act1: left }); // the woodland caches are full again each mission
    expect(bookGame(book, enter(p, 'i1'), {}).bags).toEqual({ chest_act1: left });
    const two = ['i1', 'i2', 'i3', 'intA'].reduce((q, to) => play(q, to, 'heroes'), p);
    expect([actOf(book, two), bookGame(book, enter(two, 'ii1a'), {}).bags]).toEqual([2, undefined]);
  });
});

describe('relics', () => {
  const one = (by: Victor, seed = 7) => play(start(seed), 'crypt', by);
  it('have one owner: the winner of the place, once, and it is written down', () => {
    for (const by of ['heroes', 'hollow'] as const) {
      const p = play(one('heroes'), 'i1', by), id = by === 'heroes' ? 'last_flame_hammer' : 'anvil_chain';
      expect(relicOwner(p, id)).toBe(by);
      expect(p.ledger!.at(-1)!.relics).toEqual([{ id, to: by }]);
    }
  });
  it('a list gives one by chance from the campaign seed, never one that has an owner', () => {
    const got = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) { const p = play(one('heroes', seed), 'i3', 'hollow'); expect(p.hollow!.relics).toHaveLength(1); got.add(p.hollow!.relics![0]!); }
    expect(got.size).toBe(5);
    const p = one('heroes');
    p.party['kael']!.inventory.push('first_watch_brazier', 'she_wolf_collar', 'lost_north_compass', 'two_shores_chalice');
    expect(play(p, 'i3', 'hollow').hollow!.relics).toEqual(['black_snow_globe']);
  });
  it('the Hollow takes them to the board, bears them and leaves word of what it did', () => {
    let p = play(one('hollow'), 'i1', 'hollow');
    const g = bookGame(book, enter(p, 'i2'), {});
    const bearer = Object.values(g.units).find((u) => u.relic === 'anvil_chain')!;
    expect(bearer.side).toBe('enemy');
    expect(g.arsenal!.brought).toEqual({ anvil_chain: { by: bearer.defId, used: 0 } });
    g.phase = 'defeat';
    expect(missionReport(g)!.arsenal).toEqual({ anvil_chain: { by: bearer.defId, used: 0 } });
    p = one('hollow');
    expect(badRun(book, p)).toBe(1);
    expect(badRun(book, play(p, 'i1', 'heroes'))).toBe(0);
  });
  it('can be won back where the story lets it, when the bearer falls', () => {
    let p = ['i1', 'i2', 'i3'].reduce((q, to) => play(q, to, to === 'i1' ? 'hollow' : 'heroes'), one('heroes'));
    p = play(play(p, 'intA', 'heroes'), 'ii3a', 'heroes', { arsenal: { anvil_chain: { by: 'brannoc', used: 2, lost: true } } });
    expect([relicOwner(p, 'anvil_chain'), relicOwner(p, 'watcher_eye'), p.hollow!.relics]).toEqual(['heroes', 'heroes', []]);
    expect(p.ledger!.find((t) => t.place === 'ii3a')!.relics).toEqual([{ id: 'anvil_chain', to: 'heroes', from: 'hollow' }, { id: 'watcher_eye', to: 'heroes' }]);
  });
});

describe('older saves', () => {
  it('open with the new cards in their deck, everything they had, and can be opened again', () => {
    const p = play(start(), 'crypt', 'heroes', {}, 'shop');
    const old = JSON.parse(JSON.stringify(p)) as BookProgress;
    delete old.ledger; delete old.bags;
    old.market = { act: 1, deck: ['iron_sword', 'ward_charm', 'prayer_beads'], shown: ['enchanted_bow', 'arcane_ring'] };
    old.party['kael']!.equipment.trinket = 'choir_lamp';
    const back = restoreBook(book, structuredClone(old))!;
    expect([back.market!.shown, back.party, back.purse]).toEqual([['enchanted_bow', 'arcane_ring'], old.party, old.purse]);
    expect(new Set(back.market!.deck).size).toBeGreaterThan(60);
    expect(restoreBook(book, JSON.parse(JSON.stringify(back)))).toEqual(back);
  });
  it('are refused whole when they name what does not exist', () => {
    const p = play(start(), 'crypt', 'heroes', {}, 'shop');
    p.market!.shown.push('no_such_thing');
    expect(restoreBook(book, p)).toBeNull();
  });
});
