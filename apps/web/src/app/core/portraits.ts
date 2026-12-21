import { Injectable, signal } from '@angular/core';
import { BoardRenderer } from '../render/board';
import type { MiniatureKind } from '../render/art/contracts';
import { SPLIG_PORTRAIT } from '../render/art/splig';

const portraits = {
  splig: SPLIG_PORTRAIT,
  kael: 'art/hero-0.webp', sylra: 'art/hero-1.webp',
  eldric: 'art/hero-2.webp', maelis: 'art/hero-3.webp',
};

@Injectable({ providedIn: 'root' })
export class PortraitService {
  readonly images = signal<Record<string, string>>(portraits);
  private started = false;

  ensure() {
    if (this.started) return;
    this.started = true;
    const kinds: MiniatureKind[] = ['hollow_guard', 'grave_archer', 'ashen_cultist', 'crypt_brute', 'varkhul', 'brannoc', 'seradyn'];
    setTimeout(() => {
      try { this.images.set({ ...portraits, ...BoardRenderer.renderPortraits(kinds) }); }
      catch (e) { console.warn('portraits unavailable', e); }
    }, 30);
  }
}
