import { describe, expect, it } from 'vitest';
import { ServerClock } from './server-clock';

describe('server clock', () => {
  it('knows nothing until the server answers', () => expect(new ServerClock().here(5000)).toBeNull());

  it('puts a moment of the server on this page, whatever each clock says', () => {
    const c = new ServerClock();
    expect(c.heard(100, 140, 1_000_020)).toBe(40);
    expect(c.here(1_000_500)).toBe(600); // the server is 999 900 ahead
  });

  it('two pages agree on when something began although one of them read every other answer late', () => {
    const quick = new ServerClock(), busy = new ServerClock(), server = (page: number) => page + 70_000;
    for (let t = 0; t < 10; t++) {
      quick.heard(t * 2000, t * 2000 + 30, server(t * 2000 + 15));
      busy.heard(t * 2000, t * 2000 + (t === 3 ? 34 : 900), server(t * 2000 + 15)); // the answer waits until the page is free
    }
    const began = server(21_000);
    expect(quick.here(began)).toBe(21_000);
    expect(Math.abs(busy.here(began)! - 21_000)).toBeLessThan(5);
  });

  it('forgets old answers: a clock put right in the middle of a game is noticed', () => {
    const c = new ServerClock();
    c.heard(0, 1, 500);
    for (let t = 1; t <= 60; t++) c.heard(t * 2000, t * 2000 + 20, t * 2000 + 10);
    expect(c.here(50_000)).toBe(50_000);
  });
});
