import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, viewChild } from '@angular/core';
import { destinations, placeOf, routesTo, type BookProgress, type Place, type Route } from '@aoth/game-core';
import { BOOKS, CampaignService } from '../../core/campaign';
import { SettingsService } from '../../core/settings';
import { painted } from './desk';
import { H, W, along, path, progress, road, type Pt } from './geometry';

let copies = 0;
// by id, not by object: a party with stand-ins reads a copy of the book (`castBook`)
const ROADS = new Map(BOOKS.flatMap(book => book.routes.map(r => [r.id, road(book, r)] as const)));
export const roadOf = (r: Route): Pt[] => ROADS.get(r.id)!;

/**
 * The world map, in layers: ink terrain, painted terrain where the party has been, fog, roads, markers, names and the party.
 * Fills its host (3:2). Everything that can be touched is a real button placed by its 0–1 coordinates.
 */
@Component({
  selector: 'aoth-world',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './world.css',
  template: `
    <img class="ink" [src]="book.id === 'ashes' ? 'assets/campaign/world-ink.webp' : 'assets/campaign/valley.webp'" [style.filter]="book.id === 'ashes' ? null : 'sepia(.85) brightness(.78)'" alt="" draggable="false" />
    <svg class="terrain" [attr.viewBox]="'0 0 ' + W + ' ' + H" aria-hidden="true">
      <defs>
        <filter [id]="id + 'blur'" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26" /></filter>
        <mask [id]="id + 'seen'" maskUnits="userSpaceOnUse" x="0" y="0" [attr.width]="W" [attr.height]="H">
          <g [attr.filter]="'url(#' + id + 'blur)'">
            @for (s of seen(); track $index) { <circle [attr.cx]="s.x" [attr.cy]="s.y" [attr.r]="s.r" fill="#fff" [attr.opacity]="s.o" /> }
            @for (d of trodden(); track $index) { <path [attr.d]="d" fill="none" stroke="#fff" stroke-width="120" stroke-linecap="round" stroke-linejoin="round" /> }
          </g>
        </mask>
      </defs>
      <g [attr.mask]="'url(#' + id + 'seen)'">
        <image [attr.href]="book.id === 'ashes' ? 'assets/campaign/world-map.webp' : 'assets/campaign/valley.webp'" [attr.width]="W" [attr.height]="H" />
        @if (detail()) {
          @for (r of plates; track r.id) { <image [attr.href]="'assets/campaign/' + r.art + '.webp'" [attr.x]="r.x * W" [attr.y]="r.y * H" [attr.width]="r.w * W" [attr.height]="r.h * H" [class.on]="region() === r.id" class="plate" /> }
        }
      </g>
    </svg>
    <div class="fog" aria-hidden="true"></div>
    @if (book.id === 'ashes') { <i class="ember" style="left: 50%; top: 71%" aria-hidden="true"></i> }

    <svg class="roads" [attr.viewBox]="'0 0 ' + W + ' ' + H" aria-hidden="true">
      @for (r of roads(); track r.id) {
        <path [attr.d]="r.d" class="bed" [class.picked]="r.picked" />
        <path [attr.d]="r.d" [class]="'way ' + r.state" [class.picked]="r.picked" />
      }
    </svg>

    @for (s of stages(); track $index) {
      <img class="stage" src="assets/campaign/mk-cross.webp" alt="" [class.done]="s.done" [style.left.%]="s.p.x / W * 100" [style.top.%]="s.p.y / H * 100" />
    }
    <span class="name town" [style.left.%]="hub.x * 100" [style.translate]="book.id === 'ashes' ? null : '-50% -50%'" [style.top.%]="hub.y * 100 - (book.id === 'ashes' ? 18 : 10)">{{ hub.name }}</span>
    @for (p of marks(); track p.place.id) {
      <button type="button" [class]="'mark ' + p.state" [class.picked]="picked() === p.place.id" [class.below]="p.place.y > .3 && !(p.state === 'target' && this.p().phase === 'travel')" [disabled]="!p.open || still()"
        [style.left.%]="p.place.x * 100" [style.top.%]="p.place.y * 100" [attr.data-testid]="'go-' + p.place.id" [attr.aria-label]="p.place.name + '. ' + p.note" (click)="pick.emit(p.place.id)">
        <img [src]="'assets/campaign/' + p.icon + '.webp'" alt="" draggable="false" />
        <span class="name">{{ p.place.name }}@if (p.tag) { <small>{{ p.tag }}</small> }</span>
      </button>
    }
    <img #token class="token" src="assets/campaign/party-token.webp" alt="La expedición" data-testid="party-token" draggable="false" />
  `,
})
export class WorldComponent {
  readonly book = inject(CampaignService).book();
  readonly W = W; readonly H = H;
  readonly id = `w${++copies}-`;
  readonly plates = this.book.id !== 'ashes' ? [] : this.book.regions.filter((r) => painted(r.art));
  readonly hub = placeOf(this.book, this.book.hub);
  private settings = inject(SettingsService);
  private token = viewChild.required<ElementRef<HTMLElement>>('token');

