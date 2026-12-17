import { Injectable, signal } from '@angular/core';
import { BoardRenderer } from '../render/board';
import type { MiniatureKind } from '../render/art/contracts';

/** Portraits rendered from the actual miniatures, once per session. */
@Injectable({ providedIn: 'root' })
export class PortraitService {
  readonly images = signal<Record<string, string>>({});
  private started = false;

  ensure() {
    if (this.started) return;
    this.started = true;
    const kinds: MiniatureKind[] = ['kael', 'sylra', 'eldric', 'maelis', 'hollow_guard', 'grave_archer', 'ashen_cultist', 'crypt_brute', 'varkhul', 'brannoc', 'seradyn'];
    // defer so the first frame of the menu paints immediately
    setTimeout(() => {
      try { this.images.set(BoardRenderer.renderPortraits(kinds)); } catch (e) { console.warn('portraits unavailable', e); }
    }, 30);
  }
}
