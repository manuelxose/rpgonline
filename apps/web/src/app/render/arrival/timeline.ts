/** One hero's entrance as plain functions of its own clock (seconds), so a late or reconnecting client can step in at any point. */
import { ARRIVAL } from '@aoth/game-core';

/** Contact in every `arrive_<stance>` clip (art/scripts/hero_clips.py, AIR). */
export const CLIP_HIT = .65;
const HIT = ARRIVAL.impact, FALL = HIT - CLIP_HIT;
const sat = (x: number) => Math.min(1, Math.max(0, x)), ramp = (a: number, b: number, t: number) => { const k = sat((t - a) / (b - a)); return k * k * (3 - 2 * k); };

export interface Beat {
  /** Air drawn to the point, glints between the slabs. */
  omen: number;
  /** How far the tear is open, and how much of it still burns. */
  open: number; burn: number;
  /** Height over the slab, as a share of the drop. */
  drop: number;
  /** Moment of the arrival clip; below 0 the body is not there yet. */
  clip: number;
  /** Fronts that weave the body: outline and surface, then the same for what it carries; energy left on it afterwards. */
  outline: number; surface: number; carriedOutline: number; carried: number; veins: number;
  light: number; flash: number;
  /** Keeps the fog below the knee while the body takes the blow. */
  lid: number;
}

/** From here on nothing of the entrance is left on the hero, only fog on the floor. */
export const RELEASED = HIT + 1.05;

export function beat(t: number, float: number): Beat {
  const s = sat((t - FALL) / CLIP_HIT), falls = s ** 2.4, glides = 1 - (1 - s) ** 1.7 * (1 - .35 * s), after = t - HIT;
  return {
    omen: ramp(0, .12, t) * (1 - ramp(.75, HIT, t)),
    open: ramp(.24, .56, t) * (1 - ramp(HIT - .12, HIT + .3, t)), burn: ramp(.22, .36, t) * (1 - ramp(HIT + .05, HIT + .5, t)),
    drop: after >= 0 ? 0 : 1 - falls * (1 - float) - glides * float,
    clip: t < FALL - .15 ? -1 : Math.max(0, t - FALL),
    outline: ramp(FALL - .15, FALL + .12, t), surface: ramp(FALL + .16, HIT - .06, t),
    carriedOutline: ramp(FALL + .22, FALL + .52, t), carried: ramp(FALL + .36, HIT, t), veins: ramp(FALL + .2, HIT - .1, t) * (1 - ramp(HIT - .05, HIT + .4, t)),
    light: (ramp(0, .16, t) * .4 + ramp(.26, .5, t) * .6) * (1 - ramp(HIT, HIT + .7, t)),
    flash: after < 0 ? 0 : Math.exp(-after / .11), lid: ramp(HIT - .05, HIT, t) * (1 - ramp(HIT + .5, RELEASED, t)),
  };
}
