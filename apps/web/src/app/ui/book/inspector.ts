import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { destinations, placeOf, type Region } from '@aoth/game-core';
import { Desk } from './desk';
import { progress, along, W, H } from './geometry';
import { WorldComponent, roadOf } from './world';

/** Full-screen map: drag, wheel or keys to move, one button per region. The party stays where it is. */
@Component({
  selector: 'aoth-inspector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WorldComponent],
  styleUrls: ['./page.css', './inspector.css'],
  host: { '(document:keydown)': 'keys($event)', '(window:resize)': 'measure()' },
  template: `
    <div #frame class="frame" tabindex="0" role="application" aria-label="Mapa ampliado. Flechas para moverse, más y menos para acercar, Escape para salir." data-testid="inspector"
      (pointerdown)="down($event)" (pointermove)="drag($event)" (pointerup)="hold = null" (pointercancel)="hold = null" (wheel)="wheel($event)">
      <div class="canvas" [class.glide]="!hold" [style.width.px]="size().w" [style.height.px]="size().h" [style.transform]="'translate(' + size().x + 'px,' + size().y + 'px)'">
        <aoth-world [p]="p()" [detail]="true" [region]="region()?.id ?? null" [still]="true" />
      </div>
    </div>
    <nav class="regions" aria-label="Regiones">
      <h3>{{ book.id === 'ashes' ? 'Tierras de Brasal' : 'Valle de Saradyn' }}</h3>
      @for (r of regions(); track r.r.id) {
        <button type="button" [class.on]="region()?.id === r.r.id" [disabled]="!r.heard" (click)="visit(r.r)" [attr.data-testid]="'region-' + r.r.id">{{ r.heard ? r.r.name : 'Tierra sin nombre' }}<small>{{ r.state }}</small></button>
      }
    </nav>
    @if (region(); as r) { <aside class="legend"><h3>{{ r.name }}</h3><p>{{ r.text }}</p></aside> }
    <div class="tools">
      <button type="button" class="ink" (click)="zoom(1.35)" aria-label="Acercar">+</button>
      <button type="button" class="ink" (click)="zoom(1 / 1.35)" aria-label="Alejar">−</button>
      <button type="button" class="ink" data-testid="find-party" (click)="party()">La expedición</button>
      <button type="button" class="ink seal" data-testid="close-inspector" (click)="desk.inspecting.set(false)">Volver al libro</button>
    </div>
  `,
})
export class InspectorComponent {
  get book() { return this.desk.campaign.book(); }
  readonly desk = inject(Desk);
  private frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  readonly p = computed(() => this.desk.campaign.prog()!);
  /** Centre of the view (0–1 on the map) and magnification (1 = the whole map covers the screen). */
  private cam = signal({ x: .47, y: .45, k: 1 });
  private box = signal({ w: innerWidth, h: innerHeight });
  hold: { x: number; y: number } | null = null;

  readonly size = computed(() => {
    const { w: bw, h: bh } = this.box(), c = this.cam(), w = Math.max(bw, bh * 1.5) * c.k, h = w / 1.5;
    const clamp = (v: number, room: number) => Math.min(0, Math.max(room, v));
    return { w, h, x: clamp(bw / 2 - c.x * w, bw - w), y: clamp(bh / 2 - c.y * h, bh - h) };
  });
  /** Region under the view once it is close enough to deserve its own plate. */
  readonly region = computed<Region | null>(() => {
    const c = this.cam();
    if (c.k < 1.3) return null;
    const d = (r: Region) => Math.hypot(r.x + r.w / 2 - c.x, r.y + r.h / 2 - c.y);
    return this.regions().filter((r) => r.heard).map((r) => r.r).sort((a, b) => d(a) - d(b))[0] ?? null;
  });
  readonly regions = computed(() => {
    const p = this.p(), open = destinations(this.book, p);
    return this.book.regions.map((r) => {
      const here = this.book.places.filter((x) => x.region === r.id);
      const been = r.id === placeOf(this.book, this.book.hub).region || here.some((x) => x.id in p.results || this.book.routes.some((w) => w.to === x.id && p.walked.includes(w.id)));
      const heard = been || here.some((x) => open.includes(x) || x.id === p.target || p.known.includes(x.id));
      return { r, heard, state: been ? 'explorada' : heard ? 'de oídas' : 'desconocida' };
    });
  });

  constructor() { effect(() => { this.frame().nativeElement.focus(); this.measure(); }); }
  measure() { this.box.set({ w: innerWidth, h: innerHeight }); }

  zoom(by: number) { this.cam.update((c) => ({ ...c, k: Math.min(3.2, Math.max(1, c.k * by)) })); }
  visit(r: Region) { this.desk.audio.play('click'); this.cam.set({ x: r.x + r.w / 2, y: r.y + r.h / 2, k: Math.min(2.4, 1 / r.w) }); }
  party() {
    const p = this.p(), r = this.book.routes.find((x) => x.id === p.route), hub = placeOf(this.book, this.book.hub);
    const at = r ? along(roadOf(r), progress(p)) : { x: hub.x * W, y: hub.y * H };
    this.cam.set({ x: at.x / W, y: at.y / H, k: 2 });
  }
  private pan(dx: number, dy: number) {
    const s = this.size(), b = this.box();
    // from the clamped position, so dragging past an edge does not pile up
    this.cam.update((c) => ({ ...c, x: (b.w / 2 - s.x - dx) / s.w, y: (b.h / 2 - s.y - dy) / s.h }));
  }
  down(e: PointerEvent) { this.hold = { x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  drag(e: PointerEvent) { if (!this.hold) return; this.pan(e.clientX - this.hold.x, e.clientY - this.hold.y); this.hold = { x: e.clientX, y: e.clientY }; }
  wheel(e: WheelEvent) { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.14 : 1 / 1.14); }
  keys(e: KeyboardEvent) {
    const move: Record<string, [number, number]> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] };
    if (e.key === 'Escape') this.desk.inspecting.set(false);
    else if (e.key === '+') this.zoom(1.35);
    else if (e.key === '-') this.zoom(1 / 1.35);
    else if (move[e.key]) this.pan(...move[e.key]);
    else return;
    e.preventDefault();
  }
}
