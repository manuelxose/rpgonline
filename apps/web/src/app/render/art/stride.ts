/** Ground gained toward the target while the front foot is in the air, and given back with it: a goblin's daggers or a diagonal fall short otherwise. */
import type * as THREE from 'three';
import { CLIPS } from './clips';
import { fist, type Body } from './refit';

export interface Shot { clip: string; t: number; dur: number; away?: number }
/** Where a blow should arrive, this far before the middle of the body it is meant for: a hand's depth inside its near side. */
export const GIRTH = .09;
/** From the grip to the ends of the fingers of a claw, on the library's own hand. */
const FINGERS = .07;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where a clip lands with the feet where the author put them: metres ahead of its cell, over the floor and to its left, read from the figure's own pose at that instant.
 * `clip`: already fitted to `body`; `size`: its limbs against the library's; `long`: what sticks out of its fist. */
export function strike(name: string, clip: THREE.AnimationClip, body: Body, size: number, long: number): { x: number; y: number; z: number } | null {
  const { reach, hits } = CLIPS[name] ?? {}; if (reach === undefined || !hits) return null;
  if (typeof reach === 'number') return { x: 0, y: 0, z: reach * size };
  const right = fist(clip, body, hits[0]!, 'R'); // the first blow of every clip is the right hand's, but for those of the claws
  if (reach === 'weapon') return right.along.multiplyScalar(long).add(right.at);
  const left = fist(clip, body, hits[0]!, 'L'), first = left.at.z > right.at.z ? left : right; return { x: first.at.x, y: first.at.y, z: first.at.z + FINGERS * size };
}
export const arrival = (...of: Parameters<typeof strike>) => strike(...of)?.z ?? null;

/** Metres ahead of its cell the figure should be now, or null when this gesture has nothing to reach. `lands`: its `arrival`. */
export function stride(shot: Shot | null | undefined, lands: number | null): number | null {
  const info = shot && CLIPS[shot.clip], hit = info?.hits?.[0];
  if (!shot?.away || lands === null || !info || hit === undefined) return null;
  const short = Math.min(.55, Math.max(-.2, shot.away - GIRTH - lands)), t = shot.t / shot.dur * info.dur;
  return short * smooth(hit - .24, hit - .03, t) * (1 - smooth(info.dur - .42, info.dur - .12, t));
}
/** The same, eased back when the gesture is cut short. */
export const advance = (z: number, to: number | null, dt: number) => to ?? z * Math.exp(-dt * 14);
