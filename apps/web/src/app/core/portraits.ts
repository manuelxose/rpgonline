import { Injectable, signal } from '@angular/core';
import { BoardRenderer, STAND_IN } from '../render/board';
import { LOOKS } from '../render/art/archetypes';
import type { MiniatureKind } from '../render/art/contracts';
import { SPLIG_PORTRAIT } from '../render/art/splig';

const portraits: Record<string, string> = {
  ...Object.fromEntries(Object.entries(LOOKS).map(([id, l]) => [id, l.portrait])),
  goblin_archer: 'art/unit-goblin_archer.webp', barghest: 'art/unit-barghest.webp',
  alric: 'art/unit-alric.webp', belthir: 'art/unit-belthir.webp', veil_spider: 'art/unit-veil_spider.webp',
  splig: SPLIG_PORTRAIT,
};

/** A figure played by another model shows that model's face, as on the board. */
const withStandIns = (own: Record<string, string>) => ({ ...Object.fromEntries(Object.entries(STAND_IN).filter(([, k]) => own[k]).map(([id, k]) => [id, own[k]!])), ...own });

@Injectable({ providedIn: 'root' })
export class PortraitService {
  readonly images = signal<Record<string, string>>(withStandIns(portraits));
  private started = false;

  ensure() {
    if (this.started) return;
    this.started = true;
    const kinds: MiniatureKind[] = ['hollow_guard', 'grave_archer', 'ashen_cultist', 'crypt_brute', 'varkhul', 'brannoc', 'seradyn'];
    setTimeout(() => {
      try { this.images.set(withStandIns({ ...portraits, ...BoardRenderer.renderPortraits(kinds) })); }
      catch (e) { console.warn('portraits unavailable', e); }
    }, 30);
  }
}
