import type { Sfx } from '../core/audio';

/** The moments of a sealed door and of a rite, and what each one sounds like. The presenter plays them by name; docs/art/LITURGIA-CARMESI.md says when. */
export const CUES = {
  seal_disabled: ['seal'],
  sanctuary_unsealed: ['gate', 'heavy'],
  sanctuary_reveal: ['chant'],
  ritual_state_changed: ['chant', 'beat'],
  corruption_created: ['spill'],
  corruption_consumed: ['beat'],
  revenant_spawned: ['grave'],
  boss_defeated: ['bell'],
  ritual_completed: ['chant', 'roar'],
} as const satisfies Record<string, readonly Sfx[]>;
export type Cue = keyof typeof CUES;
