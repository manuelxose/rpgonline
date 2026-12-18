import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, output, signal, untracked, viewChild } from '@angular/core';
import { AudioService } from '../../core/audio';
import { t } from '../../core/i18n';
import { preload } from '../../core/preload';
import { SettingsService } from '../../core/settings';

const SEEN = 'aoth.intro';
/** Once per visit: reloading the page goes straight to the title. */
export function introSeen() { try { return !!sessionStorage.getItem(SEEN); } catch { return false; } }

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(r));

const polar = (x: number, y: number, angle: number, r: number) => [x + r * Math.cos((angle * Math.PI) / 180), y + r * Math.sin((angle * Math.PI) / 180)] as const;

/** The lock breaks in a heart and eight pieces around it, in % of its box. */
function shards() {
  const cracks = [4, 52, 88, 141, 180, 229, 268, 322];
  const inner = cracks.map((a, i) => polar(50, 50, a, 15 + ((i * 7) % 11)));
  const bend = cracks.map((a, i) => polar(50, 50, a + (i % 2 ? 9 : -8), 34));
  const shape = (points: (readonly [number, number])[]) => `polygon(${points.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(',')})`;
  const around = cracks.map((a, i) => {
    const j = (i + 1) % 8, to = j ? cracks[j]! : cracks[0]! + 360, middle = (a + to) / 2, [x, y] = polar(0, 0, middle, 90 + ((i * 53) % 90));
    return { clip: shape([inner[i]!, bend[i]!, polar(50, 50, a, 72), polar(50, 50, middle, 80), polar(50, 50, to, 72), bend[j]!, inner[j]!]), x, y, turn: ((i * 97) % 300) - 150 };
  });
  return [...around, { clip: shape(inner), x: 12, y: 60, turn: 220 }];
}

/** Where the mark is inlaid, on a cover 100 wide and 133.3 high. */
const HEART = { x: 48.3, y: 54.6 };
/** The energy splits the leather from the mark outwards, in the order it advances; the first three cracks run down to the lock. */
function cracks() {
  return [82, 90, 99, 14, 48, 137, 168, 205, 238, 270, 304, 336].map((angle, i) => {
    const segments: (readonly [number, number])[][] = [], down = i < 3;
    let from = polar(HEART.x, HEART.y, angle, 20 + 7 * Math.abs(Math.sin((angle * Math.PI) / 180)));
    for (let step = 0, steps = down ? 7 : 6 + (i % 4); step < steps; step++) {
      const a = angle + (Math.random() - 0.5) * 78, to = polar(...from, a, 3 + Math.random() * 3.4);
      segments.push([from, to]);
      if (step % 2) segments.push([to, polar(...to, a + (Math.random() < 0.5 ? -48 : 48), 2 + Math.random() * 4)]);
      from = to;
    }
    return { segments, wait: 0.2 + (down ? 0 : 0.1 + Math.random() * 0.35) };
  });
}
/** From the glow to the core: width and colour. */
const ENERGY = [[5.5, 'rgba(88,230,226,.09)'], [2.6, 'rgba(88,230,226,.2)'], [1, 'rgba(170,255,250,.6)'], [0.4, '#fff']] as const;

/** Sparks of the spell, in page widths from the mark. */
const sparks = () => Array.from({ length: 44 }, () => {
  const [x, y] = polar(0, 0, Math.random() * 360, 0.35 + Math.random() * 1.3);
  return { x, y, size: 2 + Math.random() * 4, time: 0.6 + Math.random() * 0.9 };
});

/**
 * Loading screen: an old leather book, locked, with the mark of Gameria inlaid in its cover and beating. When the player enters,
 * the mark fills with energy until it blows the lock up; the book opens on the title, printed on two pages, and we go into the picture.
 */
