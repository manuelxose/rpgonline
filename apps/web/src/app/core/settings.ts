import { Injectable, effect, signal } from '@angular/core';
import type { Lang } from '@aoth/game-core';
import type { Quality } from '../render/art/contracts';
import { lang, t } from './i18n';

export type DiceSpeed = 'normal' | 'fast' | 'skip';

export interface Settings {
  nickname: string;
  music: number;
  effects: number;
  ambience: number;
  quality: Quality;
  reducedMotion: boolean;
  cameraShake: boolean;
  diceSpeed: DiceSpeed;
  showGrid: boolean;
  cutawayWalls: boolean;
  lang: Lang;
  /** Okabe–Ito palette for overlays and highlights (no red/green pairs). */
  colorblind: boolean;
}

const KEY = 'aoth.settings.v1';
const DEFAULTS: Settings = {
  nickname: '', music: 0.5, effects: 0.8, ambience: 0.6, quality: 'medium',
  reducedMotion: false, cameraShake: true, diceSpeed: 'normal', showGrid: true, cutawayWalls: true,
  lang: typeof navigator !== 'undefined' && !/^es\b/i.test(navigator.language) ? 'en' : 'es', colorblind: false,
};

function load(): Settings {
  const prefersReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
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

  patch(p: Partial<Settings>) { this.value.update((v) => ({ ...v, ...p })); }
  get s() { return this.value(); }
}
