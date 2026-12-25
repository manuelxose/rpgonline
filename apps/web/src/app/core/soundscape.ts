/**
 * What an open place sounds like: a bed of wind, and sources that sit somewhere on the board and are heard by how near they are to
 * the view and on which side of it. All synthesized from the service's one noise buffer.
 */
export type SourceKind = 'fire' | 'brook' | 'wreck' | 'birds' | 'lair' | 'camp' | 'furnace' | 'cauldron';
export interface SoundSource { kind: SourceKind; x: number; z: number; /** How far it carries, in cells. */ reach: number }
/** How loud (0–1) and how far to the side (−1–1) a point is heard from the present view. */
export type Ear = (x: number, z: number, reach: number) => { near: number; pan: number };

/** Looped sources: band of the noise, level, and how fast and deep it wavers. */
const LOOPS: Partial<Record<SourceKind, { type: BiquadFilterType; freq: number; q: number; level: number; rate: number; depth: number }>> = {
  fire: { type: 'lowpass', freq: 520, q: 0.4, level: 0.2, rate: 0.9, depth: 240 },
  brook: { type: 'bandpass', freq: 1150, q: 0.7, level: 0.16, rate: 0.35, depth: 420 },
  furnace: { type: 'lowpass', freq: 210, q: 0.8, level: 0.42, rate: 0.45, depth: 120 }, // it breathes with its bellows
  cauldron: { type: 'lowpass', freq: 330, q: 1.1, level: 0.3, rate: 1.3, depth: 150 },
};
/** Sounds that come now and then: mean seconds between them. */
const EVERY: Record<SourceKind, number> = { fire: 0.55, brook: 1.6, wreck: 7, birds: 5, lair: 11, camp: 13, furnace: 3.2, cauldron: 0.5 };

export class Soundscape {
  private readonly loops: { s: SoundSource; gain: GainNode; pan: StereoPannerNode; src: AudioBufferSourceNode; lfo: OscillatorNode; level: number }[] = [];
  private readonly bed: AudioScheduledSourceNode[] = [];
  private readonly out: GainNode;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private ear: Ear = () => ({ near: 0, pan: 0 });

