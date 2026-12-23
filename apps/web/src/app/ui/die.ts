import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, viewChild } from '@angular/core';
import { ALL_DICE, type DieId, type DieSymbol, type DieType } from '@aoth/game-core';
import { DIE_STYLE, paintFace } from '../render/dice-tray';
import { t, type I18nKey } from '../core/i18n';

export const DIE_KEYS: Record<DieType, I18nKey> = { ivory: 'dieIvory', crimson: 'dieCrimson', amber: 'dieAmber', ash: 'dieAsh', steel: 'dieSteel', obsidian: 'dieObsidian' };
export const SYMBOL_KEYS: Record<DieSymbol, I18nKey> = { damage: 'symDamage', ember: 'symEmber', range: 'symRange', shield: 'symShield', miss: 'symMiss' };
export const dieName = (die: DieId) => (DIE_KEYS[die as DieType] ? t(DIE_KEYS[die as DieType]) : DIE_STYLE[die].name);
/** What a face says in words: "2× Daño + Alcance 4", or that it is blank. */
export function faceText(die: DieId, face: number): string {
  const parts = Object.entries(ALL_DICE[die].faces[face]!.symbols).map(([k, n]) => k === 'range' ? `${t('symRange')} ${n}` : `${n && n > 1 ? n + '× ' : ''}${t(SYMBOL_KEYS[k as DieSymbol])}`);
  return parts.length ? parts.join(' + ') : t('blankFace');
}

/** One face of a die with its symbols, small enough for a line of text. Needs no WebGL. */
@Component({
  selector: 'aoth-die',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label()', '[title]': 'label()', '[attr.data-face]': 'id()' },
  template: `<canvas #c [style.width.px]="size()" [style.height.px]="size()"></canvas>`,
  styles: [`:host { display: inline-grid; } canvas { display: block; border-radius: 16%; box-shadow: 0 1px 2px #000a; }`],
})
export class DieComponent {
  readonly die = input.required<DieId>();
  readonly face = input.required<number>();
  readonly size = input(34);
  readonly id = computed(() => ALL_DICE[this.die()].faces[this.face()]!.id);
  readonly label = computed(() => `${dieName(this.die())}: ${faceText(this.die(), this.face())}`);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  constructor() {
    effect(() => {
      const c = this.canvas().nativeElement, k = this.size() * Math.max(2, devicePixelRatio);
      c.width = c.height = k; // also wipes it
      const g = c.getContext('2d', { willReadFrequently: true })!; // kept off the graphics card: it must outlive it
      g.scale(k / 128, k / 128);
      paintFace(g, this.die(), this.face(), { chip: this.size() < 72 });
    });
  }
}
