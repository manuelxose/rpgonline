import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { cueFor, type Beat, type NarrationCue, type NarrationManifest } from '@aoth/game-core';
import { AudioService } from './audio';
import { DEV } from './env';
import { SettingsService } from './settings';

const BASE = 'assets/narration/ashes/es/';

/**
 * The narrator of the campaign book: one voice for the whole app, so two recordings never overlap.
 * Recordings are prepared beforehand (art/scripts/narration_build.py) and read from the manifest; nothing is generated
 * while playing. Without a recording, or with narration off, pages simply pace themselves.
 * Each reader hears the page in front of them: the shared campaign only decides which page that is.
 */
@Injectable({ providedIn: 'root' })
export class NarrationService {
  private settings = inject(SettingsService);
  private audio = inject(AudioService);
  private manifest = signal<NarrationManifest | null>(null);
  private player = new Audio();
  /** Recording loaded, or null. */
  readonly cue = signal<NarrationCue | null>(null);
  readonly state = signal<'idle' | 'playing' | 'paused' | 'ended'>('idle');
  /** Seconds into the recording. */
  readonly time = signal(0);
  readonly speaking = computed(() => this.state() === 'playing');
  /** The manifest has been read (or found missing). */
  readonly loaded = signal(false);

  constructor() {
    fetch(BASE + 'manifest.json').then((r) => (r.ok ? r.json() : null)).then((m) => this.manifest.set(m), () => this.manifest.set(null)).finally(() => this.loaded.set(true));
    this.player.preload = 'auto';
    this.player.addEventListener('timeupdate', () => this.time.set(this.player.currentTime));
    this.player.addEventListener('ended', () => { this.time.set(this.player.duration || this.time()); this.state.set('ended'); });
    this.player.addEventListener('error', () => { if (this.cue()) this.stop(); });
    effect(() => { this.player.volume = Math.min(1, Math.max(0, this.settings.s.voice)); });
    effect(() => { if (!this.settings.s.narration) this.stop(); });
    effect(() => this.audio.duck(this.speaking()));
    if (DEV) (window as unknown as { __aothNarration?: unknown }).__aothNarration = this;
  }

  /** The recording that tells exactly these paragraphs, if any and if narration is on. */
  find(id: string, beats: readonly Beat[]): NarrationCue | null {
    return this.settings.s.narration ? cueFor(this.manifest(), id, beats) : null;
  }

  play(cue: NarrationCue) {
    this.stop();
    this.cue.set(cue);
    this.player.src = BASE + cue.src;
    this.player.currentTime = 0;
    this.resume();
  }
  pause() { if (this.state() === 'playing') { this.player.pause(); this.state.set('paused'); } }
  resume() {
    if (!this.cue() || this.state() === 'ended') return;
    this.state.set('playing');
    // autoplay refused (no gesture yet): the page goes on without voice
    void this.player.play().catch(() => { if (this.state() === 'playing') this.stop(); });
  }
  stop() {
    this.player.pause();
    this.player.removeAttribute('src');
    this.player.load();
    this.cue.set(null);
    this.time.set(0);
    this.state.set('idle');
  }
}
