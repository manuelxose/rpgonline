import type { Music } from '@aoth/game-core';

/**
 * A layer of a sound: a tone or, with `q`, filtered noise. `at` delay, `f` frequency, `d` length, `v` level, `to` how far the
 * pitch goes (×), `a` attack, `n` times and `gap` seconds between them.
 */
export interface Layer { f: number; d: number; v: number; q?: number; low?: true; at?: number; to?: number; a?: number; type?: OscillatorType; n?: number; gap?: number }

const knocks = (n: number, gap: number, at = 0, v = .3): Layer[] => [{ f: 105, d: .16, v, to: .6, at, n, gap }, { f: 420, d: .09, v: v * .6, q: 1, low: true, at, n, gap }];
const bell = (v: number, n = 1, gap = 0): Layer[] => [[196, 4], [294, 3], [466, 2.2], [588, 1.6]].map(([f, d], i) => ({ f: f!, d: d!, v: v / (i + 1), n, gap }));

/** Provisional effects of the scenes (docs/narrative, asset-manifest.md), by the name they have in the storyboard. */
export const FOLEY: Record<string, Layer[]> = {
  'ember-breath': [{ f: 160, d: 3.6, v: .3, q: .7, low: true, to: 2.4, a: 1.8 }, { f: 2600, d: .05, v: .05, q: 4, at: 1.6, n: 5, gap: .31 }],
  'lead-roll': [{ f: 1900, d: .05, v: .1, q: 7, n: 9, gap: .13 }, { f: 760, d: .22, v: .08, type: 'triangle', at: 1.3 }, { f: 240, d: .12, v: .2, q: 2, at: 1.32 }],
  'coffin-lid': [{ f: 190, d: .8, v: .05, type: 'sawtooth', to: 1.5, a: .2 }, { f: 330, d: .25, v: .3, q: 1, low: true, at: .9 }],
  stones: [{ f: 620, d: .1, v: .22, q: 3, at: 1.3, n: 5, gap: .19 }, { f: 210, d: .2, v: .2, q: 1, low: true, at: 1.45, n: 3, gap: .3 }],
  ink: [{ f: 2900, d: .75, v: .05, q: 1.6, to: .6, a: .25 }],
  keys: [{ f: 2700, d: .16, v: .04, type: 'triangle', n: 5, gap: .12 }, { f: 4300, d: .07, v: .06, q: 9, at: .04, n: 6, gap: .11 }],
  donkey: [{ f: 420, d: .5, v: .22, q: 1.2, to: .5, a: .05, n: 2, gap: .62 }],
  'hounds-pass': [{ f: 280, d: .09, v: .13, q: 1, low: true, n: 22, gap: .21 }, { f: 2300, d: .05, v: .04, q: 4, at: .4, n: 9, gap: .52 }],
  singe: [{ f: 5200, d: .8, v: .06, q: 1, to: .5, a: .04 }],
  'gate-close': [{ f: 62, d: 1.5, v: .22, to: .7 }, { f: 260, d: .9, v: .22, q: 1, low: true, a: .02 }],
  portcullis: [{ f: 2300, d: .06, v: .1, q: 9, n: 8, gap: .13 }, { f: 58, d: 1.2, v: .4, to: .6, at: 1.1 }, { f: 700, d: .5, v: .3, q: 1, low: true, at: 1.1 }],
  postern: [{ f: 230, d: .7, v: .025, type: 'sawtooth', to: 1.3, a: .2 }, { f: 380, d: .12, v: .22, q: 1, low: true, at: .8 }],
  fountain: [{ f: 900, d: 5, v: .05, q: .8, a: .8 }, { f: 760, d: .14, v: .035, to: 1.7, at: .5, n: 9, gap: .47 }],
  cutlery: [{ f: 2380, d: .3, v: .035, type: 'triangle', n: 3, gap: .34 }, { f: 3560, d: .24, v: .018, at: .02, n: 3, gap: .34 }],
  'coin-bag': [{ f: 3300, d: .12, v: .09, q: 8, n: 5, gap: .045 }, { f: 260, d: .14, v: .25, q: 1, low: true }],
  'candle-out': [{ f: 1500, d: .32, v: .12, q: .8, to: .5, a: .06, n: 2, gap: .9 }],
  'bell-nine': bell(.11, 9, 2.6),
  scratch: [{ f: 1900, d: .22, v: .09, q: 2.2, to: 1.5, a: .05, n: 6, gap: .33 }],
  latch: [{ f: 1700, d: .05, v: .16, q: 7 }, { f: 900, d: .09, v: .14, q: 5, at: .35 }],
  'embers-settle': [{ f: 2300, d: .05, v: .05, q: 4, n: 7, gap: .36 }, { f: 420, d: 3, v: .09, q: .7, low: true, to: .4, a: .4 }],
  collar: [{ f: 1720, d: .5, v: .045, type: 'triangle' }, { f: 2610, d: .35, v: .025, at: .05 }, { f: 420, d: .3, v: .12, q: 1, low: true, at: .06 }],
  'whistle-bone': [{ f: 1180, d: .55, v: .07, a: .05 }, { f: 880, d: 1.1, v: .07, a: .05, at: .65 }],
  rumble: [{ f: 44, d: 3.4, v: .4, a: .9 }, { f: 120, d: 3.6, v: .35, q: .8, low: true, a: .8 }],
  'knock-three': [...knocks(3, .42), ...knocks(3, .42, 2.3, .26)],
  'tag-turn': [{ f: 2500, d: .16, v: .05, type: 'triangle' }, { f: 3100, d: .05, v: .1, q: 9, at: .22 }],
  'rock-settle': [{ f: 340, d: .5, v: .3, q: 1, low: true, n: 3, gap: .7 }, { f: 1300, d: .07, v: .08, q: 3, at: .3, n: 8, gap: .27 }],
  'rope-two': [{ f: 130, d: .9, v: .05, type: 'sawtooth', to: 1.25, a: .25, n: 2, gap: 1.2 }, { f: 700, d: .3, v: .07, q: 3, a: .1, n: 2, gap: 1.2 }],
  'rope-fall': [{ f: 1500, d: 2.8, v: .13, q: .8, to: .2, a: .05 }, { f: 700, d: .16, v: .16, q: 4 }],
  plank: [{ f: 260, d: .4, v: .035, type: 'sawtooth', to: 1.5, a: .1 }, { f: 480, d: .1, v: .25, q: 1, low: true, at: .42 }],
  page: [{ f: 1500, d: .3, v: .07, q: 1.3, to: 2.2 }],
  match: [{ f: 3400, d: .22, v: .13, q: 1.2, to: .7 }, { f: 1100, d: .9, v: .08, q: .7, at: .2, a: .1 }],
  shutters: [{ f: 520, d: .12, v: .3, q: 1, low: true, n: 5, gap: .47 }, { f: 210, d: .3, v: .02, type: 'sawtooth', to: .8, n: 5, gap: .47 }],
  scale: [{ f: 1660, d: .7, v: .035, type: 'triangle' }, { f: 1480, d: .8, v: .03, type: 'triangle', at: .5 }],
  chain: [{ f: 2600, d: .07, v: .11, q: 9, n: 11, gap: .11 }],
  'iron-gate': [{ f: 340, d: 1.5, v: .03, type: 'sawtooth', to: 1.6, a: .3 }, { f: 910, d: .5, v: .06, type: 'triangle', at: 1.6 }, { f: 420, d: .2, v: .25, q: 1, low: true, at: 1.6 }],
  drip: [{ f: 980, d: .18, v: .07, to: 1.8, n: 3, gap: 1.4 }],
  'rope-slack': [{ f: 620, d: .7, v: .08, q: 2, to: .5, a: .1 }, { f: 230, d: .3, v: .16, q: 1, low: true, at: .7 }],
  'bell-crack': [...bell(.13), { f: 3100, d: .3, v: .28, q: 3, at: .34 }, { f: 233, d: 1.1, v: .06, type: 'square', at: .34, to: .93 }],
  knuckles: knocks(3, .3, 0, .2),
  fuse: [{ f: 4600, d: 5.5, v: .06, q: 1.4, a: .3 }, { f: 3000, d: .04, v: .06, q: 5, n: 14, gap: .38 }],
  collapse: [{ f: 48, d: 3.6, v: .5, to: .6, a: .06 }, { f: 300, d: 3.8, v: .45, q: .7, low: true, to: .3, a: .06 }, { f: 900, d: .1, v: .1, q: 2, at: .9, n: 9, gap: .29 }],
  tinnitus: [{ f: 5400, d: 5, v: .022, a: .5, at: .6 }],
  lamp: [{ f: 1900, d: .22, v: .03, type: 'triangle', to: 1.1 }, { f: 1500, d: .06, v: .1, q: 6, at: .16 }],
  smoke: [{ f: 520, d: 4.6, v: .16, q: .6, low: true, to: 1.8, a: 2 }],
  slippers: [{ f: 760, d: .16, v: .07, q: 1, n: 20, gap: .37, a: .04 }, { f: 610, d: .16, v: .06, q: 1, at: .17, n: 20, gap: .39, a: .04 }],
  'hammer-seven': knocks(7, 1.05, 0, .34),
  'names-walla': [{ f: 190, d: .5, v: .02, type: 'triangle', a: .1, to: .9, n: 13, gap: .41 }, { f: 260, d: .42, v: .016, type: 'triangle', a: .1, to: 1.1, at: .2, n: 13, gap: .47 }, { f: 640, d: .3, v: .04, q: 3, a: .08, at: .1, n: 18, gap: .33 }],
  'ash-fall': [{ f: 1900, d: 4.5, v: .035, q: .7, to: .6, a: 1.2 }],
  broom: [{ f: 1700, d: .55, v: .09, q: .9, to: .7, a: .15, n: 4, gap: .95 }],
  'slab-close': [{ f: 230, d: 2.4, v: .24, q: 1, low: true, a: .5 }, { f: 64, d: .8, v: .3, to: .7, at: 2.4 }],
  pot: [{ f: 640, d: .5, v: .05, type: 'triangle', n: 3, gap: .5 }, { f: 1610, d: .3, v: .02, n: 3, gap: .5 }],
};