  constructor(private readonly ctx: AudioContext, bus: GainNode, private readonly noise: AudioBuffer, readonly sources: readonly SoundSource[], /** Under the ground: no wind, only a draught and the weight of the rock. */ deep = false) {
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.8); this.out.connect(bus);
    // wind in the crowns: a low body and the hiss of the leaves, each with its own slow gusts
    for (const [type, freq, level, rate, depth] of (deep ? [['lowpass', 130, 0.42, 0.05, 50]] : [['lowpass', 260, 0.3, 0.06, 130], ['bandpass', 2600, 0.05, 0.11, 900]]) as [BiquadFilterType, number, number, number, number][]) { const { src, lfo } = this.loop(type, freq, 0.5, level, rate, depth, this.out); this.bed.push(src, lfo); }
    for (const s of sources) {
      const l = LOOPS[s.kind], pan = ctx.createStereoPanner(), gain = ctx.createGain(); gain.gain.value = 0;
      if (l) { const { src, lfo } = this.loop(l.type, l.freq, l.q, 1, l.rate, l.depth, gain); gain.connect(pan).connect(this.out); this.loops.push({ s, gain, pan, src, lfo, level: l.level }); }
      this.again(s);
    }
  }

  /** Follows the view; call it a few times a second. */
  listen(ear: Ear) {
    this.ear = ear;
    for (const l of this.loops) { const { near, pan } = ear(l.s.x, l.s.z, l.s.reach); l.gain.gain.setTargetAtTime(near * l.level, this.ctx.currentTime, 0.25); l.pan.pan.setTargetAtTime(pan, this.ctx.currentTime, 0.25); }
  }

  stop() {
    this.timers.forEach(clearTimeout); this.timers = [];
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    setTimeout(() => { for (const x of [...this.bed, ...this.loops.flatMap((l) => [l.src, l.lfo])]) x.stop(); this.out.disconnect(); }, 1600);
  }

  private loop(type: BiquadFilterType, freq: number, q: number, level: number, rate: number, depth: number, to: AudioNode) {
    const { ctx } = this, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), sway = ctx.createGain();
    src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.9 + Math.random() * 0.2; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = level; lfo.frequency.value = rate; sway.gain.value = depth;
    lfo.connect(sway).connect(f.frequency); src.connect(f).connect(g).connect(to); src.start(0, Math.random()); lfo.start();
    return { src, lfo };
  }

  private again(s: SoundSource) {
    const i = this.timers.length; const next = () => { this.timers[i] = setTimeout(() => { const { near, pan } = this.ear(s.x, s.z, s.reach); if (near > 0.03) this.one(s.kind, near, pan); next(); }, EVERY[s.kind] * (400 + Math.random() * 1200)); };
    this.timers.push(0 as never); next();
  }

  /** One passing sound of a source. */
  private one(kind: SourceKind, near: number, pan: number) {
    const r = Math.random, side = this.ctx.createStereoPanner(); side.pan.value = pan; side.connect(this.out); setTimeout(() => side.disconnect(), 6000);
    const hiss = (freq: number, dur: number, vol: number, delay = 0, q = 3, attack = 0.004) => { const t = this.ctx.currentTime + delay, src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); src.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * near, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f).connect(g).connect(side); src.start(t, r()); src.stop(t + dur + 0.05); };
    const note = (from: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0, attack = 0.02) => { const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * near, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(side); o.start(t); o.stop(t + dur + 0.05); };
    if (kind === 'fire') { for (let i = 0; i < 1 + r() * 3; i++) hiss(1400 + r() * 2800, 0.03 + r() * 0.05, 0.1 + r() * 0.12, r() * 0.4); }
    else if (kind === 'brook') note(480 + r() * 420, 900 + r() * 500, 0.1 + r() * 0.08, 0.03);
    else if (kind === 'wreck') { // boards settling, a tyre turning on its hub, canvas in the wind
      if (r() < 0.55) { const f = 95 + r() * 60; note(f, f * (1.2 + r() * 0.35), 0.7 + r() * 0.7, 0.05, 'sawtooth', 0, 0.2); hiss(620 + r() * 300, 0.06, 0.12, 0.5 + r() * 0.4, 7); }
      else for (let i = 0; i < 3; i++) hiss(300 + r() * 260, 0.22, 0.16, i * (0.16 + r() * 0.12), 0.8, 0.05);
    } else if (kind === 'birds') { // something small in the crowns; now and then a crow, far off
      if (r() < 0.75) { const f = 2300 + r() * 1500, n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) note(f * (1 + r() * 0.12), f * (0.8 + r() * 0.35), 0.09 + r() * 0.06, 0.028, 'sine', i * (0.13 + r() * 0.05)); }
      else for (const at of [0, 0.34, 0.7]) { note(560, 430, 0.2, 0.02, 'sawtooth', at); hiss(1300, 0.18, 0.07, at, 3, 0.02); }
    } else if (kind === 'lair') { // breath in a wet throat, and claws on stone
      const f = 52 + r() * 16; note(f, f * 1.35, 1.5, 0.12, 'sawtooth', 0, 0.35); note(f * 1.07, f * 1.4, 1.4, 0.08, 'sawtooth', 0.05, 0.4); hiss(340, 1.4, 0.16, 0, 1.2, 0.4);
      if (r() < 0.5) for (let i = 0; i < 4; i++) hiss(2100 + r() * 900, 0.07, 0.05, 1.7 + i * 0.13, 6);
    } else if (kind === 'cauldron') { for (let i = 0; i < 1 + r() * 3; i++) { const f = 70 + r() * 150; note(f, f * (1.7 + r()), 0.12 + r() * 0.1, 0.09, 'sine', r() * 0.4); } if (r() < 0.06) { note(171, 178, 1.6, 0.03, 'triangle', 0, 0.5); for (let i = 0; i < 4; i++) hiss(2100, 0.05, 0.08, r(), 10); } // the melt, and now and then a chain
    } else if (kind === 'furnace') { // the bellows let go, a bolt ticks as it heats
      hiss(620, 1.1, 0.12, 0, 0.7, 0.35); if (r() < 0.6) for (let i = 0; i < 2; i++) hiss(2700 + r() * 900, 0.03, 0.1, 0.8 + r(), 12); if (r() < 0.25) note(96, 88, 1.3, 0.05, 'triangle', 0.2, 0.01);
    } else { note(230 + r() * 60, 170, 0.55, 0.03, 'triangle', 0, 0.12); hiss(520, 0.5, 0.05, 0.05, 1.4, 0.1); } // someone hurt, turning over
  }
}
