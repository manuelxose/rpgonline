import { describe, expect, it } from 'vitest';
import { ASHES_CHAPTER_1 } from './content/ashes-chapter-1';
import {
  ASHES_BOOK as book, bookHealth, bookStep, castBook, choicesOf, classesOf, destinations, restoreBook, sceneOf, startBook,
  type BookProgress, type Condition, type HeroId, type Victor,
} from './index';

const enlist = (p: BookProgress, b = book) => Object.keys(p.party).reduce((x, hero) => bookStep(b, x, { type: 'class', hero, cls: classesOf(hero)[0]!.id }), p);
/** SIMULATED outcome of the crypt. */
const crypt = (p: BookProgress, by: Victor, b = book) => {
  const run = bookStep(b, p, { type: 'start', seed: 1 });
  return bookStep(b, run, { type: 'resolve', report: { seed: 1, mapId: 'crypt_of_ashes', by, rounds: 9, kills: 7, party: run.party, hp: {} } });
};
/** Reads on with these decisions (the first open one in any other scene) up to the camp after the crypt. */
function play(by: Victor, prefer: Record<string, string>, b = book, p = enlist(startBook(b, 7), b)) {
  for (let i = 0; i < 200 && p.phase !== 'camp'; i++) {
    if (p.phase === 'map') p = bookStep(b, p, { type: 'go', to: 'crypt' });
    else if (p.phase === 'mission') p = crypt(p, by, b);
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
    expect(told(p).some((s) => s === ending || s.startsWith(ending + '_'))).toBe(true);
    expect(told(p).at(-1)).toBe(by === 'heroes' ? 'c1_dawn' : 'c1_smoke');
    expect(p.results).toEqual({ crypt: by });
  });

  it('has no dead end: every decision, in every order, reaches the camp, and every scene is told', () => {
    const read = new Set<string>();
    const cond = (c: Condition): void => { if ('not' in c) cond(c.not); else if ('flag' in c) read.add(c.flag); };
    for (const s of Object.values(book.scenes)) for (const x of [...(s.next ?? []), ...(s.choices ?? [])]) x.when?.forEach(cond);
    const seen = new Set<string>(), scenes = new Set<string>(), ends = new Set<string>(), queue = [enlist(startBook(book, 7))];
    while (queue.length) {
      const p = queue.pop()!, key = [p.phase, p.scene, p.chosen, p.results.crypt, ...p.flags.filter((f) => read.has(f)).sort()].join();
      if (seen.has(key)) continue;
      seen.add(key);
      if (p.scene) scenes.add(p.scene);
      if (p.phase === 'camp') { ends.add(`${p.results.crypt} ${p.flags.find((f) => f.startsWith('plan_'))}`); continue; }
      if (p.phase === 'map') { expect(destinations(book, p).map((x) => x.id)).toEqual(['crypt']); queue.push(bookStep(book, p, { type: 'go', to: 'crypt' })); continue; }
      if (p.phase === 'mission') {
        for (const h of Object.keys(p.party)) expect(bookHealth(p, h).hp, h).toBeGreaterThan(bookHealth(p, h).max / 2); // the road tires the party, it does not decide the fight
        queue.push(crypt(p, 'heroes'), crypt(p, 'hollow'));
        continue;
      }
      const choices = p.chosen ? [] : choicesOf(book, p, p.scene!), open = choices.filter((c) => c.open);
      if (choices.length) expect(open.length, key).toBeGreaterThan(0);
      if (choices.length) for (const c of open) queue.push(bookStep(book, p, { type: 'choose', choice: c.id }));
      else queue.push(bookStep(book, p, { type: 'next' }));
    }
    expect(Object.keys(ASHES_CHAPTER_1).filter((s) => !scenes.has(s))).toEqual([]);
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
    const voices = new Set(told(p).flatMap((s) => sceneOf(b, s).beats.map((x) => x.who)));
    for (const h of party) expect(voices).toContain(h);
    expect(restoreBook(book, JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
});
