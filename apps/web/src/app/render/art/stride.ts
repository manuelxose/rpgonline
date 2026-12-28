/** Ground gained toward the target while the front foot is in the air, and given back with it: a goblin's daggers or a diagonal fall short otherwise. */
import { CLIPS } from './clips';

export interface Shot { clip: string; t: number; dur: number; away?: number }
/** Where a blow should arrive, this far before the middle of the body it is meant for: a hand's depth inside its near side. */
const GIRTH = .09;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Metres ahead of its cell the figure should be now, or null when this gesture has nothing to reach. `size`: its limbs against the library's. */
export function stride(shot: Shot | null | undefined, size: number): number | null {
  const info = shot && CLIPS[shot.clip], hit = info?.hits?.[0];
  if (!shot?.away || !info?.reach || hit === undefined) return null;
  const short = Math.min(.55, Math.max(0, shot.away - GIRTH - info.reach * size)), t = shot.t / shot.dur * info.dur;
  return short * smooth(hit - .24, hit - .03, t) * (1 - smooth(info.dur - .42, info.dur - .12, t));
}
/** The same, eased back when the gesture is cut short. */
export const advance = (z: number, to: number | null, dt: number) => to ?? z * Math.exp(-dt * 14);
