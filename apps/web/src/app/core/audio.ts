import { Injectable, effect, inject, signal } from '@angular/core';
import { SettingsService } from './settings';
import type { Ambience, Music, TerrainKind } from '@aoth/game-core';
import { FOLEY, THEMES } from './foley';
import { Soundscape, type Ear, type SoundSource } from './soundscape';
import { arrivalSound, roomImpulse } from './arrival-sound';
import type { ARRIVALS } from '../render/arrival/profiles';

/** What a spell is made of, for the ear. */
export type School = 'arcane' | 'fire' | 'frost' | 'storm' | 'water' | 'shade' | 'light' | 'bronze' | 'fold' | 'page' | 'blood' | 'iron' | 'earth';
export interface SpellVoice { school: School; pitch: number; weight: number }
export type Sfx =
  | 'click' | 'hover' | 'step' | 'sword' | 'heavy' | 'crash' | 'arrow' | 'magic' | 'fire' | 'frost' | 'heal' | 'shield'
  | 'hit' | 'miss' | 'death' | 'door' | 'gate' | 'chest' | 'barrel' | 'lever' | 'seal' | 'trap' | 'loot'
  | 'plunder' | 'rescue'
  | 'dice' | 'diceSettle' | 'roar' | 'victory' | 'defeat' | 'turn' | 'error' | 'parchment' | 'cover' | 'stamp' | 'spell' | 'bell' | 'grow' | 'wood' | 'snap' | 'beat' | 'growl' | 'caw' | 'chant' | 'spill' | 'grave'
  // the market: what each family of weapon sounds like, what each use does, and the three moments of a relic
  | 'cut' | 'chop' | 'reap' | 'blunt' | 'chain' | 'thrust' | 'quarrel' | 'gunshot' | 'sling' | 'whirr'
  | 'drink' | 'eat' | 'shatter' | 'device' | 'tool' | 'whisper' | 'gear' | 'relic' | 'hollow' | 'hush'
  | 'glass' | 'valve' | 'steam' | 'sluice' | 'boil' | 'pressure' | 'hoist';

type Mood = 'title' | 'explore' | 'boss' | 'none' | Music;

