/**
 * A hero's arrival in seven layers of synthesized sound, laid at once on the audio clock so each one falls on its own beat of the picture:
 * resonance, rupture, descent, weaving, blow, gear and the breath of the fog. No recordings.
 */
import { ARRIVAL } from '@aoth/game-core';
import type { ARRIVALS } from '../render/arrival/profiles';

interface Voice {
  /** Pitch the whole arrival hangs from, and the intervals its weaving sings. */
  root: number; chord: number[];
  /** Force of the blow; how much of it is metal, leather and cloth. */
  blow: number; metal: number; leather: number; cloth: number;
  /** Tear: dry crackle or a soft breath. Sparkle or whisper while the body forms. */
  tear: number; sing: number; whisper: number; tail: number;
}
const VOICES: Record<keyof typeof ARRIVALS, Voice> = {
  warrior: { root: 41, chord: [1, 1.5, 2.02], blow: 1, metal: 1, leather: .6, cloth: .4, tear: 1, sing: .35, whisper: .2, tail: .9 },
  scout: { root: 55, chord: [1, 1.335, 1.78], blow: .42, metal: .1, leather: 1, cloth: .8, tear: .55, sing: .45, whisper: .7, tail: 1 },
  shade: { root: 46, chord: [1, 1.06, 1.42], blow: .26, metal: .12, leather: .7, cloth: 1, tear: .35, sing: .15, whisper: 1, tail: .8 },
  mage: { root: 49, chord: [1, 1.26, 1.5, 1.89], blow: .32, metal: .05, leather: .2, cloth: 1, tear: .8, sing: 1, whisper: .5, tail: 1.1 },
  healer: { root: 44, chord: [1, 1.5, 2, 2.52], blow: .55, metal: .55, leather: .3, cloth: .8, tear: .6, sing: .9, whisper: .25, tail: 1 },
};

