import { Injectable, effect, inject } from '@angular/core';
import { SettingsService } from './settings';

export type Sfx =
  | 'click' | 'hover' | 'step' | 'sword' | 'heavy' | 'arrow' | 'magic' | 'fire' | 'frost' | 'heal' | 'shield'
  | 'hit' | 'miss' | 'death' | 'door' | 'gate' | 'chest' | 'barrel' | 'lever' | 'seal' | 'trap' | 'loot'
  | 'dice' | 'diceSettle' | 'roar' | 'victory' | 'defeat' | 'turn' | 'error';

/**
 * Fully synthesized audio (no sample files): three independent buses for music, effects and
 * ambience. Starts on the first user gesture (browser autoplay policy).
 */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private settings = inject(SettingsService);
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: { music: GainNode; effects: GainNode; ambience: GainNode };
  private noise!: AudioBuffer;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private ambienceStarted = false;
  private musicMood: 'explore' | 'boss' | 'none' = 'none';

  constructor() {
    effect(() => {
      const s = this.settings.value();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.bus.music.gain.setTargetAtTime(s.music * 0.5, t, 0.1);
      this.bus.effects.gain.setTargetAtTime(s.effects, t, 0.05);
      this.bus.ambience.gain.setTargetAtTime(s.ambience * 0.7, t, 0.1);
    });
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    const mk = (v: number) => { const g = ctx.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    const s = this.settings.s;
    this.bus = { music: mk(s.music * 0.5), effects: mk(s.effects), ambience: mk(s.ambience * 0.7) };
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  // ------------------------------------------------------------------ building blocks
  private tone(freq: number, dur: number, o: { type?: OscillatorType; vol?: number; attack?: number; bus?: GainNode; slide?: number; delay?: number; detune?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.3, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(o.bus ?? this.bus.effects);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private burst(dur: number, o: { freq?: number; q?: number; type?: BiquadFilterType; vol?: number; attack?: number; bus?: GainNode; sweep?: number; delay?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.freq ?? 1200, t);
    if (o.sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, (o.freq ?? 1200) * o.sweep), t + dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.3, t + (o.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(o.bus ?? this.bus.effects);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  play(name: Sfx) {
    if (!this.ctx) return;
    switch (name) {
      case 'click': this.tone(660, 0.06, { type: 'triangle', vol: 0.12 }); this.burst(0.03, { freq: 3000, vol: 0.05 }); break;
      case 'hover': this.tone(880, 0.03, { type: 'sine', vol: 0.03 }); break;
      case 'step': this.burst(0.07, { freq: 300 + Math.random() * 120, q: 2, vol: 0.12, type: 'lowpass' }); break;
      case 'sword': this.burst(0.18, { freq: 3500, sweep: 0.4, q: 4, vol: 0.18 }); this.tone(1400, 0.25, { type: 'triangle', vol: 0.05, delay: 0.05, detune: 30 }); break;
      case 'heavy': this.tone(70, 0.4, { type: 'sine', vol: 0.5, slide: 0.5 }); this.burst(0.3, { freq: 400, type: 'lowpass', vol: 0.35 }); break;
      case 'arrow': this.burst(0.25, { freq: 2200, sweep: 0.3, q: 6, vol: 0.12 }); break;
      case 'magic': this.tone(520, 0.5, { type: 'sine', vol: 0.12, slide: 2 }); this.tone(780, 0.5, { type: 'triangle', vol: 0.06, slide: 2, detune: 8 }); this.burst(0.4, { freq: 5000, q: 8, vol: 0.05 }); break;
      case 'fire': this.burst(0.8, { freq: 600, sweep: 0.3, type: 'lowpass', vol: 0.45, attack: 0.02 }); this.tone(90, 0.6, { vol: 0.3, slide: 0.6 }); break;
      case 'frost': this.burst(0.6, { freq: 6000, q: 3, vol: 0.12, sweep: 0.5 }); this.tone(1800, 0.5, { type: 'sine', vol: 0.05, slide: 0.7 }); break;
      case 'heal': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.6, { type: 'sine', vol: 0.08, delay: i * 0.07, attack: 0.02 })); break;
      case 'shield': this.tone(300, 0.35, { type: 'triangle', vol: 0.15, slide: 1.5 }); this.tone(600, 0.35, { type: 'sine', vol: 0.06, delay: 0.04 }); break;
      case 'hit': this.burst(0.12, { freq: 900, type: 'lowpass', vol: 0.35 }); this.tone(110, 0.15, { vol: 0.25, slide: 0.6 }); break;
      case 'miss': this.burst(0.18, { freq: 1500, sweep: 0.5, q: 2, vol: 0.06 }); break;
      case 'death': this.tone(220, 0.8, { type: 'sawtooth', vol: 0.06, slide: 0.3 }); this.burst(0.5, { freq: 500, type: 'lowpass', vol: 0.2, delay: 0.25 }); break;
      case 'door': this.tone(140, 0.9, { type: 'sawtooth', vol: 0.05, slide: 1.4, attack: 0.1 }); this.burst(0.2, { freq: 250, type: 'lowpass', vol: 0.3, delay: 0.75 }); break;
      case 'gate': for (let i = 0; i < 8; i++) this.burst(0.06, { freq: 2500, q: 10, vol: 0.08, delay: i * 0.14 }); this.tone(60, 1.3, { vol: 0.2, attack: 0.2 }); break;
      case 'chest': this.tone(180, 0.5, { type: 'sawtooth', vol: 0.04, slide: 1.6, attack: 0.05 }); [784, 988, 1318].forEach((f, i) => this.tone(f, 0.5, { vol: 0.05, delay: 0.4 + i * 0.08 })); break;
      case 'barrel': for (let i = 0; i < 4; i++) this.burst(0.12, { freq: 500 + i * 150, type: 'bandpass', q: 3, vol: 0.25, delay: i * 0.04 }); break;
      case 'lever': this.burst(0.1, { freq: 1500, q: 6, vol: 0.15 }); this.tone(90, 0.6, { vol: 0.3, delay: 0.1 }); this.burst(1.4, { freq: 300, type: 'lowpass', vol: 0.15, delay: 0.3, attack: 0.3 }); break;
      case 'seal': this.tone(110, 1.6, { type: 'sine', vol: 0.3, attack: 0.3 }); this.tone(165, 1.6, { type: 'triangle', vol: 0.08, attack: 0.4 }); this.tone(440, 1.2, { vol: 0.05, attack: 0.5, slide: 1.5 }); break;
      case 'trap': this.burst(0.05, { freq: 3000, q: 10, vol: 0.2 }); this.burst(0.25, { freq: 800, vol: 0.3, delay: 0.05 }); break;
      case 'loot': [1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.06, delay: i * 0.06 })); break;
      case 'dice': for (let i = 0; i < 5; i++) this.burst(0.04, { freq: 1800 + Math.random() * 1500, q: 8, vol: 0.12, delay: i * (0.05 + Math.random() * 0.08) }); break;
      case 'diceSettle': this.burst(0.05, { freq: 1200, q: 6, vol: 0.1 }); break;
      case 'roar': this.tone(55, 1.8, { type: 'sawtooth', vol: 0.18, attack: 0.15, slide: 0.7 }); this.tone(82, 1.6, { type: 'sawtooth', vol: 0.12, attack: 0.2, detune: 20 }); this.burst(1.8, { freq: 300, type: 'lowpass', vol: 0.4, attack: 0.2 }); break;
      case 'victory': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 1.6, { type: 'triangle', vol: 0.1, delay: i * 0.18, attack: 0.04, bus: this.bus.music })); break;
      case 'defeat': [294, 277, 233, 196].forEach((f, i) => this.tone(f, 1.4, { type: 'sine', vol: 0.12, delay: i * 0.35, attack: 0.1, bus: this.bus.music })); break;
      case 'turn': this.tone(392, 0.4, { type: 'triangle', vol: 0.08 }); this.tone(587, 0.5, { type: 'triangle', vol: 0.06, delay: 0.12 }); break;
      case 'error': this.tone(180, 0.18, { type: 'square', vol: 0.05 }); break;
    }
  }

  // ------------------------------------------------------------------ ambience & music
  startAmbience() {
    if (!this.ctx || this.ambienceStarted) return;
    this.ambienceStarted = true;
    const ctx = this.ctx;
    // low cavern wind
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain).connect(f.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.35;
    src.connect(f).connect(g).connect(this.bus.ambience);
    src.start();
    lfo.start();
    // drone
    for (const fr of [41, 61.7]) {
      const o = ctx.createOscillator();
      o.frequency.value = fr;
      const og = ctx.createGain();
      og.gain.value = 0.05;
      o.connect(og).connect(this.bus.ambience);
      o.start();
    }
    // water drips and distant fire crackle
    const drip = () => {
      if (!this.ctx) return;
      const f0 = 900 + Math.random() * 900;
      this.tone(f0, 0.18, { type: 'sine', vol: 0.05, slide: 1.8, bus: this.bus.ambience });
      if (Math.random() < 0.5) this.burst(0.03, { freq: 2500, q: 2, vol: 0.03, bus: this.bus.ambience, delay: Math.random() * 0.5 });
      setTimeout(drip, 1800 + Math.random() * 5000);
    };
    setTimeout(drip, 1500);
  }

  setMusic(mood: 'explore' | 'boss' | 'none') {
    if (!this.ctx || mood === this.musicMood) return;
    this.musicMood = mood;
    if (this.musicTimer) clearTimeout(this.musicTimer);
    if (mood === 'none') return;
    // Slow minor-mode chord progression with a sparse plucked melody.
    const progressions = {
      explore: [[110, 130.8, 164.8], [87.3, 110, 130.8], [98, 123.5, 146.8], [82.4, 103.8, 123.5]],
      boss: [[73.4, 87.3, 110], [69.3, 87.3, 103.8], [65.4, 77.8, 98], [69.3, 82.4, 103.8]],
    } as const;
    const scale = mood === 'boss' ? [293.7, 311.1, 349.2, 392, 415.3, 466.2] : [440, 493.9, 523.3, 587.3, 659.3, 698.5];
    const bar = mood === 'boss' ? 3.2 : 4.8;
    let i = 0;
    const step = () => {
      if (!this.ctx || this.musicMood !== mood) return;
      const chord = progressions[mood][i % 4];
      for (const f of chord) {
        this.tone(f, bar * 1.1, { type: 'sine', vol: 0.07, attack: 1.2, bus: this.bus.music });
        this.tone(f * 2, bar * 0.9, { type: 'triangle', vol: 0.015, attack: 1.5, bus: this.bus.music, detune: 7 });
      }
      for (let n = 0; n < 3; n++) {
        if (Math.random() < 0.6) this.tone(scale[Math.floor(Math.random() * scale.length)]!, 1.4, { type: 'triangle', vol: 0.035, delay: (n + Math.random() * 0.3) * (bar / 3), bus: this.bus.music });
      }
      if (mood === 'boss') this.tone(55, 0.5, { type: 'sine', vol: 0.15, bus: this.bus.music, delay: 0 }), this.tone(55, 0.5, { type: 'sine', vol: 0.12, bus: this.bus.music, delay: bar / 2 });
      i++;
      this.musicTimer = setTimeout(step, bar * 1000);
    };
    step();
  }
}
