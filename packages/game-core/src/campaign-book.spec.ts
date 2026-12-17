import { describe, expect, it } from 'vitest';
import { ASHES_BOOK as book, bookStep, destinations, routeTo, startBook, type BookProgress, type Victor } from './index';

const ids = (p: BookProgress) => destinations(book, p).map((x) => x.id).sort();
const turnPages = (p: BookProgress) => { while (p.phase === 'travel') p = bookStep(book, p, { type: 'next' }); return p; };
/** Travel to a mission, play it and come back through camp and shop. */
function play(p: BookProgress, to: string, by: Victor): BookProgress {
  p = turnPages(bookStep(book, p, { type: 'go', to }));
  expect(p.phase).toBe('mission');
  p = bookStep(book, p, { type: 'resolve', by });
  if (p.phase === 'end') return p;
  expect(p.phase).toBe('camp');
  p = bookStep(book, p, { type: 'next' });
  expect(p.phase).toBe('shop');
  return bookStep(book, p, { type: 'next' });
}

describe('campaign book', () => {
  it('every place and route is consistent', () => {
    const placeIds = new Set(book.places.map((x) => x.id));
    expect(placeIds.size).toBe(book.places.length);
    for (const r of book.routes) expect(placeIds.has(r.to)).toBe(true);
    for (const x of book.places) for (const q of x.requires ?? []) for (const m of q.of) expect(placeIds.has(m)).toBe(true);
  });

  it('opens on the prologue and only the crypt is reachable at first', () => {
    let p = startBook(book, 7);
    expect(p.phase).toBe('prologue');
    expect(() => bookStep(book, p, { type: 'go', to: 'crypt' })).toThrow();
    p = bookStep(book, p, { type: 'next' });
    expect(ids(p)).toEqual(['crypt']);
    expect(() => bookStep(book, p, { type: 'go', to: 'i1' })).toThrow();
  });

  it('walks a route stop by stop, drawing an incident per icon and none for milestone scenes', () => {
    let p = play(bookStep(book, startBook(book, 7), { type: 'next' }), 'crypt', 'heroes');
    expect(ids(p)).toEqual(['i1', 'i2', 'i3']);
    p = bookStep(book, p, { type: 'go', to: 'i1' });
    const stops = routeTo(book, 'i1').stops;
    expect(p.drawn).toHaveLength(stops.length);
    stops.forEach((s, i) => expect(p.drawn[i] === '').toBe('scene' in s));
    expect(bookStep(book, startBook(book, 7), { type: 'next' })).toEqual(bookStep(book, startBook(book, 7), { type: 'next' })); // deterministic
  });

  it('branches Act II and the interlude on who won, and ends on the finale', () => {
    let p = play(bookStep(book, startBook(book, 3), { type: 'next' }), 'crypt', 'heroes');
    p = play(p, 'i1', 'heroes');
    p = play(p, 'i2', 'hollow');
    expect(ids(p)).toEqual(['i3']); // the interlude waits for the whole act
    p = play(p, 'i3', 'hollow');
    expect(ids(p)).toEqual(['intB']);
    p = play(p, 'intB', 'heroes');
    expect(ids(p)).toEqual(['ii1a', 'ii2b', 'ii3b']);
    p = play(p, 'ii1a', 'heroes');
    p = play(p, 'ii2b', 'heroes');
    expect(ids(p)).toEqual(['ii3b']); // the finale waits for the whole act
    p = play(p, 'ii3b', 'hollow');
    expect(ids(p)).toEqual(['finA']);
    p = play(p, 'finA', 'heroes');
    expect(p.phase).toBe('end');
  });
});
