/**
 * Shared art contracts between the renderer (orchestrator) and the art modules
 * (miniatures.ts, props.ts, materials.ts, atmosphere.ts).
 *
 * World conventions:
 *  - 1 grid cell = 1 world unit. Cell (x, y) center is at world (x + 0.5, 0, y + 0.5).
 *  - Board floor top surface is world y = 0. +Y is up.
 *  - A miniature/prop root sits at its cell center at y = 0. Its local "forward" is +Z.
 *    The renderer rotates root.rotation.y to face targets; art code must not touch root transform.
 */
import type * as THREE from 'three';
import type { HeroId } from '@aoth/game-core';
import type { BeastKind } from './bestiary';
import type { KitKind } from './kit-props';
import type { buildMachine } from './machines';
import type { Family } from './stone';
import type { Kit } from './woodland/kit';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

// ---------------------------------------------------------------- miniatures
export type MiniatureKind =
  | HeroId | BeastKind
  | 'grave_archer' | 'ashen_cultist' | 'morvane' | 'goblin_archer' | 'goblin_cutter' | 'barghest' | 'varkhul' | 'brannoc' | 'splig' | 'merick' | 'alric' | 'belthir' | 'caladen_guard';

export type OneShotAnim =
  | 'melee' | 'ranged' | 'cast' | 'hit' | 'block' | 'dodge' | 'heal'
  | 'interact' | 'death' | 'revive' | 'victory' | 'select' | 'roar'
  | 'door' | 'chest' | 'lever' | 'potion' | 'toss' | 'heavy' | 'critical' | 'stagger' | 'knockback' | 'phase' | 'entrance';

/** The figures in assets/models/characters: one a kind, and those that share a kind with it. `ash_hound`: the hound re-poses it (hound.ts). */
export type CharacterFile = MiniatureKind | 'barghest-captain' | 'ash_hound';

/** What an enemy may do instead of idling. */
export type Mood = 'loot' | 'channel' | 'overheat' | 'exposed';

export interface AnimHandle {
  /** Resolves at the moment of impact / projectile release / spell release. */
  impact: Promise<void>;
  /** Resolves when the animation (including recovery) is finished. */
  done: Promise<void>;
}

/** Moments of a clip the board gives a sound or an effect. `edge` writes the world ends of the weapon in motion. */
export type FigureEvent =
  | { type: 'step'; heavy: boolean }
  | { type: 'swing'; seconds: number; edge(a: THREE.Vector3, b: THREE.Vector3): boolean };

/** The ability behind a one-shot, so each hero moves as its card says. */
export interface Deed {
  ability?: string;
  /** Which of the card's attacks this is. */
  blow?: number;
  /** How many this figure has thrown so far: plain blows take turns. */
  nth?: number;
  /** It lands with everything behind it. */
  strong?: boolean;
  /** Cells to the one it is meant for, centre to centre: a short arm or a diagonal asks for a longer step. */
  away?: number;
  /** Laboratory: this clip and no other. */
  clip?: string;
}

export interface Miniature {
  kind: MiniatureKind;
  root: THREE.Group;
  /** Base selection ring (emissive). Hidden unless selected/highlighted. */
  ring: THREE.Mesh;
  /** Approximate top of the figure in world units (for health bars / floating numbers). */
  height: number;
  /** Object whose world position is where projectiles/spells are released. */
  muzzle: THREE.Object3D;
  update(dt: number, time: number): void;
  setLocomotion(mode: 'idle' | 'walk' | 'run'): void;
  /** Enemies: what it does instead of idling until null, if its figure has the clip. */
  setMood?(mood: Mood | null): void;
  /** speed multiplier: 1 normal, 2 accelerated. */
  /** Seconds from the start of a gesture to its contact or release, at speed 1. */
  leadTime(anim: OneShotAnim, deed?: Deed): number;
  play(anim: OneShotAnim, speed?: number, deed?: Deed): AnimHandle;
  /** In the middle of a gesture of its own. */
  readonly busy?: boolean;
  /** Heroes: conditions shown while nothing else happens. */
  setStatuses?(ids: readonly string[]): void;
  /** Heroes: footfalls and weapon swings of the clip on show. */
  onEvent?: (e: FigureEvent) => void;
  readonly pose?: string;
  /** The rigged figure of a foe, once loaded. */
  readonly creature?: import('./character').Character;
  /** The final model has just taken the place of its stand-in. */
  onSettle?: () => void;
  /** Heroes, once loaded: the figure itself, for the laboratory. */
  readonly figure?: import('./hero-figure').HeroFigure;
  /** Holds the figure for an instant when a blow lands. */
  freeze?(seconds: number): void;
  /** Heroes: lie on the base unconscious (true) or stand (false). */
  setDowned(downed: boolean): void;
  setLoadout?(gear: import('./loadout').Loadout): void;
  /** Enemies: snap to final dead pose (fallen, faded) without animation. */
  setDead(): void;
  setSelected(selected: boolean, color?: number): void;
  /** Tints the base ring (e.g. red when targeted). null = off. */
  /** The stance a keeper shows (gauge.ts): 'guard', 'channel', 'overheat', 'exposed'. */
  setTemper?(is: string): void;
  setHighlight(color: number | null): void;
  dispose(): void;
}

