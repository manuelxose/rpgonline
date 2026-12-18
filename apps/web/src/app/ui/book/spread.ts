import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ChroniclePageComponent } from './chronicle-page';
import type { View } from './desk';
import { MapPageComponent } from './map-page';
import { RestPageComponent } from './rest-page';
import { ScenePageComponent } from './scene-page';

/** Two facing pages. `still` copies are the pictures printed on a sheet while it turns: no sound, no timers, no actions. */
@Component({
  selector: 'aoth-spread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MapPageComponent, ScenePageComponent, RestPageComponent, ChroniclePageComponent],
  styles: `
    :host { position: absolute; inset: 0; display: block; }
    .paper { position: absolute; top: 0; width: 50%; height: 100%; }
    .paper.l { left: 0; } .paper.r { right: 0; }
    .frontis { position: absolute; right: 4.5%; top: 9.4%; width: 41%; aspect-ratio: 3 / 4; object-fit: cover; mix-blend-mode: multiply; -webkit-mask: radial-gradient(farthest-side, #000 84%, transparent 100%); mask: radial-gradient(farthest-side, #000 84%, transparent 100%); }
    /* the pages curve down into the stitching, over whatever is printed on them */
    .gutter { position: absolute; inset: 0; pointer-events: none; background:
      linear-gradient(90deg, transparent 41%, rgba(60, 30, 10, .1) 45.5%, rgba(48, 22, 8, .34) 48.7%, rgba(24, 9, 3, .74) 49.85%, rgba(24, 9, 3, .78) 50.1%, rgba(48, 22, 8, .3) 51.2%, rgba(255, 240, 205, .12) 54%, transparent 58%),
      linear-gradient(90deg, rgba(40, 18, 6, .28), transparent 2.2%, transparent 97.8%, rgba(40, 18, 6, .28)); }
    .map .gutter { opacity: .62; } /* names are written across it */
    .flyleaf .gutter { left: 50%; background: linear-gradient(90deg, rgba(24, 9, 3, .7), rgba(48, 22, 8, .25) 3%, transparent 14%); }
  `,
  template: `
    <div [class]="kind()">
      @if (kind() !== 'flyleaf') { <img class="paper l" src="assets/campaign/page-left.webp" alt="" /> }
      <img class="paper r" src="assets/campaign/page-right.webp" alt="" />
      @switch (kind()) {
        @case ('flyleaf') {
          <img class="frontis" [src]="'assets/campaign/chapter-' + (view().p.bookId === 'vigilia' ? 2 : view().p.bookId === 'sangre' ? 3 : 1) + '.webp'" alt="" />
        }
        @case ('map') { <aoth-map-page [view]="view()" [still]="still()" /> }
        @case ('scene') { <aoth-scene-page [view]="view()" [still]="still()" /> }
        @case ('chronicle') { <aoth-chronicle-page [view]="view()" [still]="still()" /> }
        @default { <aoth-rest-page [view]="view()" [still]="still()" /> }
      }
      <div class="gutter"></div>
    </div>
  `,
})
export class SpreadComponent {
  readonly view = input.required<View>();
  readonly still = input(false);
  readonly kind = computed(() => this.view().page.kind);
}
