import { Injectable, signal } from '@angular/core';
import { BoardRenderer } from '../render/board';
import { LOOKS } from '../render/art/archetypes';
import type { MiniatureKind } from '../render/art/contracts';
import { SPLIG_PORTRAIT } from '../render/art/splig';
import { ALL_BEASTS } from '../render/art/bestiary';

const portraits: Record<string, string> = {
  ...Object.fromEntries(Object.entries(LOOKS).map(([id, l]) => [id, l.portrait])),
  goblin_archer: 'art/unit-goblin_archer.webp', barghest: 'art/unit-barghest.webp',
  splig: SPLIG_PORTRAIT,
  ...Object.fromEntries(Object.keys(ALL_BEASTS).map((id) => [id, `art/unit-${id}.webp`])),
  merick: 'assets/campaign/who-merick.webp', goblin_cutter: 'assets/campaign/who-goblin_cutter.webp',
};

@Injectable({ providedIn: 'root' })
export class PortraitService {
  readonly images = signal<Record<string, string>>(portraits);
  private started = false;

  ensure() {
    if (this.started) return;
    this.started = true;
    const kinds: MiniatureKind[] = (['grave_archer', 'ashen_cultist', 'varkhul', 'brannoc'] as const).filter((k) => !(k in ALL_BEASTS));
    setTimeout(() => {
      try { this.images.set({ ...portraits, ...BoardRenderer.renderPortraits(kinds) }); }
      catch (e) { console.warn('portraits unavailable', e); }
    }, 30);
  }
}