export type CreateMiniature = (kind: MiniatureKind, opts?: { quality?: Quality; version?: 'classic' | 'current'; /** Another figure on the kind's own terms. */ file?: CharacterFile }) => Miniature;

// ---------------------------------------------------------------- props
export type PropKind =
  | 'door' | 'iron_gate' | 'chest' | 'trapped_chest' | 'barrel' | 'sarcophagus'
  | 'pillar' | 'broken_pillar' | 'statue' | 'brazier' | 'wall_torch' | 'throne'
  | 'seal' | 'shrine' | 'lever' | 'rubble' | 'stairs' | 'spiral_stair' | 'rune_floor'
  | 'candles' | 'bones' | 'loot_bag'
  | KitKind;

/**
 * Prop states (setState):
 *  door/iron_gate: 'closed' | 'open'
 *  chest/trapped_chest: 'closed' | 'open'
 *  barrel: 'intact' | 'broken'
 *  seal: 'inactive' | 'active'
 *  lever: 'idle' | 'pulled'
 *  shrine: 'ready' | 'used'
 *  rune_floor: 'idle' | 'active'
 *  loot_bag: 'present' | 'taken'
 *  sarcophagus: 'closed' | 'searched'
 *  Blender pieces (kit-props.ts): the states they list; one that lists none always looks the same
 * Other props ignore setState.
 */
export interface Prop {
  kind: PropKind;
  root: THREE.Group;
  /** Point lights owned by this prop (renderer may disable some for quality). */
  lights: THREE.PointLight[];
  update(dt: number, time: number): void;
  setState(state: string, animate: boolean): Promise<void>;
  setHighlight(on: boolean): void;
  /** Its moving parts, if it is one of machines.ts. */
  machine?: ReturnType<typeof buildMachine>;
  dispose(): void;
}

export interface PropOptions {
  seed?: number;
  /**
   * Quarter turns around Y (0..3). For door/iron_gate/wall_torch/lever:
   * rotation 0 = the passage (or the wall normal) runs along world Z,
   * i.e. a door panel lies in the XY plane; 1 = rotated 90 degrees.
   */
  rotation?: 0 | 1 | 2 | 3;
  quality?: Quality;
  /** Stone family of the dungeon, so frames and carvings match its masonry. */
  family?: Family;
  /** iron_gate: the building brings its own arch, so only the bars, as wide as the cell. */
  barsOnly?: boolean | 'arch';
  /** iron_gate with bars only: boards in red lacquer behind them, a door that asks for something of its own. */
  sealed?: boolean;
  /** The woodland's modelled pieces: a chest out there is one of them. */
  kit?: Promise<Kit>;
  /** Share of a brazier's glow: its coals burn out into a disc when seen from above under a dim vault. */
  glow?: number;
}

export type CreateProp = (kind: PropKind, opts?: PropOptions) => Prop;

// ---------------------------------------------------------------- materials / atmosphere
export interface Atmosphere {
  object: THREE.Object3D;
  update(dt: number, time: number): void;
  dispose(): void;
}
