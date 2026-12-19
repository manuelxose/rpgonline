import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { tc } from '../core/i18n';

/** Rendered in Blender (art/scripts/mission_intro.py): a flight that ends on the board's own opening view. */
export const MISSION_INTROS: Record<string, string> = { rellegar_rest: 'assets/intros/rellegar_rest.webm' };

/**
 * The cinematic over a mission's first view: it plays while the board loads underneath, then fades out onto the same framing.
 * A click, Escape or the button skips it; a video that cannot play ends it at once.
 */
@Component({
  selector: 'aoth-mission-intro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:keydown.escape)': 'finish()' },
  template: `
    <div class="cine" [class.out]="leaving()" data-testid="mission-intro" (click)="finish()">
      <video [src]="src()" autoplay muted playsinline disablepictureinpicture (ended)="finish()" (error)="done.emit()"></video>
      <div class="caption"><h2>{{ tc('map:' + mapId()) }}</h2><p>{{ tc('intro:' + mapId()) }}</p></div>
      <button type="button" class="skip" data-testid="mission-intro-skip" (click)="finish(); $event.stopPropagation()">Saltar ›</button>
    </div>`,
  styles: `
    .cine { position: fixed; inset: 0; z-index: 40; background: #000; cursor: pointer; transition: opacity .7s ease; }
    .cine.out { opacity: 0; pointer-events: none; }
    video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .caption { position: absolute; left: 6vw; bottom: 9vh; color: #f3e6cc; text-shadow: 0 2px 12px #000c; animation: rise 1.6s 1s ease both; }
    h2 { font: 600 clamp(28px, 4vw, 54px)/1.1 var(--serif); margin: 0 0 .3em; letter-spacing: .04em; }
    p { font: italic clamp(15px, 1.4vw, 20px)/1.4 Georgia, serif; margin: 0; max-width: 34em; }
    .skip { position: absolute; right: 3vw; bottom: 4vh; background: #0008; color: #f3e6cc; border: 1px solid #f3e6cc55; padding: .5em 1.1em; font: inherit; cursor: pointer; }
    .skip:hover, .skip:focus-visible { background: #000c; border-color: #f3e6cc; }
    @keyframes rise { from { opacity: 0; transform: translateY(12px); } }
  `,
})
export class MissionIntroComponent {
  readonly mapId = input.required<string>();
  readonly src = input.required<string>();
  readonly done = output<void>();
  readonly leaving = signal(false);
  readonly tc = tc;

  finish() {
    if (this.leaving()) return;
    this.leaving.set(true);
    setTimeout(() => this.done.emit(), 700); // the fade, onto the board's same view
  }
}
