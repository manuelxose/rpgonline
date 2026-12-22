import { afterEach, expect, it, vi } from 'vitest';
import { Soundscape } from './soundscape';

/** Just enough of the Web Audio graph to see what is started, stopped and turned up. */
function fake() {
  const started: unknown[] = [], stopped: unknown[] = [];
  const param = () => ({ value: 0, last: 0, setTargetAtTime(v: number) { this.last = v; }, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined });
  const node = () => { const n = { gain: param(), pan: param(), frequency: param(), Q: param(), playbackRate: param(), connect: (to: unknown) => to, disconnect: () => undefined, start: () => started.push(n), stop: () => stopped.push(n) }; return n; };
  return { started, stopped, ctx: { currentTime: 0, createGain: node, createStereoPanner: node, createBiquadFilter: node, createOscillator: node, createBufferSource: node } as unknown as AudioContext, bus: node() as unknown as GainNode };
}
afterEach(() => vi.useRealTimers());

it('plays only what is near the view, and stops everything it started', () => {
  vi.useFakeTimers();
  const { ctx, bus, started, stopped } = fake();
  const s = new Soundscape(ctx, bus, {} as AudioBuffer, [{ kind: 'fire', x: 0, z: 0, reach: 9 }, { kind: 'lair', x: 90, z: 0, reach: 9 }]);
  const loops = started.length; expect(loops).toBe(6); // the wind's two bands and the fire, each with its oscillator
  s.listen((x) => ({ near: x ? 0 : 1, pan: 0 })); vi.advanceTimersByTime(5000);
  expect(started.length).toBeGreaterThan(loops);
  s.listen(() => ({ near: 0, pan: 0 })); const quiet = started.length; vi.advanceTimersByTime(30000); expect(started.length).toBe(quiet);
  s.stop(); vi.advanceTimersByTime(2000); expect(stopped.length).toBeGreaterThanOrEqual(loops);
  const ended = started.length; vi.advanceTimersByTime(30000); expect(started.length).toBe(ended);
});
