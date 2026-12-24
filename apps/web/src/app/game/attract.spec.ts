import { beforeEach, describe, expect, it } from 'vitest';
import { applyCommand, createEpicGame, HERO_IDS, type GameCommand, type GameState } from '@aoth/game-core';
import { AttractMode, type AttractTable } from './attract';

let t: number, s: GameState, sent: GameCommand[], busyUntil: number, engaged: boolean, mayResume: boolean, deaf: boolean, restarts: number, recovered: number, mode: AttractMode;
const table: AttractTable = {
  latest: () => s, shown: () => s, busy: () => t < busyUntil, engaged: () => engaged, mayResume: () => mayResume, now: () => t,
  restart: () => { restarts++; }, recover: () => { recovered++; busyUntil = 0; },
  send: (c) => { sent.push(c); if (deaf) return; const r = applyCommand(s, 'p', c); if (r.ok) { s = r.state; busyUntil = t + 900; } },
};
const run = (ms: number) => { for (const end = t + ms; t < end; t += 200) mode.tick(); };

beforeEach(() => {
  t = 1000; sent = []; busyUntil = 0; engaged = deaf = false; mayResume = true; restarts = recovered = 0;
  s = createEpicGame('basic', { seed: 21, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p'])), mapId: 'root_gully', heroes: HERO_IDS });
  mode = new AttractMode(table, 21);
});

describe('attract mode', () => {
  it('starts alone and gives one order at a time, never while the last one is still on the table', () => {
    run(20_000);
    expect(sent.length).toBeGreaterThan(8);
    expect(sent.every((c) => c.type !== 'debug')).toBe(true);
    const n = sent.length; busyUntil = t + 5000; run(4800);
    expect(sent.length).toBe(n);
  });

  it('hands over at the first touch without giving another order, and goes on after fifteen quiet seconds', () => {
    run(6000);
    const n = sent.length, before = JSON.stringify(s);
    expect(mode.touch()).toBe(true);
    expect(mode.touch()).toBe(false);
    run(14_000);
    expect(sent.length).toBe(n);
    expect(JSON.stringify(s)).toBe(before);
    run(3000);
    expect(mode.state()).toBe('auto');
    expect(sent.length).toBeGreaterThan(n);
  });

  it('does not come back while the player has something open, nor ever if told not to', () => {
    mode.touch(); engaged = true; run(40_000);
    expect(mode.state()).toBe('manual');
    engaged = false; mayResume = false; run(60_000);
    expect(mode.state()).toBe('manual');
    expect(sent).toEqual([]);
  });

  it('tries something else when its orders come to nothing', () => {
    deaf = true; run(12_000);
    expect(sent.length).toBeGreaterThan(3);
    expect(new Set(sent.map((c) => JSON.stringify(c))).size).toBe(sent.length);
  });

  it('draws the table again if the playback freezes', () => {
    run(3000); busyUntil = Infinity; run(45_000);
    expect(recovered).toBe(1);
  });

  it('shows the end for fifteen seconds and starts another game', () => {
    s = { ...s, phase: 'defeat' }; run(14_000);
    expect(mode.state()).toBe('over');
    expect(restarts).toBe(0);
    run(2000);
    expect(restarts).toBe(1);
  });
});