/**
 * Synthesized audio: three independent buses for music, effects and ambience. The only recording is the
 * title theme (art/scripts/theme_music.py). Starts on the first user gesture (browser autoplay policy).
 */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private settings = inject(SettingsService);
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: { music: GainNode; effects: GainNode; ambience: GainNode };
  private noise!: AudioBuffer;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private ambientSources: AudioScheduledSourceNode[] = [];
  private ambientTimer?: ReturnType<typeof setTimeout>;
  private dungeon = '';
  private scene: Ambience | null = null;
  private positionBus?: StereoPannerNode;
  private foleyBus?: GainNode;
  private musicMood: Mood = 'none';
  /** Music asked for before the browser allowed any sound. */
  private pendingMood: Mood = 'none';
  private title?: { player: HTMLAudioElement; gain: GainNode };
  private titleTimer?: ReturnType<typeof setTimeout>;
  /** The browser keeps the sound off until the player clicks or presses a key. */
  readonly blocked = signal(false);
  private sceneGain?: GainNode;
  /** Music and ambience step back while a narrator speaks. */
  private readonly ducked = signal(false);

  constructor() {
    effect(() => {
      const s = this.settings.value(), duck = this.ducked() ? 0.35 : 1;
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.bus.music.gain.setTargetAtTime(s.music * 0.5 * duck, t, this.ducked() ? 0.15 : 0.6);
      this.bus.effects.gain.setTargetAtTime(s.effects, t, 0.05);
      this.bus.ambience.gain.setTargetAtTime(s.ambience * 0.7 * duck, t, this.ducked() ? 0.15 : 0.6);
    });
  }

  duck(on: boolean) { this.ducked.set(on); }

  /** Sound starts for sure from a user gesture; before one, only where the browser allows it. Safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      if (this.musicMood === 'title' && this.title?.player.paused) this.playTitle(true);
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const tell = () => this.blocked.set(ctx.state !== 'running');
    ctx.onstatechange = tell;
    setTimeout(tell, 400); // it also starts suspended where it is allowed, for an instant
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    const mk = (v: number) => { const g = ctx.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    const s = this.settings.s;
    this.bus = { music: mk(s.music * 0.5), effects: mk(s.effects), ambience: mk(s.ambience * 0.7) };
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.setMusic(this.pendingMood);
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
    osc.connect(g).connect(o.bus ?? this.positionBus ?? this.bus.effects);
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
    src.connect(f).connect(g).connect(o.bus ?? this.positionBus ?? this.bus.effects);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  /** One panner per cue, so a later step cannot move the tail of a previous sound. */
  private positioned(pan: number, emit: () => void) {
    if (!this.ctx) return;
    if (pan && this.ctx.createStereoPanner) {
      this.positionBus = this.ctx.createStereoPanner();
      this.positionBus.pan.value = Math.max(-.84, Math.min(.84, pan));
      this.positionBus.connect(this.bus.effects);
    }
    try { emit(); } finally { this.positionBus = undefined; }
  }

  private halls: Partial<Record<'stone' | 'open', ConvolverNode>> = {};
  /** The echo of the place. It takes a moment to work out, so the board asks for it while it loads. */
  hall(place: 'stone' | 'open') {
    const ctx = this.ctx;
    return ctx && (this.halls[place] ??= (() => { const c = ctx.createConvolver(); c.buffer = roomImpulse(ctx, place === 'stone' ? 2.4 : .8); const g = ctx.createGain(); g.gain.value = place === 'stone' ? .5 : .22; c.connect(g).connect(this.bus.effects); return c; })());
  }
  /** A hero comes in at `at` (metres from the eye: right, up, towards the viewer), `late` seconds ago. */
  arrival(kind: keyof typeof ARRIVALS, at: { x: number; y: number; z: number }, late: number, place: 'stone' | 'open') {
    const ctx = this.ctx;
    if (!ctx) return;
    const spot = ctx.createPanner();
    spot.panningModel = 'equalpower'; spot.refDistance = 11; spot.rolloffFactor = .7;
    spot.positionX.value = at.x; spot.positionY.value = at.y; spot.positionZ.value = at.z;
    spot.connect(this.bus.effects);
    const hall = this.hall(place)!;
    arrivalSound(ctx, this.noise, spot, hall, kind, late);
    setTimeout(() => spot.disconnect(), 7000);
  }

  /** `ground`: what the cell is laid with outdoors (GameMap.groundAt), which only an open place (`outdoors`) listens to; or `iron`, a deck hung or railed with it. */
  footstep(terrain: TerrainKind, unit: string, pan: number, ground?: string) {
    this.positioned(pan, () => {
      if (unit === 'ember_crow') { for (let i = 0; i < 2; i++) this.burst(.13, { freq: 620, sweep: .45, q: .8, vol: .11, attack: .03, delay: i * .11 }); return; } // wings, not feet
      if (ground === 'iron') { // hollow boards, and the iron under them answers
        const big = ['kael', 'brannoc', 'veyr'].includes(unit) ? 1.4 : 1, r = Math.random;
        this.burst(.07, { freq: 340 / big, type: 'lowpass', vol: .13 * big }); this.tone(182 / big + r() * 22, .17, { type: 'triangle', vol: .07, slide: .8 });
        for (let i = 0; i < 2; i++) this.tone(900 + r() * 1100, .2 + r() * .16, { vol: .015, delay: .02 + i * .05 });
        this.burst(.035, { freq: 3000 + r() * 700, q: 9, vol: .07, delay: .03 + r() * .03 });
        return;
      }
      if (this.open && ground && terrain !== 'water') return this.softStep(ground, unit);
      const heavy = ['kael','varkhul','brannoc','crypt_brute','hollow_guard'].includes(unit);
      this.burst(.085, {freq: heavy ? 235 : 390, type: 'lowpass', vol: heavy ? .19 : .11});
      if (terrain === 'water') {
        this.burst(.26, {freq: 2000, sweep: .32, q: .7, vol: .15});
        this.tone(470, .11, {slide: 1.8, vol: .03, delay: .055});
      } else if (terrain === 'rune') {
        this.tone(660, .34, {vol:.032, detune: Math.random()*25});
      } else if (terrain === 'rubble' || terrain === 'stairs') {
        for(let i=0;i<3;i++) this.burst(.05, {freq: 900 + Math.random()*1200, q:4, vol:.12, delay:i*.033});
      } else if (terrain === 'platform' && this.dungeon === 'root_gully') { // the living bridge: hollow, and now and then it complains
        this.tone(128 + Math.random() * 34, .13, { type: 'triangle', vol: heavy ? .15 : .09, slide: .7 });
        this.burst(.05, { freq: 640 + Math.random() * 240, q: 5, vol: .13 });
        if (Math.random() < .16) this.tone(92 + Math.random() * 40, .5, { type: 'sawtooth', vol: .014, slide: 1.35, attack: .12 });
      } else if (terrain === 'floor' && (this.dungeon === 'root_gully' || this.dungeon === 'sap_heart')) { // wet earth lets go of the sole
        this.burst(.12, { freq: 300, type: 'lowpass', vol: .13, attack: .015 });
        this.burst(.1, { freq: 880, sweep: 1.7, q: 2.5, vol: .045, delay: .09 });
      } else if (terrain === 'platform' || this.dungeon === 'drowned_forges') {
        this.tone(210, .23, {vol:.038, type:'triangle', detune:Math.random()*65});
      }
      if (heavy) {
        this.tone(1380, .13, {vol: .023, delay: .047, detune: Math.random()*120});
        this.burst(.09, {freq: 2430, q: 5, vol:.09, delay: .025});
      } else this.burst(.18, {freq: 1270, sweep:.45, vol:.038, attack:.04});
    });
  }

  /** A step on natural ground; a beast's paw is lighter and brings its claws. */
  private softStep(ground: string, unit: string) {
    const paw = unit === 'barghest', w = paw ? .6 : ['kael', 'martino', 'torvald'].includes(unit) ? 1.35 : 1, r = Math.random;
    if (ground === 'mud' || ground === 'wet') { this.burst(.13, { freq: 280 + r() * 60, type: 'lowpass', vol: .15 * w, attack: .015 }); this.burst(.1, { freq: 860, sweep: 1.8, q: 2.5, vol: .05 * w, delay: .1 }); }
    else if (ground === 'forest_floor') { this.burst(.08, { freq: 260, type: 'lowpass', vol: .1 * w }); for (let i = 0; i < 4; i++) this.burst(.03, { freq: 2200 + r() * 2600, q: 2, vol: .045 * w, delay: r() * .11 }); }
    else if (ground === 'gravel' || ground === 'rock' || ground === 'stone') { this.burst(.06, { freq: 620 + r() * 200, type: 'lowpass', vol: .13 * w }); for (let i = 0; i < 3; i++) this.burst(.03, { freq: 1500 + r() * 1300, q: 5, vol: .05 * w, delay: .02 + r() * .08 }); }
    else { this.burst(.09, { freq: 300, type: 'lowpass', vol: .11 * w }); this.burst(.13, { freq: ground === 'grass' ? 3100 : 1300, sweep: .6, q: .8, vol: .03 * w, attack: .03 }); }
    if (paw) this.burst(.02, { freq: 2600 + r() * 700, q: 8, vol: .05, delay: .03 });
  }

  private open?: Soundscape;
  private openAt: readonly SoundSource[] | null = null;
  private deep = false;
  /** An open place instead of the dungeon's cavern air: wind and the things that sound on the board; null goes back indoors. */
  outdoors(sources: readonly SoundSource[] | null, deep = false) {
    this.openAt = sources; this.deep = deep; this.open?.stop(); this.open = undefined;
    if (sources && this.ctx) { this.stopAmbience(); this.open = new Soundscape(this.ctx, this.bus.ambience, this.noise, sources, deep); }
  }
  /** Where the view is, for an open place. */
  listen(ear: Ear) { if (this.openAt && !this.open) this.outdoors(this.openAt, this.deep); this.open?.listen(ear); }

  /** Effect of a scene of the book. The notes are given to the browser at once: `hushFoley` is what cuts them short. */
  foley(name: string, delay = 0) {
    if (!this.ctx) return;
    const bus = this.foleyBus ??= (() => { const g = this.ctx!.createGain(); g.connect(this.bus.effects); return g; })();
    for (const { f, d, v, q, low, at = 0, to, a, type, n = 1, gap = 0 } of FOLEY[name] ?? []) for (let i = 0; i < n; i++) {
      const o = { vol: v, attack: a, bus, delay: delay + at + i * gap };
      if (q) this.burst(d, { ...o, freq: f, q, sweep: to, type: low ? 'lowpass' : 'bandpass' }); else this.tone(f, d, { ...o, slide: to, type });
    }
  }
  /** The page has been turned: whatever was still sounding on it fades, and nothing left in it will start. */
  hushFoley() {
    const g = this.foleyBus;
    this.foleyBus = undefined;
    if (!g || !this.ctx) return;
    g.gain.setTargetAtTime(0, this.ctx.currentTime, .25);
    setTimeout(() => g.disconnect(), 1500);
  }

  /** One moment of a spell: its power gathering for `seconds`, or falling with `weight` (0 to 1). `pitch` tells two of the same school apart. */
  cast({ school, pitch, weight }: SpellVoice, part: 'charge' | 'land', seconds: number, pan = 0) {
    this.positioned(pan, () => {
      const t = Math.max(.25, seconds), w = weight, T = (f: number, d: number, o: Parameters<AudioService['tone']>[2] = {}) => this.tone(f * pitch, d, o), B = (d: number, o: Parameters<AudioService['burst']>[1] = {}) => this.burst(d, o);
      const swell = (f: number, vol: number, slide: number, type: OscillatorType = 'sine') => T(f, t + .12, { type, vol, slide, attack: t * .85 }), many = (n: number, over: number, f: (at: number, i: number) => void) => { for (let i = 0; i < n; i++) f(over * (i + Math.random() * .8) / n, i); };
      const thud = (f = 62) => { if (w > .15) { T(f, .3 + w * .5, { vol: .16 + .34 * w, slide: .5 }); B(.2 + w * .5, { freq: 340, type: 'lowpass', vol: .12 + .3 * w, sweep: .5 }); } };
      if (part === 'charge') switch (school) {
        case 'arcane': swell(330, .07, 2.4); swell(497, .04, 2.4, 'triangle'); many(6, t, (at, i) => T(1320 + i * 220, .16, { vol: .02, delay: at })); break;
        case 'fire': B(t + .1, { freq: 260, sweep: 3.4, type: 'lowpass', vol: .26, attack: t * .8 }); many(7, t, (at) => B(.03, { freq: 2200 + Math.random() * 1500, q: 5, vol: .1, delay: at })); break;
        case 'frost': swell(1500, .028, 1.5); B(t, { freq: 5200, q: 4, vol: .07, attack: t * .7 }); many(5, t, (at) => T(2600 + Math.random() * 1400, .05, { type: 'triangle', vol: .025, delay: at })); break;
        case 'storm': B(t, { freq: 190, sweep: 2, type: 'lowpass', vol: .3, attack: t * .7 }); many(6, t, (at) => B(.025, { freq: 4300, q: 2, vol: .14, delay: at })); break;
        case 'water': B(t, { freq: 420, sweep: 2.2, q: 1.5, vol: .2, attack: t * .7 }); many(7, t, (at, i) => T(300 + i * 60 + Math.random() * 120, .09, { vol: .05, slide: 1.8, delay: at })); break;
        case 'shade': swell(98, .1, .75); B(t, { freq: 900, sweep: .5, q: 3, vol: .12, attack: t * .8 }); T(139, t, { type: 'triangle', vol: .04, attack: t * .6 }); break;
        case 'light': for (const f of [262, 392, 523]) swell(f, .035, 1.0001); T(1046, t, { vol: .015, attack: t * .8 }); break;
        case 'bronze': swell(196, .06, 1.02, 'triangle'); B(t, { freq: 700, q: 6, vol: .05, attack: t * .8 }); break;
        case 'fold': swell(220, .05, 1.5, 'triangle'); swell(233, .05, .66, 'triangle'); B(t, { freq: 3000, sweep: .3, q: 8, vol: .07, attack: t * .8 }); break;
        case 'page': many(8, t, (at) => B(.05, { freq: 2400 + Math.random() * 1400, q: 1.5, vol: .1, delay: at, attack: .015 })); swell(370, .035, 1.4); break;
        case 'blood': many(3, t, (at) => { T(52, .16, { vol: .26, slide: .7, delay: at }); T(46, .18, { vol: .16, slide: .7, delay: at + .12 }); }); swell(147, .04, .9, 'sawtooth'); break;
        case 'iron': B(t, { freq: 240, sweep: 1.6, type: 'lowpass', vol: .28, attack: t * .7 }); swell(82, .06, 1.2, 'sawtooth'); break;
        default: B(t, { freq: 620, sweep: 1.7, q: 2, vol: .12, attack: t * .7 }); T(118, t, { type: 'triangle', vol: .05, attack: t * .6 });
      }
      else switch (school) {
        case 'arcane': thud(); [1318, 988, 659].forEach((f, i) => T(f, .5 + w * .5, { type: 'triangle', vol: .07, delay: i * .025, slide: .97 })); B(.22, { freq: 5200, sweep: .4, q: 3, vol: .16 }); break;
        case 'fire': thud(58); B(.6 + w * .5, { freq: 900, sweep: .22, type: 'lowpass', vol: .38 + .2 * w }); many(6, .7, (at) => B(.03, { freq: 1900 + Math.random() * 1800, q: 5, vol: .1, delay: .12 + at })); break;
        case 'frost': thud(74); many(7, .16, (at, i) => T(1700 + i * 330, .22, { type: 'triangle', vol: .045, delay: at })); B(.13, { freq: 3600, q: 2, vol: .28 }); B(.8, { freq: 6200, q: 3, vol: .06, delay: .1, sweep: .6 }); break;
        case 'storm': B(.07, { freq: 5200, q: .7, vol: .42 }); B(.7 + w, { freq: 260, sweep: .3, type: 'lowpass', vol: .42, delay: .035 }); T(48, .6 + w * .5, { vol: .28, slide: .6, delay: .03 }); many(4, .35, (at) => B(.02, { freq: 3800, q: 2, vol: .14, delay: at })); break;
        case 'water': thud(66); B(.5 + w * .4, { freq: 1500, sweep: .28, q: .8, vol: .34, attack: .02 }); many(9, .6, (at) => T(420 + Math.random() * 700, .07, { vol: .035, slide: 1.7, delay: .12 + at })); break;
        case 'shade': thud(50); B(.7, { freq: 700, sweep: .3, q: 2, vol: .22, attack: .04 }); T(104, .9, { type: 'triangle', vol: .08, slide: .7 }); T(147, .8, { vol: .05, slide: .7 }); break;
        case 'light': thud(98); [523, 659, 784, 1046].forEach((f, i) => T(f, .9 + w * .5, { vol: .065, delay: i * .055, attack: .02 })); break;
        case 'bronze': for (const [f, d, v] of [[196, 2.4, .1], [294, 1.9, .06], [470, 1.3, .05], [784, .8, .03]] as const) T(f, d, { vol: v + w * .03 }); B(.05, { freq: 1500, q: 3, vol: .16 }); break;
        case 'fold': thud(44); T(660, .34, { type: 'triangle', vol: .08, slide: .33 }); T(330, .34, { type: 'triangle', vol: .06, slide: 2.4 }); B(.12, { freq: 1200, q: 6, vol: .2, delay: .3 }); break;
        case 'page': many(11, .5, (at) => B(.045, { freq: 1900 + Math.random() * 2300, q: 1.4, vol: .13, delay: at, attack: .012 })); T(740, .7, { vol: .05, slide: .98 }); T(554, .8, { vol: .04 }); break;
        case 'blood': thud(54); B(.28, { freq: 620, sweep: .4, q: 1.2, vol: .3, attack: .015 }); T(156, .5, { type: 'sawtooth', vol: .04, slide: .5 }); break;
        case 'iron': thud(56); B(.7, { freq: 520, sweep: .4, type: 'lowpass', vol: .34 }); T(311, .7, { type: 'triangle', vol: .07 }); T(466, .5, { type: 'triangle', vol: .04 }); B(1, { freq: 5000, q: 1.5, vol: .07, delay: .12, attack: .1 }); break;
        default: thud(70); B(.14, { freq: 1300, q: 2, vol: .3 }); many(6, .3, (at) => B(.05, { freq: 700 + Math.random() * 900, q: 4, vol: .12, delay: .06 + at }));
      }
    });
  }

  play(name: Sfx, pan = 0) {
    this.positioned(pan, () => this.cue(name));
  }

  private cue(name: Sfx) {
    if (!this.ctx) return;
    switch (name) {
      case 'bell': for (const [f, d] of [[392, 2.2], [588, 1.6], [987, 1]] as const) this.tone(f, d, { type: 'sine', vol: 0.09 }); break;
      case 'click': this.tone(660, 0.06, { type: 'triangle', vol: 0.12 }); this.burst(0.03, { freq: 3000, vol: 0.05 }); break;
      case 'hover': this.tone(880, 0.03, { type: 'sine', vol: 0.03 }); break;
      case 'parchment':
        this.burst(.29,{freq:1100,sweep:2.6,q:1.4,vol:.09});
        this.burst(.19,{freq:3400,sweep:.48,q:1,vol:.045,delay:.12});
        this.burst(.055,{freq:390,type:'lowpass',vol:.13,delay:.31});
        break;
      case 'step': this.burst(0.07, { freq: 300 + Math.random() * 120, q: 2, vol: 0.12, type: 'lowpass' }); break;
      case 'sword': this.burst(0.18, { freq: 3500, sweep: 0.4, q: 4, vol: 0.18 }); this.tone(1400, 0.25, { type: 'triangle', vol: 0.05, delay: 0.05, detune: 30 }); break;
      case 'heavy': this.tone(70, 0.4, { type: 'sine', vol: 0.5, slide: 0.5 }); this.burst(0.3, { freq: 400, type: 'lowpass', vol: 0.35 }); break;
      case 'crash': // a wall comes down: the blow, the roar of stone, the last pieces
        this.tone(48, 1.4, { type: 'sine', vol: 0.5, slide: 0.5 }); this.burst(1.6, { freq: 320, type: 'lowpass', vol: 0.5, sweep: 0.4 });
        for (let i = 0; i < 9; i++) this.burst(0.08, { freq: 500 + Math.random() * 900, q: 3, vol: 0.12, delay: 0.5 + i * 0.13 + Math.random() * 0.1 });
        break;
      case 'arrow':
        this.tone(310, .16, {type:'triangle', slide:.45, vol:.083});
        this.burst(.25, {freq:3200, sweep:.25, q:5, vol:.14, delay:.035});
        break;
      case 'magic': this.tone(520, 0.5, { type: 'sine', vol: 0.12, slide: 2 }); this.tone(780, 0.5, { type: 'triangle', vol: 0.06, slide: 2, detune: 8 }); this.burst(0.4, { freq: 5000, q: 8, vol: 0.05 }); break;
      case 'fire': this.burst(0.8, { freq: 600, sweep: 0.3, type: 'lowpass', vol: 0.45, attack: 0.02 }); this.tone(90, 0.6, { vol: 0.3, slide: 0.6 }); break;
      case 'grow': // wood under strain: a groan that climbs, fibres giving way one by one, earth falling
        this.tone(46, 1.9, { type: 'sawtooth', vol: .1, slide: 1.7, attack: .35 });
        this.tone(71, 1.7, { type: 'triangle', vol: .13, slide: 1.45, attack: .3, detune: 14 });
        for (let i = 0; i < 11; i++) this.burst(.045, { freq: 420 + Math.random() * 900, q: 9, vol: .2, delay: .08 + i * .15 + Math.random() * .08 });
        this.burst(1.5, { freq: 340, type: 'lowpass', vol: .26, attack: .25 });
        break;
      case 'wood': this.burst(.07, { freq: 760, q: 5, vol: .42 }); this.tone(172, .12, { type: 'triangle', vol: .24, slide: .6 }); this.burst(.05, { freq: 1500, q: 9, vol: .16, delay: .05 }); break;
      case 'snap': // a trunk breaking: the crack, the splinters, the weight coming down, the sap
        this.burst(.09, { freq: 1300, q: 2, vol: .7 }); this.burst(.3, { freq: 520, sweep: .4, vol: .5, delay: .03 });
        for (let i = 0; i < 9; i++) this.burst(.04, { freq: 700 + Math.random() * 1900, q: 8, vol: .2, delay: .08 + Math.random() * .55 });
        this.tone(64, .7, { vol: .34, slide: .5, delay: .16 }); this.burst(.6, { freq: 240, type: 'lowpass', vol: .24, delay: .3, attack: .08 });
        break;
      case 'beat': this.tone(52, .2, { vol: .3, slide: .7 }); this.tone(46, .26, { vol: .22, slide: .7, delay: .24 }); break;
      case 'chant': { // one voice in a stone room: a phrase that never lands on its last note, and the room answering a fifth below
        const at = [0, .62, 1.05, 1.5, 2.3], notes = [440, 466.2, 440, 392, 415.3];
        notes.forEach((f, i) => { for (const [h, v] of [[1, .05], [2, .018], [3, .009]] as const) this.tone(f * h, i === 4 ? 1.9 : .75, { vol: v, attack: .16, delay: at[i], detune: (i % 2 ? 7 : -5) * h }); });
        this.tone(146.8, 3.8, { type: 'triangle', vol: .045, attack: 1.1 }); this.tone(220, 3.4, { vol: .03, attack: 1.3, detune: 9 });
        break;
      }
      case 'spill': // something thick poured from high up, and the floor drinking it
        this.tone(170, .34, { vol: .2, slide: .42 }); this.burst(.5, { freq: 620, sweep: .4, q: 1.3, vol: .22, attack: .04 });
        for (let i = 0; i < 6; i++) this.tone(260 + Math.random() * 420, .09, { vol: .06, slide: 1.7, delay: .1 + Math.random() * .5 });
        break;
      case 'glass': // a stopper, thick glass in a cage of brass, and what is in it
        for (const [f, d] of [[1870, .5], [2810, .34], [4230, .2]] as const) this.tone(f * (.97 + Math.random() * .06), d, { vol: .035 });
        this.burst(.05, { freq: 2600, q: 9, vol: .12 }); for (let i = 0; i < 4; i++) this.tone(340 + Math.random() * 300, .08, { vol: .05, slide: 1.8, delay: .08 + Math.random() * .3 });
        break;
      case 'valve': // a wheel on a dry thread, then pressure finding its way
        for (let i = 0; i < 5; i++) this.tone(410 + Math.random() * 90, .13, { type: 'sawtooth', vol: .022, slide: 1.25, attack: .03, delay: i * .16 });
        for (let i = 0; i < 4; i++) this.burst(.12, { freq: 210, type: 'lowpass', vol: .3, delay: .5 + i * .3 }); this.burst(1.1, { freq: 3800, sweep: .5, q: .7, vol: .08, attack: .25, delay: .6 });
        break;
      case 'steam': // three lids thrown back, one after the other
        this.burst(.12, { freq: 900, q: 5, vol: .3 }); for (let i = 0; i < 3; i++) { this.burst(.09, { freq: 1500, q: 8, vol: .2, delay: .35 + i * .3 }); this.burst(1.7, { freq: 5200, sweep: .3, q: .5, vol: .16, attack: .05, delay: .38 + i * .3 }); }
        break;
      case 'sluice': // iron in its grooves and a head of water let go
        for (let i = 0; i < 6; i++) this.burst(.05, { freq: 1900, q: 11, vol: .12, delay: i * .17 }); this.tone(74, 1.2, { type: 'sawtooth', vol: .05, slide: 1.4, attack: .2 });
        this.burst(2.4, { freq: 760, sweep: 1.6, q: .5, vol: .24, attack: .6, delay: .5 });
        break;
      case 'boil': for (let i = 0; i < 11; i++) this.tone(130 + Math.random() * 260, .11, { vol: .07, slide: 1.9, delay: Math.random() * .8 }); this.burst(.9, { freq: 420, type: 'lowpass', vol: .12, attack: .2 }); break;
      case 'pressure': // chains taking the strain, and a note from the iron that should not be there
        this.tone(58, 1.9, { type: 'sawtooth', vol: .13, slide: 1.5, attack: .4 }); this.tone(233, 1.7, { type: 'triangle', vol: .06, slide: 1.12, attack: .5 }); this.tone(247, 1.7, { type: 'triangle', vol: .05, slide: 1.12, attack: .5 });
        for (let i = 0; i < 9; i++) this.burst(.04, { freq: 2300, q: 12, vol: .1, delay: .1 + i * .11 + Math.random() * .04 });
        break;
      case 'hoist': // a chain over its sheaves for as long as the platform takes
        for (let i = 0; i < 13; i++) this.burst(.05, { freq: 1700 + (i % 2) * 500, q: 10, vol: .13, delay: i * .12 }); this.tone(66, 1.6, { type: 'sawtooth', vol: .06, attack: .15 }); this.burst(.2, { freq: 160, type: 'lowpass', vol: .45, delay: 1.6 });
        break;
      case 'grave': // a slab pushed from under, earth running off it, nails
        this.tone(58, .9, { type: 'sawtooth', vol: .1, slide: 1.3, attack: .12 }); this.burst(1.1, { freq: 300, sweep: 1.5, type: 'lowpass', vol: .4, attack: .15 });
        for (let i = 0; i < 7; i++) this.burst(.05, { freq: 1900 + Math.random() * 1700, q: 8, vol: .1, delay: .25 + i * .1 + Math.random() * .05 });
        break;
      case 'growl': // breath through a wet throat, then the snap of the jaw
        this.tone(74, .55, { type: 'sawtooth', vol: .13, slide: 1.35, attack: .08 }); this.tone(79, .55, { type: 'sawtooth', vol: .09, slide: 1.3, attack: .1, detune: 35 });
        this.burst(.5, { freq: 420, sweep: 2.1, q: 1.6, vol: .24, attack: .1 }); this.burst(.05, { freq: 1500, q: 4, vol: .22, delay: .5 });
        break;
      case 'caw': for (const at of [0, .2]) { this.tone(640, .16, { type: 'sawtooth', vol: .045, slide: .72, attack: .015, delay: at }); this.burst(.16, { freq: 1500, sweep: .7, q: 3, vol: .13, delay: at }); } break;
      case 'frost': this.burst(0.6, { freq: 6000, q: 3, vol: 0.12, sweep: 0.5 }); this.tone(1800, 0.5, { type: 'sine', vol: 0.05, slide: 0.7 }); break;
      case 'heal': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.6, { type: 'sine', vol: 0.08, delay: i * 0.07, attack: 0.02 })); break;
      case 'shield': this.tone(300, 0.35, { type: 'triangle', vol: 0.15, slide: 1.5 }); this.tone(600, 0.35, { type: 'sine', vol: 0.06, delay: 0.04 }); break;
      case 'cut': this.burst(.11, { freq: 5200, sweep: .5, q: 5, vol: .17 }); this.tone(2300, .12, { type: 'triangle', vol: .03, delay: .03 }); break;
      case 'chop': this.burst(.13, { freq: 2100, sweep: .35, q: 2, vol: .2 }); this.burst(.09, { freq: 520, type: 'lowpass', vol: .4, delay: .09 }); this.tone(105, .2, { vol: .22, slide: .6, delay: .09 }); break;
      case 'reap': this.burst(.42, { freq: 1500, sweep: 2.6, q: 3, vol: .19, attack: .16 }); this.tone(1750, .5, { type: 'triangle', vol: .035, delay: .26, slide: .9 }); break;
      case 'blunt': this.burst(.09, { freq: 620, type: 'lowpass', vol: .5 }); this.tone(124, .22, { vol: .34, slide: .45 }); this.tone(690, .3, { type: 'triangle', vol: .035, delay: .01 }); break;
      case 'chain': // links running out one after another, then the weight at the end of them
        for (let i = 0; i < 7; i++) this.burst(.035, { freq: 2700 + Math.random() * 1800, q: 11, vol: .15, delay: i * .034 });
        this.burst(.1, { freq: 560, type: 'lowpass', vol: .42, delay: .25 }); this.tone(98, .24, { vol: .28, slide: .5, delay: .25 }); break;
      case 'thrust': this.burst(.16, { freq: 1100, sweep: 3.2, q: 3, vol: .15, attack: .05 }); this.burst(.06, { freq: 2600, q: 4, vol: .19, delay: .13 }); break;
      case 'quarrel': // the latch, the steel arms, the bolt gone
        this.burst(.03, { freq: 2400, q: 7, vol: .22 }); this.tone(168, .2, { type: 'sawtooth', vol: .075, slide: .5, delay: .025 }); this.burst(.17, { freq: 2600, sweep: .3, q: 4, vol: .16, delay: .04 }); break;
      case 'gunshot': // the flint, the powder, the echo coming back from the walls
        this.burst(.03, { freq: 3800, q: 6, vol: .13 }); this.burst(.24, { freq: 1500, sweep: .16, type: 'lowpass', vol: .85, delay: .035 }); this.tone(74, .42, { vol: .5, slide: .4, delay: .035 });
        this.burst(1.1, { freq: 460, sweep: .5, type: 'lowpass', vol: .17, delay: .15, attack: .06 }); break;
      case 'sling': this.burst(.2, { freq: 900, sweep: 2.4, q: 3, vol: .14, attack: .1 }); this.burst(.04, { freq: 1900, q: 3, vol: .22, delay: .19 }); break;
      case 'whirr': for (let i = 0; i < 4; i++) this.burst(.075, { freq: 780 + i * 90, sweep: 1.5, q: 3, vol: .16, attack: .03, delay: i * .075 }); break;
      case 'drink': for (let i = 0; i < 3; i++) this.tone(230 + i * 45, .11, { vol: .12, slide: 1.8, delay: .05 + i * .17 }); this.burst(.04, { freq: 1300, q: 5, vol: .13 }); break;
      case 'eat': for (let i = 0; i < 4; i++) this.burst(.06, { freq: 1100 + Math.random() * 900, q: 2, vol: .17, delay: i * .13 }); break;
      case 'shatter': // a clay flask on the flags: the crack, the shards, what it carried catching
        this.burst(.07, { freq: 2300, q: 2, vol: .45 }); for (let i = 0; i < 8; i++) this.burst(.03, { freq: 3200 + Math.random() * 3400, q: 12, vol: .15, delay: .03 + Math.random() * .3 });
        this.burst(.55, { freq: 520, sweep: .4, type: 'lowpass', vol: .4, delay: .05 }); break;
      case 'device': for (let i = 0; i < 5; i++) this.burst(.025, { freq: 1700 + (i % 2) * 700, q: 9, vol: .15, delay: i * .075 }); this.tone(415, .3, { type: 'triangle', vol: .055, delay: .4, slide: 1.25 }); break;
      case 'tool': this.burst(.2, { freq: 850, sweep: 1.6, q: 2, vol: .15 }); this.burst(.05, { freq: 1500, q: 5, vol: .25, delay: .21 }); break;
      case 'whisper': // a handful of something let go, and a breath that is nobody's
        this.burst(.75, { freq: 2300, sweep: 1.7, q: 2.5, vol: .12, attack: .25 }); this.tone(311, .9, { vol: .05, attack: .3, slide: .94 }); this.tone(466, .8, { vol: .025, attack: .35, detune: 14 }); break;
      case 'gear': this.burst(.03, { freq: 2100, q: 6, vol: .1 }); this.tone(587, .18, { type: 'triangle', vol: .05, delay: .02 }); break;
      case 'relic': // an old bronze that answers its bearer: a true fifth, opening
        for (const [f, v, d] of [[147, .15, 0], [220, .09, .05], [440, .055, .1], [659, .035, .16]] as const) this.tone(f, 1.3, { vol: v, attack: .03, delay: d }); this.burst(.3, { freq: 4200, q: 6, vol: .05, attack: .08 }); break;
      case 'hollow': // the same bronze in the herald's hand: the fifth is a tritone, and it closes
        for (const [f, v, d] of [[139, .16, 0], [196, .1, .04], [392, .05, .09]] as const) this.tone(f, 1.4, { type: 'triangle', vol: v, slide: .82, attack: .05, delay: d, detune: 12 }); this.burst(.9, { freq: 900, sweep: .3, q: 2, vol: .15, attack: .2 }); break;
      case 'hush': // it falls silent: the note is cut short, dust, and a dead tap
        this.tone(220, .5, { vol: .13, slide: .45 }); this.tone(330, .32, { vol: .06, slide: .4 }); this.burst(.7, { freq: 700, sweep: .3, type: 'lowpass', vol: .16, delay: .1, attack: .1 }); this.burst(.04, { freq: 420, q: 3, vol: .32, delay: .62 }); break;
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
      case 'diceSettle':
        this.tone(160, .095, {type:'triangle', slide:.62, vol:.095});
        this.burst(.055, {freq:1260, q:3, vol:.13});
        break;
      case 'roar': this.tone(55, 1.8, { type: 'sawtooth', vol: 0.18, attack: 0.15, slide: 0.7 }); this.tone(82, 1.6, { type: 'sawtooth', vol: 0.12, attack: 0.2, detune: 20 }); this.burst(1.8, { freq: 300, type: 'lowpass', vol: 0.4, attack: 0.2 }); break;
      case 'victory': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 1.6, { type: 'triangle', vol: 0.1, delay: i * 0.18, attack: 0.04, bus: this.bus.music })); break;
      case 'defeat': [294, 277, 233, 196].forEach((f, i) => this.tone(f, 1.4, { type: 'sine', vol: 0.12, delay: i * 0.35, attack: 0.1, bus: this.bus.music })); break;
      case 'turn': this.tone(392, 0.4, { type: 'triangle', vol: 0.08 }); this.tone(587, 0.5, { type: 'triangle', vol: 0.06, delay: 0.12 }); break;
      case 'cover': this.burst(0.9, { freq: 260, sweep: 2, type: 'lowpass', vol: 0.3, attack: 0.3 }); this.tone(74, 0.5, { vol: 0.3, slide: 0.6, delay: 1 }); this.burst(0.2, { freq: 420, type: 'lowpass', vol: 0.3, delay: 1 }); break;
      case 'stamp': this.tone(92, 0.22, { vol: 0.35, slide: 0.6 }); this.burst(0.12, { freq: 700, type: 'lowpass', vol: 0.25 }); break;
      case 'spell': // 1.25 s filling up over quickening beats (BLAST in ui/intro/book-stage.ts), then the blast, the ring it leaves and the iron coming down
        this.tone(70, 1.3, { type: 'sawtooth', vol: .09, slide: 5, attack: 1.05 });
        this.tone(220, 1.3, { vol: .12, slide: 4, attack: 1.15 });
        this.burst(1.3, { freq: 500, sweep: 9, q: 3, vol: .16, attack: 1.2 });
        for (const at of [0, .39, .68, .91, 1.08]) this.tone(58, .2, { vol: .3 + at * .25, slide: .6, delay: at });
        this.burst(.9, { freq: 2400, sweep: .12, type: 'lowpass', vol: .8, delay: 1.25 });
        this.tone(52, 1.3, { vol: .7, slide: .45, delay: 1.25 });
        [587, 880, 1319].forEach((f, i) => this.tone(f, 1.9, { vol: .05, delay: 1.27 + i * .03, detune: i * 6 }));
        for (let i = 0; i < 7; i++) this.burst(.05, { freq: 1500 + Math.random() * 2400, q: 12, vol: .12, delay: 1.6 + Math.random() * .6 });
        break;
      case 'plunder': // a lid forced, boards giving, coin and crockery
        this.tone(118, .5, { type: 'sawtooth', vol: .06, slide: 1.5, attack: .12 }); this.burst(.08, { freq: 720, q: 3, vol: .5, delay: .42 });
        for (let i = 0; i < 6; i++) this.burst(.05, { freq: 500 + Math.random() * 1500, q: 6, vol: .2, delay: .46 + Math.random() * .35 });
        for (let i = 0; i < 5; i++) this.tone(2100 + Math.random() * 1500, .12, { type: 'triangle', vol: .035, delay: .7 + Math.random() * .4 });
        break;
      case 'rescue': // cloth and breath, then a small light
        this.burst(.5, { freq: 900, sweep: .6, q: .7, vol: .09, attack: .12 }); [330, 440, 554, 659].forEach((f, i) => this.tone(f, 1.6, { vol: .055, delay: .35 + i * .16, attack: .08 }));
        break;
      case 'error': this.tone(180, 0.18, { type: 'square', vol: 0.05 }); break;
    }
  }

  // ------------------------------------------------------------------ ambience & music
  setDungeon(id: string) {
    if (this.dungeon === id) return;
    this.dungeon = id;
    if (this.ambientSources.length) { this.stopAmbience(); this.startAmbience(); }
  }

  /** How far a rite has gone (0–1): the more, the oftener it is heard through the walls. */
  rite = 0;

  private roar?: { src: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode };
  /** The roar of falling water nearby (0–1, by how close the view is): band-limited noise that swells and fades smoothly. */
  setRoar({ level, pan: side }: { level: number; pan: number }) {
    if (!this.ctx || (!this.roar && level <= 0)) return;
    if (!this.roar) {
      const ctx = this.ctx, src = ctx.createBufferSource(), hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = this.noise;
      src.loop = true;
      hi.type = 'highpass'; hi.frequency.value = 140;
      lo.type = 'lowpass'; lo.frequency.value = 950;
      gain.gain.value = 0;
      src.connect(hi).connect(lo).connect(gain).connect(pan).connect(this.bus.ambience);
      src.start();
      this.roar = { src, gain, pan };
    }
    this.roar.gain.gain.setTargetAtTime(level * 0.45, this.ctx.currentTime, 0.6);
    this.roar.pan.pan.setTargetAtTime(side, this.ctx.currentTime, 0.4);
  }

  private stopAmbience() {
    clearTimeout(this.ambientTimer);
    this.ambientSources.forEach(source => source.stop());
    this.ambientSources = [];
    this.sceneGain = undefined;
  }

  startAmbience() {
    if (!this.ctx || this.ambientSources.length || this.openAt) return;
    const ctx = this.ctx;
    const forge = this.dungeon === 'drowned_forges', sanctuary = this.dungeon === 'hollow_sanctum', gully = this.dungeon === 'root_gully', heart = this.dungeon === 'sap_heart';
    // low cavern wind
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = forge ? 390 : sanctuary ? 165 : gully ? 460 : 220;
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
    this.ambientSources.push(src, lfo);
    // drone
    for (const fr of forge ? [36.7, 73.8] : sanctuary ? [55, 82.4, 110.3] : [41, 61.7]) {
      const o = ctx.createOscillator();
      o.frequency.value = fr;
      const og = ctx.createGain();
      og.gain.value = 0.05;
      o.connect(og).connect(this.bus.ambience);
      o.start();
      this.ambientSources.push(o);
    }
    // water drips and distant fire crackle
    const drip = () => {
      if (!this.ctx) return;
      if (gully || heart) { // wood that strains and grows, embers of the torches, and something far off that howls
        const bus = this.bus.ambience, r = Math.random, low = 58 + r() * 44;
        this.tone(low, 1.1 + r(), { type: 'sawtooth', vol: .022, slide: 1.2 + r() * .4, attack: .35, bus });
        for (let i = 0; i < 3; i++) this.burst(.04, { freq: 420 + r() * 700, q: 9, vol: .07, delay: .3 + r(), bus });
        for (let i = 0; i < 3; i++) this.burst(.03, { freq: 1600 + r() * 2400, q: 3, vol: .035, delay: r() * 1.5, bus });
        if (gully && r() < .22) for (const h of [1, 2.01]) this.tone(290 * h, 2.2, { vol: .02 / h, slide: 1.35, attack: .7, bus });
        if (heart) this.tone(38, 2.6, { vol: .09, slide: 1.15, attack: 1.1, bus });
        this.ambientTimer = setTimeout(drip, 1600 + r() * 3800);
        return;
      }
      if (this.rite > 0 && Math.random() < .12 + .3 * this.rite) this.cue('chant');
      const f0 = 900 + Math.random() * 900;
      this.tone(f0, 0.18, { type: 'sine', vol: 0.05, slide: 1.8, bus: this.bus.ambience });
      if (Math.random() < 0.5) this.burst(0.03, { freq: 2500, q: 2, vol: 0.03, bus: this.bus.ambience, delay: Math.random() * 0.5 });
      if (forge) {
        for(const harmonic of [1,2.77,4.16]) this.tone(135*harmonic, 1.3, {vol:.024/harmonic, bus:this.bus.ambience});
        this.burst(.65,{freq:1500, sweep:.25, vol:.055, bus:this.bus.ambience});
      } else if (sanctuary) {
        this.tone(Math.random()<.5?329.6:493.9, 2.4, {vol:.032, attack:.52, bus:this.bus.ambience});
      } else {
        this.burst(.4, {freq:460, vol:.07, attack:.06, bus:this.bus.ambience});
      }
      this.ambientTimer = setTimeout(drip, 1800 + Math.random() * 5000);
    };
    this.ambientTimer = setTimeout(drip, 1500);
  }

  /** Ambience of a campaign-book scene: filtered wind plus the small sounds of the place. Null silences it. */
  setScene(scene: Ambience | null) {
    if (this.scene === scene) return;
    this.scene = scene;
    // the old place fades under the new one instead of cutting
    const old = this.ambientSources, oldGain = this.sceneGain;
    this.ambientSources = [];
    clearTimeout(this.ambientTimer);
    if (oldGain && this.ctx) { oldGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); setTimeout(() => old.forEach((x) => x.stop()), 1600); } else old.forEach((x) => x.stop());
    this.sceneGain = undefined;
    if (!this.ctx || !scene) return;
    const ctx = this.ctx, bus = this.bus.ambience;
    const [freq, level] = { hearth: [240, .2], wind: [520, .42], forest: [380, .3], water: [760, .26], cavern: [190, .4], market: [300, .22] }[scene];
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), sway = ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    f.type = 'lowpass';
    f.frequency.value = freq;
    lfo.frequency.value = scene === 'water' ? .22 : .09;
    sway.gain.value = freq * .45;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(level, ctx.currentTime + 1.5);
    lfo.connect(sway).connect(f.frequency);
    src.connect(f).connect(g).connect(bus);
    src.start();
    lfo.start();
    this.ambientSources.push(src, lfo);
    this.sceneGain = g;
    const detail = () => {
      const r = Math.random;
      if (scene === 'hearth') for (let i = 0; i < 3; i++) this.burst(.03 + r() * .05, { freq: 1400 + r() * 2600, q: 3, vol: .05 + r() * .07, delay: r(), bus });
      else if (scene === 'water') this.tone(620 + r() * 500, .16, { slide: 1.7, vol: .04, bus });
      else if (scene === 'cavern') this.tone(900 + r() * 800, .18, { slide: 1.8, vol: .045, bus });
      else if (scene === 'market') { const hit = 900 + r() * 260; for (const h of [1, 2.76]) this.tone(hit * h, .7, { vol: .022 / h, bus }); }
      else if (scene === 'forest') this.tone(96 + r() * 40, .7, { type: 'sawtooth', slide: 1.25, vol: .012, attack: .2, bus });
      this.ambientTimer = setTimeout(detail, scene === 'hearth' ? 350 + r() * 900 : 1800 + r() * 4200);
    };
    this.ambientTimer = setTimeout(detail, 900);
  }

  /** The title theme streams from its file; it fades out, and always starts from the beginning. */
  private playTitle(on: boolean) {
    const ctx = this.ctx!;
    clearTimeout(this.titleTimer);
    if (on && !this.title) {
      const player = new Audio('assets/music/title.ogg'), gain = ctx.createGain();
      player.loop = true;
      gain.gain.value = 0;
      ctx.createMediaElementSource(player).connect(gain).connect(this.bus.music);
      this.title = { player, gain };
    }
    if (!this.title) return;
    const { player, gain } = this.title;
    gain.gain.setTargetAtTime(on ? 2.6 : 0, ctx.currentTime, on ? 0.05 : 0.5);
    if (on) void player.play().catch(() => {}); // refused without a gesture: the next unlock() tries again
    else this.titleTimer = setTimeout(() => { player.pause(); player.currentTime = 0; }, 2500);
  }

  /** The music of a scene, bar by bar while it is the one asked for. */
  private playTheme(name: Music) {
    const { bar, chords, pad = ['sine', .05], tune, pluck = ['sine', .05, 1], drone, hits = [] } = THEMES[name], bus = this.bus.music;
    let i = 0;
    const step = () => {
      if (!this.ctx || this.musicMood !== name) return;
      for (const f of chords?.[i % chords.length] ?? []) this.tone(f, bar * 1.15, { type: pad[0], vol: pad[1], attack: bar * .3, bus, detune: Math.random() * 6 });
      if (drone) this.tone(drone, bar * 1.2, { vol: .018, attack: bar * .4, bus });
      const notes = tune?.[i % tune.length] ?? [];
      notes.forEach((f, n) => { if (f) this.tone(f, pluck[2], { type: pluck[0], vol: pluck[1], attack: .02, delay: (n / notes.length) * bar, bus }); });
      for (const h of hits) { this.tone(62, .3, { vol: .16, slide: .6, delay: h * bar, bus }); this.burst(.1, { freq: 240, type: 'lowpass', vol: .1, delay: h * bar, bus }); }
      i++;
      this.musicTimer = setTimeout(step, bar * 1000);
    };
    step();
  }

  setMusic(mood: Mood) {
    if (mood === 'none') { this.stopAmbience(); this.outdoors(null); }
    this.theme(mood);
  }
  /** Changes the music and leaves the ambience alone. */
  theme(mood: Mood) {
    this.pendingMood = mood;
    if (!this.ctx || mood === this.musicMood) return;
    this.musicMood = mood;
    if (this.musicTimer) clearTimeout(this.musicTimer);
    this.playTitle(mood === 'title');
    if (mood === 'none' || mood === 'title') return;
    if (mood !== 'explore' && mood !== 'boss') return this.playTheme(mood);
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
