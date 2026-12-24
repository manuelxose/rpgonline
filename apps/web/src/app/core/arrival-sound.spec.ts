import { describe, expect, it } from 'vitest';
import { ARRIVAL } from '@aoth/game-core';
import { ARRIVALS } from '../render/arrival/profiles';
import { arrivalSound } from './arrival-sound';

/** An audio context that only writes down when each voice starts, how loud it gets and when. */
function score(kind: keyof typeof ARRIVALS, late: number, currentTime = 10) {
  const starts: { at: number; vol: number; peak: number }[] = [];
  const node = () => {
    const seen = { at: 0, vol: 0, peak: 0 };
    const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: (v: number, t: number) => { if (v > seen.vol) { seen.vol = v; seen.peak = t; } } };
    const n = { gain: param, frequency: { ...param, exponentialRampToValueAtTime: () => undefined }, detune: { value: 0 }, Q: { value: 0 }, playbackRate: { value: 1 }, out: null as unknown, connect(to: unknown) { this.out ??= to; return to; },
      start(t: number) { let o = this.out as { out: unknown; seen: typeof seen }; while (!o.seen.vol) o = o.out as typeof o; starts.push({ ...o.seen, at: t }); }, stop: () => undefined, seen };
    return n;
  };
  arrivalSound({ currentTime, createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node } as unknown as BaseAudioContext, {} as AudioBuffer, node() as unknown as AudioNode, node() as unknown as AudioNode, kind, late);
  return starts;
}

describe('arrival sound', () => {
  it.each(Object.keys(ARRIVALS) as (keyof typeof ARRIVALS)[])('%s: the blow is the loudest thing before its tail, and falls on the frame of the contact', (kind) => {
    const all = score(kind, 0), hit = 10 + ARRIVAL.impact, blow = all.filter((s) => Math.abs(s.at - hit) < 1e-6);
    expect(blow.length).toBeGreaterThanOrEqual(3);
    for (const s of blow.slice(0, 2)) expect(s.peak - hit).toBeLessThan(.01);
    expect(Math.max(...blow.map((s) => s.vol))).toBe(Math.max(...all.map((s) => s.vol)));
  });
  it('someone who joins half way hears only what is left', () => {
    const all = score('warrior', 1);
    expect(all.length).toBeGreaterThan(5);
    for (const s of all) expect(s.at).toBeGreaterThanOrEqual(10 - .03);
    expect(all.some((s) => Math.abs(s.at - (10 + ARRIVAL.impact - 1)) < 1e-6)).toBe(true);
    expect(score('warrior', 60)).toEqual([]);
  });
});
