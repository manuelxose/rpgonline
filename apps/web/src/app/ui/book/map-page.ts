import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, untracked } from '@angular/core';
import { destinations, placeOf, routesTo } from '@aoth/game-core';
import { Desk, art, type View } from './desk';
import { W, days } from './geometry';
import { WorldComponent, roadOf } from './world';

const ACTS = ['Introducción', 'Acto primero', 'Acto segundo', 'Final'];
const LAND = { road: 'camino', mountain: 'montaña', water: 'agua', forest: 'bosque' };

/** The world across both pages, with the note about the destination being considered pinned on the far side. */
@Component({
  selector: 'aoth-map-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WorldComponent],
  styleUrls: ['./page.css', './map-page.css'],
  template: `
    <div class="plate" data-testid="map-page">
      <aoth-world [p]="view().p" [picked]="desk.picked()" [pickedRoute]="desk.pickedRoute()" [move]="move()" [still]="still()" (pick)="choose($event)" />
    </div>
    <img class="frame" src="assets/campaign/map-frame.webp" alt="" />
    <img class="compass" src="assets/campaign/compass.webp" alt="" />
    @if (!move()) {
      <header class="cartouche" [style.left.%]="book.id === 'ashes' ? null : 36">
        <h2>{{ view().p.phase === 'map' ? '¿Adónde vais?' : 'El mundo conocido' }}</h2>
        <p>{{ hint() }}</p>
      </header>
      <button type="button" class="ink inspect" data-testid="inspect-map" (click)="desk.inspecting.set(true)">Examinar el mapa</button>
    }
    @if (card(); as c) {
      <aside class="note-card" tabindex="-1" [class.left]="c.left" data-testid="route-card" aria-live="polite">
        <img class="view" [src]="art(c.place.art)" alt="" />
        <p class="kicker">{{ acts[c.place.act ?? 0] }} · {{ c.region }}</p>
        <h3>{{ c.place.name }}</h3>
        @for (r of c.routes; track r.route.id) {
          <label class="route" [class.on]="r.on">
            <input type="radio" name="route" [checked]="r.on" (change)="desk.pickedRoute.set(r.route.id)" [attr.data-testid]="'route-' + r.route.id" />
            <b>{{ r.route.name }}</b>
            <span>{{ r.distance }}</span>
            @if (r.icons.length) { <span class="icons">@for (i of r.icons; track $index) { <img [src]="'assets/campaign/st-' + i + '.webp'" [alt]="land[i]" [title]="land[i]" /> }</span> }
            <em>{{ r.route.rumour }}</em>
          </label>
        }
        @if (!c.place.mapId) { <p class="warn">Se puede hacer el viaje, pero la mazmorra todavía no está construida. La misión no se podrá jugar ni decidir.</p> }
        <div class="pair"><button type="button" class="ink seal" data-testid="set-out" (click)="setOut()">Emprender el viaje</button>
          <button type="button" class="quiet" (click)="desk.picked.set(null)">Pensarlo mejor</button></div>
      </aside>
    }
  `,
})
export class MapPageComponent {
  get book() { return this.desk.campaign.book(); }
  readonly desk = inject(Desk);
  readonly view = input.required<View>();
  readonly still = input(false);
  readonly art = art; readonly acts = ACTS; readonly land = LAND;
  readonly move = computed(() => { const g = this.view().page; return g.kind === 'map' ? g.move : undefined; });

  readonly hint = computed(() => {
    const p = this.view().p, open = destinations(this.book, p);
    if (p.phase !== 'map') return 'Lo pintado es lo que habéis visto. Lo demás, lo que os han contado.';
    if (open.some((x) => x.mapId)) return 'Elegid un destino sobre el mapa.';
    return 'Los caminos abiertos llevan a mazmorras que aún no están construidas. La campaña seguirá por ahí.';
  });
  readonly card = computed(() => {
    const id = this.desk.picked(), p = this.view().p;
    if (!id || this.still() || p.phase !== 'map') return null;
    const place = placeOf(this.book, id), known = routesTo(this.book, p, id), chosen = this.desk.pickedRoute() ?? known[0]?.id;
    const way = known.length ? roadOf(known.find((r) => r.id === chosen)!) : [];
    return {
      // on the side of the book the road does not cross
      left: way.reduce((x, q) => x + q.x, 0) / (way.length || 1) > W / 2,
      place, region: this.book.regions.find((r) => r.id === place.region)!.name,
      routes: known.map((route) => {
        const n = p.walked.includes(route.id) ? 0 : route.stops.length, d = days(roadOf(route));
        return { route, on: route.id === chosen, icons: [...new Set(route.stops.flatMap((s) => ('icon' in s ? [s.icon] : [])))],
          distance: n ? `${n} ${n === 1 ? 'etapa' : 'etapas'} · ${d} ${d === 1 ? 'día' : 'días'} a pie` : p.walked.includes(route.id) ? 'Camino ya conocido' : 'A un paso de la plaza' };
      }),
    };
  });

  choose(id: string) { this.keyed = this.spot(id)?.matches(':focus-visible') ? id : ''; this.desk.audio.play('click'); this.desk.pickedRoute.set(null); this.desk.picked.set(id); }

  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private injector = inject(Injector);
  /** Place chosen from the keyboard: the note is at the far end of the page, so the focus goes to it, and back to the place if it is put away. */
  private keyed = '';
  private spot(id: string) { return this.host.querySelector<HTMLElement>(`[data-testid="go-${id}"]`); }
  constructor() {
    effect(() => {
      const id = this.desk.picked(), was = this.keyed;
      if (!was) return;
      if (!id) this.keyed = '';
      untracked(() => afterNextRender(() => {
        if (id) this.host.querySelector<HTMLElement>('.note-card')?.focus({ preventScroll: true });
        else if (document.activeElement === document.body || document.activeElement?.classList.contains('pages')) this.spot(was)?.focus({ preventScroll: true });
      }, { injector: this.injector }));
    });
  }
  setOut() { this.desk.act({ type: 'go', to: this.desk.picked()!, route: this.desk.pickedRoute() ?? undefined }); }
}
