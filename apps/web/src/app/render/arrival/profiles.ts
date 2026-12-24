/**
 * How each archetype enters the board. Presentation only: the rules never read this file, and no hero is named here.
 * The clip comes from the weapon's stance (`arrive_<stance>`, art/scripts/hero_clips.py); the temper of the magic, from the archetype.
 */
import type { Archetype } from '@aoth/game-core';
import type { Stance } from '../art/archetypes';
import type { Quality } from '../art/contracts';

export interface ArrivalProfile {
  /** Light of the rift, of the threads that weave the body, and of the void behind the tear. Muted on purpose: linear HDR adds the fire. */
  hue: number; core: number; abyss: number;
  /** 0 falls like iron, 1 is let down. */
  float: number;
  /** Force of the landing: shock, dust, shake and depth of the blow. */
  weight: number;
  /** Threads of the rift and how far they wander from it. */
  threads: number; wander: number;
  /** Shape of the tear: how wide it gapes and how jagged its lips are. */
  gash: [wide: number, jag: number];
  mist: { amount: number; push: number; dark: number; life: number; swirl: number; side: number };
  dust: number; motes: number;
  light: number;
}

export const ARRIVALS: Record<Archetype | 'shade', ArrivalProfile> = {
  // amber and forge red: a short, brutal tear, and the slab answers
  warrior: { hue: 0xc8642a, core: 0xffd9a8, abyss: 0x1a0603, float: 0, weight: 1, threads: 4, wander: .55, gash: [1.05, 1.2], mist: { amount: 1, push: 5.6, dark: .12, life: 2.6, swirl: .4, side: 0 }, dust: 1, motes: .7, light: 1 },
  // green and silver of the wood at night: wind before weight, the fog parts to the sides
  scout: { hue: 0x7b9a89, core: 0xdfe8e2, abyss: 0x04100b, float: .18, weight: .5, threads: 3, wander: .4, gash: [.62, .8], mist: { amount: .7, push: 6.4, dark: .42, life: 1.9, swirl: 1, side: .75 }, dust: .55, motes: .85, light: .75 },
  // a scout who fights with daggers steps out of its own shadow: little light, dark quick fog, hardly a sound
  shade: { hue: 0x6a5488, core: 0xcfc2dc, abyss: 0x050308, float: .1, weight: .32, threads: 4, wander: .5, gash: [.5, 1.5], mist: { amount: 1, push: 6.8, dark: .85, life: 1.7, swirl: 1.2, side: .2 }, dust: .3, motes: .6, light: .55 },
  // blue going to violet: many slow threads, the body hangs from them before it comes down
  mage: { hue: 0x6a68b8, core: 0xdad9f6, abyss: 0x070418, float: 1, weight: .35, threads: 7, wander: 1, gash: [1.2, .65], mist: { amount: .95, push: 3.6, dark: .2, life: 3, swirl: 1.4, side: 0 }, dust: .3, motes: 1.25, light: 1 },
  // old gold and ivory: straight, calm, one warm breath
  healer: { hue: 0xb98544, core: 0xfff0d6, abyss: 0x160c05, float: .6, weight: .6, threads: 5, wander: .3, gash: [.85, .25], mist: { amount: .9, push: 4.2, dark: 0, life: 2.8, swirl: .5, side: 0 }, dust: .6, motes: 1, light: 1.15 },
};

export const arrivalKind = (archetype: Archetype, stance: Stance): keyof typeof ARRIVALS => archetype === 'scout' && stance === 'dagger' ? 'shade' : archetype;

/** What each graphics preset can afford. Shells are the fog's slices, cells its simulation grid per board cell. */
export const ARRIVAL_QUALITY: Record<Quality, { shells: number; cells: number; motes: number; octaves: number }> = {
  low: { shells: 7, cells: 5, motes: 260, octaves: 2 },
  medium: { shells: 10, cells: 7, motes: 620, octaves: 3 },
  high: { shells: 14, cells: 9, motes: 1100, octaves: 4 },
  ultra: { shells: 20, cells: 11, motes: 1700, octaves: 4 },
};
