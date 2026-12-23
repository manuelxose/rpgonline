import { AnimationClip, NumberKeyframeTrack } from 'three';
import { describe, expect, it } from 'vitest';
import { CAST, retime } from './cast-figure';
import { CLIPS } from './clips';

describe('the realistic people of the Hollow', () => {
  it('every gesture is one of the shared clips', () => {
    for (const [kind, { deeds }] of Object.entries(CAST)) for (const [name, clip] of Object.entries(deeds)) expect(CLIPS[clip], `${kind} ${name}`).toBeDefined();
  });
  it('moves the contact of a clip to where the board waits for it, and keeps its length and order', () => {
    const shared = new Float32Array([0, 0.5, 0.75, 1]), clip = new AnimationClip('melee', 1, [new NumberKeyframeTrack('a.x', shared, [0, 1, 2, 3])]);
    const t = [...retime(clip, 0.5, 0.42).tracks[0]!.times];
    expect(t[1]).toBeCloseTo(0.42); expect(t[2]).toBeCloseTo(0.71); expect(t[3]).toBeCloseTo(1);
    expect(clip.duration).toBe(1);
    expect([...shared]).toEqual([0, 0.5, 0.75, 1]); expect(clip.tracks[0]!.times[1]).toBe(0.5); // the heroes play the same clip
  });
});