/**
 * Music of the scenes, a bar at a time. `chords` are held, `tune` is spread evenly over its bar (0 rests), `drone` never moves
 * and `hits` are drum strokes, in fractions of a bar.
 */
export interface Theme { bar: number; chords?: number[][]; pad?: [OscillatorType, number]; tune?: number[][]; pluck?: [OscillatorType, number, number]; drone?: number; hits?: number[] }
const HOME = [[392, 440, 523.3, 440], [392, 329.6, 0, 329.6], [349.2, 392, 440, 349.2], [392, 0, 0, 0]];
const WATCH = [[73.4, 110, 146.8], [58.3, 116.5, 146.8], [49, 98, 146.8], [55, 110, 146.8]]; // the last chord hangs on the fourth and never comes down
export const THEMES: Record<Music, Theme> = {
  watch: { bar: 5.6, chords: WATCH, pad: ['sine', .075], drone: 293.7 },
  hunt: { bar: 3.2, chords: [[73.4, 110], [73.4, 110], [77.8, 116.5], [73.4, 110]], pad: ['triangle', .03], hits: [0, .25, .5, .75, .875] },
  courtesy: { bar: 3.6, chords: [[146.8, 220], [164.8, 246.9], [110, 164.8], [146.8, 220]], pad: ['sine', .03], pluck: ['sawtooth', .02, .7],
    tune: [[587.3, 440, 370, 440, 587.3, 440], [659.3, 493.9, 392, 493.9, 659.3, 493.9], [554.4, 440, 329.6, 440, 554.4, 466.2], [587.3, 440, 370, 293.7, 0, 0]] }, // one note out of place
  home: { bar: 3.4, chords: [[130.8, 196], [130.8, 164.8], [87.3, 174.6], [98, 196]], pad: ['sine', .04], tune: HOME, pluck: ['sine', .05, .9] },
  count: { bar: 3, chords: [[65.4, 98], [65.4, 98], [58.3, 87.3], [65.4, 98]], pad: ['sine', .05], hits: [0, .167, .333] },
  vigil: { bar: 6.4, chords: [[220, 261.6, 329.6, 440], [196, 246.9, 329.6], [174.6, 261.6, 349.2], [220, 329.6]], pad: ['triangle', .02] },
  decision: { bar: 4.4, tune: [[146.8, 0, 0], [0, 174.6, 0], [110, 0, 0], [0, 0, 0]], pluck: ['triangle', .1, 2.6] },
  varkhul: { bar: 5, chords: [...WATCH, [73.4, 92.5, 110, 146.8]], pad: ['sawtooth', .014], hits: [0] }, // the watch in low brass, and at last it comes down
  ash: { bar: 5.8, chords: [[65.4, 98], [65.4, 77.8]], pad: ['sine', .05], tune: HOME.map((b) => b.map((f) => f / 2)), pluck: ['sine', .035, 1.8] },
};
