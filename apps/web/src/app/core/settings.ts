import { Injectable, effect, signal } from '@angular/core';
import { HERO_IDS, validParty, type HeroId, type Lang } from '@aoth/game-core';
import type { Quality } from '../render/art/contracts';
import { lang, t } from './i18n';

export type DiceSpeed = 'normal' | 'fast' | 'skip';

export function graphicsPreset(quality: Quality) {
  const full = quality !== 'low';
  const fine = quality === 'high' || quality === 'ultra';
  return {
    renderScale: quality === 'ultra' ? 1.15 : full ? 1 : 0.8,
    antialias: full, shadows: full, ambientOcclusion: full, bloom: full,
    particles: full, detailedTextures: full, dynamicLighting: full, smoothAnimation: full,
    // the lens of the outdoor maps, each part on its own switch
    colorGrading: full, tiltShift: full, vignette: full, filmGrain: fine, dither: full,
  };
}
export type Graphics = ReturnType<typeof graphicsPreset>;
const fields = Object.keys(graphicsPreset('medium')) as (keyof Graphics)[];
export function graphicsKey(s: Graphics) { return fields.map(key => s[key]).join('/'); }

export interface Settings extends Graphics {
  nickname: string;
  music: number;
  effects: number;
  ambience: number;
  /** Narrator of the campaign book: volume, and whether pages are read aloud at all. */
  voice: number;
  narration: boolean;
  quality: Quality;
  reducedMotion: boolean;
  /** Strength of combat effects (trails, flashes, sparks, hit pauses), 0 to 1. */
  vfx: number;
  cameraShake: boolean;
  cinematicCamera: boolean;
  diceSpeed: DiceSpeed;
  showGrid: boolean;
  cutawayWalls: boolean;
  /** The demonstration goes on by itself after a while without touching anything. */
  demoResume: boolean;
  lang: Lang;
  /** Company for games on this device and for new campaign books. */
  party: HeroId[];
  /** Okabe–Ito palette for overlays and highlights (no red/green pairs). */
  colorblind: boolean;
}

const KEY = 'aoth.settings.v1';
const DEFAULTS: Settings = {
  ...graphicsPreset('medium'), cinematicCamera: true,
  nickname: '', music: 0.5, effects: 0.8, ambience: 0.6, voice: 0.9, narration: true, quality: 'medium',
  reducedMotion: false, vfx: 1, cameraShake: true, diceSpeed: 'normal', showGrid: true, cutawayWalls: true, demoResume: true,
  lang: typeof navigator !== 'undefined' && !/^es\b/i.test(navigator.language) ? 'en' : 'es', colorblind: false, party: [...HERO_IDS],
};

function load(): Settings {
  const prefersReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const quality = ['low','medium','high','ultra'].includes(saved.quality) ? saved.quality : DEFAULTS.quality;
      const result = { ...DEFAULTS, ...graphicsPreset(quality), ...saved, quality };
      // saved before the bloom switch reached the outdoor maps, which glowed on medium whatever it said
      if (quality === 'medium' && !('colorGrading' in saved)) result.bloom = true;
      result.renderScale = Number.isFinite(result.renderScale) ? Math.min(1.25, Math.max(.6, result.renderScale)) : graphicsPreset(quality).renderScale;
      if (!Array.isArray(result.party) || !validParty(result.party)) result.party = [...HERO_IDS];
      result.vfx = Number.isFinite(result.vfx) ? Math.min(1, Math.max(0, result.vfx)) : 1;
      return result;
    }
  } catch { /* corrupted settings fall back to defaults */ }
  return { ...DEFAULTS, reducedMotion: prefersReduced };
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  readonly value = signal<Settings>(load());

  constructor() {
    lang.set(this.value().lang); // before the first render, so no Spanish flash for English players
    effect(() => {
      try { localStorage.setItem(KEY, JSON.stringify(this.value())); } catch { /* private mode */ }
    });
    effect(() => {
      const l = this.value().lang === 'en' ? 'en' : 'es';
      lang.set(l);
      document.documentElement.lang = l;
      document.title = `${t('title')} — ${t('subtitle')}`;
    });
  }

  patch(p: Partial<Settings>) { this.value.update((v) => ({ ...v, ...(p.quality ? graphicsPreset(p.quality) : {}), ...p })); }
  get s() { return this.value(); }
}