@Component({
  selector: 'aoth-intro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.shown]': 'shown()', '[class.ready]': 'ready()', '[class.open]': 'open()', '[class.still]': 'still', '[style.--lit]': 'progress()',
    '(click)': 'ask()', '(document:keydown)': 'ask()',
  },
  template: `
    <div class="camera">
      <div class="book">
        <i class="board back"></i>
        <div class="page"><div class="half r"><div class="title-print"></div></div></div>
        @for (n of [3, 2, 1]; track n) {
          <div class="leaf" [style.--n]="n">
            <i></i>
            <div class="back">@if (n === 3) { <div class="half"><div class="title-print"></div></div> }</div>
          </div>
        }
        <div class="board cover">
          <div class="out">
            <img src="/assets/campaign/gameria-cover.webp" alt="Gameria" />
            <div class="mark"><img src="/assets/campaign/gameria-cover.webp" alt="" /><img class="glow" src="/assets/campaign/gameria-glow.webp" alt="" /></div>
            <i class="halo"></i>
            <canvas #energy aria-hidden="true"></canvas>
          </div>
          <i class="in"></i>
        </div>
      </div>
      <div class="clasp">
        <div class="strap"><img src="/assets/campaign/gameria-strap.webp" alt="" /></div>
        <div class="strap r"><img src="/assets/campaign/gameria-strap.webp" alt="" /></div>
        <div class="lock">
          <i class="heat"></i>
          @for (s of shards; track $index) {
            <div class="shard" [style.--x.%]="s.x" [style.--y.%]="s.y" [style.--turn.deg]="s.turn"><img src="/assets/campaign/gameria-lock.webp" alt="" [style.clip-path]="s.clip" /></div>
          }
        </div>
      </div>
      <div class="spell">
        <i class="rays"></i><i class="ring"></i><i class="ring late"></i><i class="flash"></i>
        @for (s of sparks; track $index) { <i class="spark" [style.--x]="s.x" [style.--y]="s.y" [style.--time.s]="s.time" [style.width.px]="s.size"></i> }
      </div>
    </div>
    <div class="status">
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="percent()" [attr.aria-label]="t('introLoading')"><i [style.scale]="progress() + ' 1'"></i></div>
      <button type="button" data-testid="intro" [disabled]="!ready()">{{ ready() ? t('introOpen') : t('introLoading') }}</button>
    </div>`,
  styleUrl: './intro.css',
})
export class IntroComponent {
  private audio = inject(AudioService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private energy = viewChild.required<ElementRef<HTMLCanvasElement>>('energy');
  readonly t = t;
  readonly shards = shards();
  readonly sparks = sparks();
  readonly still = inject(SettingsService).s.reducedMotion;
  readonly progress = signal(0);
  readonly percent = computed(() => Math.round(this.progress() * 100));
  /** The book itself has arrived; the rest is still loading. */
  readonly shown = signal(false);
  readonly ready = signal(false);
  readonly open = signal(false);
  private asked = signal(false);

  /** Everything is here: the title can be built under the book. */
  readonly loaded = output();
  readonly opening = output();
  readonly done = output();

  constructor() {
    afterNextRender(() => void this.load());
    effect(() => { if (this.ready() && this.asked()) untracked(() => void this.turn()); });
  }

  ask() { this.audio.unlock(); this.asked.set(true); }

  private async load() {
    const rest = preload((p) => this.progress.set(p));
    await Promise.all(Array.from(this.host.nativeElement.querySelectorAll('img'), (i) => i.decode().catch(() => {})));
    if (!this.still) await this.rehearse();
    this.shown.set(true);
    await Promise.all([rest, wait(1800)]);
    this.progress.set(1);
    this.loaded.emit();
    await wait(600); // the title builds its scene meanwhile
    this.ready.set(true);
  }

  /** The opening runs on the clock of its last movement: sound and lightning follow it, not the time of the click. */
  private async clock() {
    const camera = this.host.nativeElement.querySelector('.camera')!;
    for (;;) {
      const dive = camera.getAnimations().find((a) => (a as CSSAnimation).animationName.endsWith('dive'));
      if (dive) return dive;
      await frame();
    }
  }

  /** Draws the key moments of the opening unseen: the first time, the browser would stop to prepare them in the middle of the blast. */
  private async rehearse() {
    const host = this.host.nativeElement;
    host.classList.add('rehearsal', 'open');
    this.crack(await this.clock());
    const parts = host.getAnimations({ subtree: true });
    for (const moment of [300, 900, 1130, 1250, 1500, 2000, 2600, 3100]) {
      for (const a of parts) { a.pause(); a.currentTime = moment; }
      await frame();
      await frame();
    }
    this.energy().nativeElement.width = 0; // wipes the lightning
    host.classList.remove('rehearsal', 'open');
  }

  /** Lightning through the leather, alive until the cover has turned. */
  private crack(clock: Animation) {
    const canvas = this.energy().nativeElement, g = canvas.getContext('2d')!, paths = cracks();
    canvas.width = canvas.clientWidth * Math.min(2, devicePixelRatio);
    canvas.height = canvas.clientHeight * Math.min(2, devicePixelRatio);
    g.scale(canvas.width / 100, canvas.height / 133.3);
    g.lineCap = g.lineJoin = 'round';
    const draw = () => {
      g.clearRect(0, 0, 100, 134);
      if (clock.currentTime === null || !canvas.isConnected) return; // the rehearsal is over
      const time = Number(clock.currentTime) / 1000;
      g.beginPath();
      for (const { segments, wait } of paths) {
        for (const [from, to] of segments.slice(0, Math.max(0, Math.ceil(((time - wait) / 0.55) * segments.length)))) { g.moveTo(...from!); g.lineTo(...to!); }
      }
      for (const [width, colour] of ENERGY) { g.lineWidth = width * (0.75 + Math.random() * 0.5); g.strokeStyle = colour; g.stroke(); }
      if (time < 2.3) requestAnimationFrame(draw);
    };
    draw();
  }

  private async turn() {
    if (this.open()) return;
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    this.open.set(true);
    if (this.still) await wait(400); // only fades away over the title
    else {
      this.opening.emit();
      const clock = await this.clock();
      await clock.ready;
      this.crack(clock);
      this.audio.play('spell');
      setTimeout(() => this.audio.play('cover'), 1500);
      for (const n of [1, 2, 3]) setTimeout(() => this.audio.play('parchment'), 1950 + n * 200);
      await clock.finished.catch(() => {});
    }
    this.done.emit();
  }
}
