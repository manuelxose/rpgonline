import { describe, expect, it } from 'vitest';
import { ASHES_BOOK as book, castBook, placeOf } from '@aoth/game-core';
import { H, W, along, length, path, road } from './geometry';
import { roadOf } from './world';

describe('campaign map geometry', () => {
  it('every road starts in the hub, ends at its place and stays on the map', () => {
    const hub = placeOf(book, book.hub);
    for (const r of book.routes) {
      const pts = road(book, r), to = placeOf(book, r.to);
      expect(along(pts, 0)).toEqual({ x: hub.x * W, y: hub.y * H });
      expect(along(pts, 1).x).toBeCloseTo(to.x * W);
      expect(along(pts, 1).y).toBeCloseTo(to.y * H);
      for (const p of pts) { expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(W); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(H); }
    }
  });
  it('a party with stand-ins, which reads a copy of the book, has the same roads', () => {
    const cast = castBook(book, ['eldric', 'maelis', 'sabeth', 'jarek']);
    expect(cast).not.toBe(book);
    for (const [i, r] of cast.routes.entries()) expect(roadOf(r)).toEqual(road(book, book.routes[i]));
  });
  it('advances by distance, not by waypoint', () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 110, y: 0 }];
    expect(length(pts)).toBe(110);
    expect(along(pts, .5)).toEqual({ x: 55, y: 0 });
    expect(path(pts, .5)).toBe('M0.0 0.0L10.0 0.0L55.0 0.0');
  });
});