  readonly p = input.required<BookProgress>();
  readonly picked = input<string | null>(null);
  readonly pickedRoute = input<string | null>(null);
  readonly move = input<{ from: number; to: number } | undefined>();
  readonly still = input(false);
  /** Shows the regional plates, painted at a larger scale, over the region being inspected. */
  readonly detail = input(false);
  readonly region = input<string | null>(null);
  readonly pick = output<string>();

  private open = computed(() => destinations(this.book, this.p()));

  readonly marks = computed(() => {
    const p = this.p(), open = new Set(this.p().phase === 'map' ? this.open().map((x) => x.id) : []);
    return this.book.places.flatMap((place) => {
      if (place.kind === 'skirmish') return []; // part of the story of the town, not a place of its own
      const done = p.results[place.id], target = place.id === p.target;
      if (done) return [{ place, state: done === 'heroes' ? 'won' : 'lost', icon: done === 'heroes' ? 'mk-won' : 'mk-lost', open: false, tag: '', note: done === 'heroes' ? 'Victoria de los héroes' : 'Victoria del Hueco' }];
      if (target) return [{ place, state: 'target', icon: 'mk-target', open: false, tag: '', note: 'Destino de la expedición' }];
      if (place.kind === 'landmark') return p.known.includes(place.id) ? [{ place, state: 'landmark', icon: 'mk-star', open: false, tag: '', note: 'Lugar descubierto' }] : [];
      if (place.kind !== 'mission' || !this.open().includes(place)) return [];
      return [{ place, state: place.mapId ? 'open' : 'closed', icon: place.mapId ? 'mk-open' : 'mk-closed', open: open.has(place.id), tag: place.mapId ? '' : 'mazmorra pendiente', note: place.mapId ? 'Destino disponible' : 'Se puede viajar; su mazmorra aún no existe' }];
    });
  });

  private current = computed(() => this.book.routes.find((r) => r.id === this.p().route));
  readonly roads = computed(() => {
    const p = this.p(), open = new Set(this.open().map((x) => x.id)), picked = this.picked();
    const known = p.phase === 'map' ? this.book.routes.filter((r) => open.has(r.to) && routesTo(this.book, p, r.to).includes(r)) : [];
    const list = [...this.book.routes.filter((r) => p.walked.includes(r.id) && r !== this.current()), ...known.filter((r) => !p.walked.includes(r.id))];
    const out = list.map((r) => ({ id: r.id, d: path(roadOf(r)), state: p.walked.includes(r.id) ? 'walked' : 'open', picked: r.to === picked && r.id === (this.pickedRoute() ?? routesTo(this.book, p, r.to)[0]?.id) }));
    const now = this.current();
    if (now) out.push({ id: now.id + ':all', d: path(roadOf(now)), state: 'active', picked: false }, { id: now.id, d: path(roadOf(now), progress(p)), state: 'walked', picked: false });
    return out;
  });

  /** Stages of the road. All look the same: what waits in each one is not told. */
  readonly stages = computed(() => {
    const p = this.p(), r = this.current();
    if (!r || p.phase !== 'travel') return [];
    const n = p.stops.length + 1;
    return p.stops.map((_, i) => ({ done: i < p.stop, p: along(roadOf(r), (i + 1) / n) }));
  });

  /** Land the party knows: painted in full colour. Places only heard of are half seen. */
  readonly seen = computed(() => {
    const p = this.p(), at = (x: Place, r: number, o = 1) => ({ x: x.x * W, y: x.y * H, r, o });
    return [
      at(this.hub, 235),
      ...this.book.places.filter((x) => x.id in p.results).map((x) => at(x, 150)),
      ...this.book.places.filter((x) => p.known.includes(x.id)).map((x) => at(x, 95)),
      ...this.open().map((x) => at(x, 105, .55)),
      ...(p.target ? [at(placeOf(this.book, p.target), p.phase === 'travel' ? 105 : 150, p.phase === 'travel' ? .55 : 1)] : []),
    ];
  });
  readonly trodden = computed(() => {
    const p = this.p(), now = this.current();
    return [...this.book.routes.filter((r) => p.walked.includes(r.id)).map((r) => path(roadOf(r))), ...(now && progress(p) ? [path(roadOf(now), progress(p))] : [])];
  });

  constructor() {
    effect((done) => {
      const el = this.token().nativeElement, r = this.current(), pts = r ? roadOf(r) : null, m = this.move(), end = progress(this.p());
      const put = (t: number) => { const a = pts ? along(pts, t) : { x: this.hub.x * W, y: this.hub.y * H }; el.style.left = `${(a.x / W) * 100}%`; el.style.top = `${(a.y / H) * 100}%`; };
      if (!m || !pts || this.still() || this.settings.s.reducedMotion) return put(m?.to ?? end);
      put(m.from);
      let frame = 0;
      const t0 = performance.now() + 950, ms = 1500; // the sheet finishes turning first
      const step = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - t0) / ms));
        put(m.from + (m.to - m.from) * (k * k * (3 - 2 * k)));
        el.classList.toggle('walking', k > 0 && k < 1);
        if (k < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      done(() => cancelAnimationFrame(frame));
    });
  }
}
