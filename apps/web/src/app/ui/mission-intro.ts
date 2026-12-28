import { afterNextRender, ChangeDetectionStrategy, Component, computed, type ElementRef, input, output, signal, viewChild } from '@angular/core';
import { getMap } from '@aoth/game-core';
import { tc } from '../core/i18n';

/**
 * saradyn_isle: filmed in the game (art/scripts/intro-capture.mjs), the same flight over the ford islet.
 * rellegar_rest: rendered in Blender (art/scripts/mission_intro.py), a flight that ends on the board's own opening view.
 * saradyn_escort: filmed in the game like saradyn_isle, by beats of its own: forest, road, wagons, camp and den, before the party arrives.
 * crimson_liturgy, crucible_observatory, crucible_chamber, caldera_threshold, caldera_archive, saradyn_monastery, wreckage: its own board painted over (art/scripts/liturgia/plates.mjs), drifted over like the two below.
 * cruce_1, cruce_2: their own boards photographed without figures (art/scripts/level-capture.mjs).
 * rellegar_ford, rellegar_archives: a painting the camera drifts over (art/campaign/prompts.json).
 * broken_tower: filmed in the game (art/scripts/intro-capture.mjs), over the plain to the great fall, then up the river to the keep.
 * raven_tower_1: generated with Kling (docs/art/CINEMATICA-TORRE.md), the crossing to the tower; it plays on the way in from the bridge.
 */
export const MISSION_INTROS: Record<string, string> = { saradyn_monastery: 'assets/campaign/llamas-monjes.webp', caldera_threshold: 'assets/campaign/archivo-bridge.webp', caldera_archive: 'assets/campaign/archivo-hall.webp', wreckage: 'assets/campaign/restos-bridge.webp', broken_tower: 'assets/intros/broken_tower.webm', rellegar_ford: 'assets/campaign/rellegar-road.webp', rellegar_archives: 'assets/campaign/rellegar-descent.webp', cruce_1: 'assets/campaign/caladen-village.webp', cruce_2: 'assets/campaign/caladen-gate.webp', crimson_liturgy: 'assets/campaign/liturgia-door.webp', crucible_observatory: 'assets/campaign/crisol-yard.webp', crucible_chamber: 'assets/campaign/crisol-well.webp', saradyn_isle: 'assets/intros/saradyn_isle.webm', rellegar_rest: 'assets/intros/rellegar_rest.webm', saradyn_escort: 'assets/intros/saradyn_escort.webm', raven_tower_1: 'assets/intros/raven_tower_1.webm' };

/**
 * The cinematic over a mission's first view: it plays while the board loads underneath, then fades out onto the same framing.
 * Its title card (act, mission, opening line, objective) comes in piece by piece over the far shot and is gone before the
 * camera reaches the board. A click, Escape or the button skips it; a video that cannot play ends it at once.
 */
