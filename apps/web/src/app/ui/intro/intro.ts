import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, output, signal, untracked, viewChild } from '@angular/core';
import { AudioService } from '../../core/audio';
import { DEV } from '../../core/env';
import { t } from '../../core/i18n';
import { preload } from '../../core/preload';
import { SettingsService } from '../../core/settings';
import { BookStage } from './book-stage';

const SEEN = 'aoth.intro';
/** Once per visit: reloading the page goes straight to the title. */
export function introSeen() { try { return !!sessionStorage.getItem(SEEN); } catch { return false; } }

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Loading screen: the book of Gameria, locked, on an altar whose candles light as the game loads. When the player enters, its mark
 * fills with energy until it blows the lock up; the book rises, opens on the title and we go into the picture (book-stage.ts).
 */
@Component({
  selector: 'aoth-intro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.shown]': 'shown()', '[class.ready]': 'ready()', '[class.open]': 'open()', '[class.fades]': 'still || flat()', '(click)': 'ask()', '(document:keydown)': 'ask()' },
  template: `
    @if (flat()) { <img src="/assets/campaign/gameria-cover.webp" alt="Gameria" /> } @else { <canvas #canvas role="img" aria-label="Gameria"></canvas> }
    <div class="status">
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="percent()" [attr.aria-label]="t('introLoading')"><i [style.scale]="progress() + ' 1'"></i></div>
      <button type="button" data-testid="intro" [disabled]="!ready()">{{ ready() ? t('introOpen') : t('introLoading') }}</button>
    </div>`,
  styleUrl: './intro.css',
})
export class IntroComponent {
  private audio = inject(AudioService);
  private settings = inject(SettingsService).s;
  private canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private stage?: BookStage;
  private gone = false;
  readonly t = t;
  readonly still = this.settings.reducedMotion;
  readonly progress = signal(0);
  readonly percent = computed(() => Math.round(this.progress() * 100));
  /** The book itself has arrived; the rest is still loading. */
  readonly shown = signal(false);
  readonly ready = signal(false);
  readonly open = signal(false);
  /** Without WebGL 2, or if a texture is missing, the cover alone. */
  readonly flat = signal(false);
  private asked = signal(false);

  /** Everything is here: the title can be built under the book. */
  readonly loaded = output();
  readonly done = output();

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.gone = true; this.stage?.dispose(); });
    afterNextRender(() => void this.load());
    effect(() => { if (this.ready() && this.asked()) untracked(() => void this.turn()); });
  }

  ask() { this.audio.unlock(); this.asked.set(true); }

  private async load() {
    const rest = preload((p) => { this.progress.set(p); if (this.stage) this.stage.progress = p; });
    await this.build().catch((e) => { console.warn('[intro] only the cover:', e); this.stage?.dispose(); this.stage = undefined; this.flat.set(true); });
    if (this.gone) return;
    this.shown.set(true);
    await Promise.all([rest, wait(1800)]);
    this.progress.set(1);
    this.loaded.emit();
    await Promise.all([this.print(), wait(600)]); // the title builds its scene meanwhile
    if (this.stage) this.stage.awake = true;
    this.ready.set(true);
  }

  private async build() {
    const stage = this.stage = new BookStage(this.canvas()!.nativeElement, this.settings.quality !== 'low', this.settings.renderScale), root = document.documentElement.style;
    if (DEV) (window as unknown as { __aothIntro?: unknown }).__aothIntro = stage;
    stage.title = (lit, size) => { root.setProperty('--title-lit', lit.toFixed(3)); root.setProperty('--title-size', size.toFixed(5)); };
    await stage.build();
    stage.progress = this.progress();
    if (this.still) stage.still(); else stage.play();
  }

  private async print() {
    const picture = new Image();
    picture.src = 'art/citadel.webp';
    await picture.decode().then(() => this.stage?.print(picture), () => {});
  }

  private async turn() {
    if (this.open()) return;
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    this.open.set(true);
    if (this.still || !this.stage) await wait(400); // only fades away over the title
    else {
      this.audio.play('spell');
      setTimeout(() => this.audio.play('cover'), 1900);
      for (let n = 0; n < 7; n++) setTimeout(() => this.audio.play('parchment'), 2350 + n * 210);
      await this.stage.open();
    }
    this.done.emit();
  }
}