/** `late`: seconds of the arrival already gone; whatever should have sounded by then stays silent. `out` and `hall` take the dry sound and the room. */
export function arrivalSound(ctx: BaseAudioContext, noise: AudioBuffer, out: AudioNode, hall: AudioNode, kind: keyof typeof ARRIVALS, late = 0) {
  const v = VOICES[kind], zero = ctx.currentTime - late, now = ctx.currentTime, HIT = ARRIVAL.impact, R = Math.random, own = .95 + R() * .1; // no two heroes ring alike
  /** Rises to `vol` in `attack` seconds and dies `dur` after its start. */
  const env = (at: number, dur: number, vol: number, attack: number, wet: number) => {
    const g = ctx.createGain(), t = zero + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    g.connect(out);
    if (wet) { const send = ctx.createGain(); send.gain.value = wet; g.connect(send).connect(hall); }
    return g;
  };
  const gone = (at: number) => zero + at < now - .03;
  const tone = (at: number, dur: number, from: number, to: number, vol: number, o: { type?: OscillatorType; attack?: number; wet?: number; detune?: number } = {}) => {
    if (gone(at)) return;
    const osc = ctx.createOscillator(), t = zero + at;
    osc.type = o.type ?? 'sine'; osc.detune.value = o.detune ?? 0;
    osc.frequency.setValueAtTime(from * own, t); osc.frequency.exponentialRampToValueAtTime(to * own, t + dur);
    osc.connect(env(at, dur, vol, o.attack ?? .004, o.wet ?? .25)); osc.start(t); osc.stop(t + dur + .02);
  };
  const air = (at: number, dur: number, type: BiquadFilterType, from: number, to: number, vol: number, o: { q?: number; attack?: number; wet?: number } = {}) => {
    if (gone(at)) return;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = zero + at;
    src.buffer = noise; src.loop = true; src.playbackRate.value = .85 + R() * .3;
    f.type = type; f.Q.value = o.q ?? .8; f.frequency.setValueAtTime(from * own, t); f.frequency.exponentialRampToValueAtTime(to * own, t + dur);
    src.connect(f).connect(env(at, dur, vol, o.attack ?? .003, o.wet ?? .3)); src.start(t, R() * 1.5); src.stop(t + dur + .02);
  };

  // 1 · resonance: the place answers before anything is seen
  tone(0, HIT + .25, v.root, v.root * .94, .34, { attack: .5, wet: .5 }); tone(0, HIT + .2, v.root * 1.012, v.root * .95, .26, { attack: .6 }); tone(.05, HIT, v.root * 3.01, v.root * 2.9, .05, { attack: .7, wet: .8 });
  air(0, HIT + .1, 'lowpass', 90, 240, .3, { attack: .6 });
  // 2 · rupture: the air gives way, in splinters
  air(.24, .5, 'bandpass', 2600, 380, .3 * v.tear, { q: .7, attack: .012, wet: .5 }); tone(.25, .38, 120, 44, .4 * v.tear, { attack: .006 });
  for (let k = 0; k < 9 * v.tear; k++) air(.24 + R() * R() * .42, .02 + R() * .04, 'highpass', 1800 + R() * 3800, 1500, .16 * v.tear, { wet: .7 });
  // 3 · descent: weight coming down, louder until it stops against the stone
  air(.5, HIT - .5, 'bandpass', 420, 1500 - 700 * v.blow, .34, { q: 1.1, attack: HIT - .53, wet: .15 }); tone(.52, HIT - .52, v.root * 9, v.root * 3.2, .05, { type: 'sawtooth', attack: .5, wet: .3 });
  // 4 · weaving: threads that sing, or a whisper
  for (let k = 0; k < 16 * v.sing; k++) { const f = v.root * 8 * v.chord[Math.floor(R() * v.chord.length)]! * (R() < .4 ? 2 : 1), at = .45 + R() * .68; tone(at, .16 + R() * .35, f, f * (1 - .02 * R()), .035 + R() * .03, { type: 'triangle', attack: .012, wet: .9 }); }
  for (const c of v.chord) tone(.42, .95, v.root * 4 * c, v.root * 4 * c, .05 * v.sing, { attack: .55, wet: .8, detune: R() * 9 });
  for (let k = 0; k < 5 * v.whisper; k++) air(.42 + k * .14, .24, 'bandpass', 2400 + R() * 1800, 900 + R() * 600, .08 * v.whisper, { q: 2.4, attack: .12, wet: .6 });
  // 5 · the blow, on the frame the feet touch
  tone(HIT, .55 + .5 * v.blow, 92, 29, .35 + .6 * v.blow, { attack: .003, wet: .35 }); air(HIT, .16 + .16 * v.blow, 'lowpass', 900 + 1500 * v.blow, 70, .3 + .6 * v.blow, { attack: .002, wet: .45 });
  // the edge of it, where a laptop's speaker can still tell stone, iron and leather apart
  air(HIT, .07 + .05 * v.blow, 'bandpass', 1700 - 700 * v.blow, 420, .5 + .5 * v.blow, { q: .8, attack: .001, wet: .4 }); tone(HIT, .13 + .1 * v.blow, 330 - 90 * v.blow, 130, .22 + .3 * v.blow, { type: 'triangle', attack: .001, wet: .35 });
  for (let k = 0; k < 6 * v.blow; k++) air(HIT + .015 + R() * .16, .03 + R() * .05, 'bandpass', 500 + R() * 1500, 300, .15 * v.blow, { q: 2.5, wet: .5 }); // the slab complains
  air(HIT, .7, 'bandpass', 700, 130, .16 + .2 * v.blow, { q: .5, attack: .03, wet: .4 }); // air thrown out along the floor
  // 6 · what it wears catches up with the body, and once more as it stands up
  for (const [at, k] of [[HIT + .015, 1], [HIT + .3, .35], [HIT + .72, .3]] as const) {
    for (const r of [1, 2.76, 4.18, 6.1]) tone(at + R() * .02, .12 + .55 / r, 640 * r * (.97 + R() * .06), 620 * r, .055 * v.metal * k / Math.sqrt(r), { attack: .002, wet: .6 });
    air(at + .01, .07, 'bandpass', 480, 260, .2 * v.leather * k, { q: 1.6 }); air(at + .03, .24, 'bandpass', 3200, 1100, .09 * v.cloth * k, { q: .6, attack: .05 });
  }
  // 7 · the fog spreads and thins away
  air(HIT + .06, 2.5 * v.tail, 'bandpass', 620, 170, .15 * v.tail, { q: .5, attack: .4, wet: .5 }); air(HIT + .3, 2.1 * v.tail, 'highpass', 2600, 4800, .02 * v.tail, { attack: .6, wet: .6 });
}

/** The answer of the place: a long stone room, or open country with hardly any. */
export function roomImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const b = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0, low = 0; i < d.length; i++) { const k = i / d.length; low += ((Math.random() * 2 - 1) - low) * (.75 - .6 * k); d[i] = low * (1 - k) ** 3.2; } // stone keeps the lows longest
  }
  return b;
}
