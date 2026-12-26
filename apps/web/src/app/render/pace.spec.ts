import { describe, expect, it } from 'vitest';
import { pacer } from './pace';

describe('pacer', () => {
  const drawnPerSecond = (hz: number) => { const rests = pacer(); let n = 0; for (let i = 0; i < hz * 4; i++) if (!rests(5000 + (i * 1000) / hz) && i >= hz * 3) n++; return n; };
  it('draws every frame of a slow screen and at least sixty a second of a fast one', () => {
    for (const hz of [30, 60, 75]) expect(drawnPerSecond(hz), `${hz} Hz`).toBe(hz);
    for (const [hz, n] of [[120, 60], [144, 72], [165, 82.5], [180, 60], [240, 60]] as const) expect(Math.abs(drawnPerSecond(hz) - n), `${hz} Hz`).toBeLessThanOrEqual(1);
  });
  it('drops no frame of a sixty hertz screen after a late one', () => {
    const rests = pacer(); let now = 0;
    for (let i = 0; i < 600; i++) { now += i % 50 ? 1000 / 60 : 3000 / 60; expect(rests(now)).toBe(false); }
  });
});