@Component({
  selector: 'aoth-mission-intro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:keydown.escape)': 'finish()' },
  template: `
    <div class="cine" [class.out]="leaving()" data-testid="mission-intro" (click)="finish()">
      @if (src().endsWith('.webp')) { <img [src]="src()" alt="" (load)="rolling.set(true)" (error)="done.emit()" [class.go]="rolling()" (animationend)="finish()" /> }
      @else { <video #film [src]="src()" preload="auto" [muted]="true" playsinline disablepictureinpicture (playing)="rolling.set(true)" (ended)="finish()" (error)="done.emit()"></video> }
      <div class="titles" [class.go]="rolling()" role="group" [attr.aria-label]="title()">
        <p class="kicker">{{ kicker() }}</p>
        <span class="rule" aria-hidden="true"></span>
        <h2>{{ title() }}</h2>
        <p class="line">{{ line() || tc('intro:' + mapId()) }}</p>
        @if (objective(); as o) { <p class="goal"><b>Objetivo</b> {{ o }}</p> }
      </div>
      <button type="button" class="skip" data-testid="mission-intro-skip" (click)="finish(); $event.stopPropagation()">Saltar ›</button>
    </div>`,
  styles: `
    .cine { position: fixed; inset: 0; z-index: 40; background: #000; cursor: pointer; transition: opacity .7s ease; }
    .cine.out { opacity: 0; pointer-events: none; }
    img { width: 100%; height: 100%; object-fit: cover; display: block; }
    img.go { animation: drift 8s ease-in-out both; }
    video { width: 100%; height: 100%; object-fit: cover; display: block; }
    /* over the sky of the far shot (its first five seconds); the card is gone before the camera comes down on the party */
    .titles { visibility: hidden; position: absolute; left: 50%; top: 9vh; transform: translateX(-50%); width: min(90vw, 46em); text-align: center;
      padding: 1.6em 2em 1.8em; color: #f3e6cc; text-shadow: 0 2px 14px #000d, 0 0 2px #000a;
      background: radial-gradient(closest-side, #0007, #0003 60%, transparent); }
    /* timed from the first frame actually shown, not from mounting: the video may take a moment to load */
    .titles.go { visibility: visible; animation: leave 1s 5s ease forwards; }
    .titles > * { animation: rise 1.2s ease both paused; }
    .titles.go > * { animation-play-state: running; }
    /* written as .titles .x so they outrank .titles > * once Angular scopes both */
    .titles .kicker { margin: 0; font: 600 clamp(12px, 1.1vw, 16px)/1 var(--serif); letter-spacing: .32em; text-transform: uppercase; color: #e2c48a; animation-delay: .3s; }
    .titles .rule { display: block; width: min(30vw, 14em); height: 1px; margin: .9em auto 1em; background: linear-gradient(90deg, transparent, #e2c48a, transparent);
      animation-name: grow; animation-delay: .6s; }
    .titles h2 { margin: 0; font: 600 clamp(32px, 5vw, 72px)/1.05 var(--serif); letter-spacing: .05em; animation-delay: .8s; }
    .titles .line { margin: .8em auto 0; max-width: 32em; font: italic clamp(15px, 1.4vw, 21px)/1.45 Georgia, serif; animation-delay: 1.8s; }
    .titles .goal { margin: 1.4em 0 0; font: clamp(13px, 1.15vw, 17px)/1.3 Georgia, serif; animation-delay: 2.8s; }
    .goal b { font: 600 .8em/1 var(--serif); letter-spacing: .24em; text-transform: uppercase; color: #e2c48a; margin-right: .6em; }
    .skip { position: absolute; right: 3vw; bottom: 4vh; background: #0008; color: #f3e6cc; border: 1px solid #f3e6cc55; padding: .5em 1.1em; font: inherit; cursor: pointer; }
    .skip:hover, .skip:focus-visible { background: #000c; border-color: #f3e6cc; }
    @keyframes drift { from { transform: scale(1.02); } to { transform: scale(1.14) translateY(-2%); } }
    @keyframes rise { from { opacity: 0; transform: translateY(10px); } }
    @keyframes grow { from { opacity: 0; transform: scaleX(0); } }
    @keyframes leave { to { opacity: 0; transform: translateX(-50%) translateY(-8px); } }
  `,
})
export class MissionIntroComponent {
  readonly mapId = input.required<string>();
  readonly src = input.required<string>();
  /** Above the title: the book's act when the mission comes from the campaign book. */
  readonly kicker = input('Misión');
  /** What this party finds on arrival, when it depends on how it got here. */
  readonly line = input('');
  readonly done = output<void>();
  private film = viewChild<ElementRef<HTMLVideoElement>>('film'); // none when the opening is a painting
  readonly leaving = signal(false);
  readonly rolling = signal(false);
  readonly tc = tc;
  readonly title = computed(() => tc('map:' + this.mapId()));
  readonly objective = computed(() => {
    const first = getMap(this.mapId()).def.objectives[0];
    return first ? tc(`objective:${this.mapId()}/${first.id}`) : '';
  });

  constructor() {
    // Building the board freezes the page for seconds, and a film rolling meanwhile would end unseen: it starts once frames flow again.
    afterNextRender(() => {
      const start = performance.now(); let last = start, calm = 0;
      const wait = (now: number) => {
        calm = now - last < 150 ? calm + 1 : 0; last = now;
        if (calm < 4 && now - start < 15_000) requestAnimationFrame(wait);
        else this.film()?.nativeElement.play().catch(() => this.done.emit());
      };
      requestAnimationFrame(wait);
    });
  }

  finish() {
    if (this.leaving()) return;
    this.leaving.set(true);
    setTimeout(() => this.done.emit(), 700); // the fade, onto the board's same view
  }
}
