import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ABILITIES, CLASSES, ITEMS, bookHealth, bookLessons, illustrationOf } from '@aoth/game-core';
import { BOOK } from '../../core/campaign';
import { Desk, art, artSet, type View } from './desk';

const SLOTS = ['weapon', 'offhand', 'trinket'] as const;
/** What Garrán lays out: the gear that exists in the game and is not class equipment nor a relic. */
const WARES = Object.values(ITEMS).filter((i) => !i.classSkill && i.rarity !== 'relic');
/** Class gear is drawn with the card of its skill, as in the dungeon. */
const picture = (id: string) => `assets/illustrations/${illustrationOf(id)}.webp`;

/** Camp and market: the painting over both pages, and the real party under it. */
@Component({
  selector: 'aoth-rest-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page.css', './rest-page.css'],
  host: { '[class.market]': '!camp()' },
  template: `
    <div class="picture"><img [src]="art(camp() ? 'camp' : 'market')" [attr.srcset]="artSet(camp() ? 'camp' : 'market')" sizes="(max-width: 900px) 800px, 1600px" alt="" /></div>
    <header class="title">
      <h2>{{ camp() ? 'El campamento' : 'El mercado' }}</h2>
      <p class="kicker">{{ camp() ? 'Al raso, cerca de Brasal' : 'Plaza de Brasal' }}</p>
    </header>

    @if (!camp()) {
      <section class="stall" aria-label="Puesto de Garrán">
        <p class="line"><b>Garrán, maestra del mercado</b>Los puestos huelen a hierro y a sebo. Hoy solo se mira: el de las monedas no ha vuelto.</p>
        <ul class="wares">
          @for (w of WARES; track w.id) { <li><img [src]="picture(w.id)" alt="" /><b>{{ w.name }}</b><small>{{ w.description }}</small></li> }
        </ul>
        <p class="note" data-testid="market-closed">Todavía no se puede comprar ni vender.</p>
      </section>
    }

    <section class="heroes" [attr.aria-label]="camp() ? 'Héroes junto al fuego' : 'Mochilas del grupo'" data-testid="party">
      @for (h of heroes(); track h.id) {
        <article [attr.data-testid]="'hero-' + h.id">
          <img class="face" [src]="art(h.art)" alt="" />
          <h3>{{ h.name }}</h3>
          <p class="state">{{ h.cls ?? h.role }} · <span data-testid="xp">{{ h.xp }} XP</span><br /><span [class.hurt]="h.hp < h.max">{{ h.hp }} de {{ h.max }} de vida</span></p>
          @if (h.lessons.length) {
            <p class="ask">Cartas de su clase</p>
            <div class="learn">
              @for (u of h.lessons; track u.ability) {
                <button type="button" class="lesson" [disabled]="still() || !u.affordable" [title]="ABILITIES[u.ability].description" [attr.data-testid]="'learn-' + h.id + '-' + u.ability" (click)="learn(h.id, u.ability)"><img [src]="picture(u.ability)" alt="" />{{ ABILITIES[u.ability].name }} <small>{{ u.xp }} XP</small></button>
              }
            </div>
          }
          @if (!camp() || !h.lessons.length) {
            <div class="pack">
              @for (i of h.worn; track $index) { <span class="item worn" [title]="i.name + ': ' + i.description"><img [src]="picture(i.id)" [alt]="i.name + ' (equipado)'" /></span> }
              @for (i of h.items; track i.id) {
                <button type="button" class="item" [class.on]="held()?.from === h.id && held()?.item === i.id" [disabled]="still()" [title]="i.name + ': ' + i.description" [attr.data-testid]="'item-' + h.id + '-' + i.id" (click)="hold(h.id, i.id)"><img [src]="picture(i.id)" [alt]="i.name + (i.n > 1 ? ', ' + i.n : '') + '. Dar a otro héroe'" />@if (i.n > 1) { <b>{{ i.n }}</b> }</button>
              }
            </div>
            @if (held(); as k) {
              @if (k.from !== h.id) { <button type="button" class="quiet" [attr.data-testid]="'give-' + h.id" (click)="give(h.id)">Dárselo a {{ h.name }}</button> }
              @else { <p class="note">{{ ITEMS[k.item].name }}: ¿para quién?</p> }
            }
          }
        </article>
      }
    </section>

    <footer>
      @if (view().p.purse.gold) { <p class="note">Bolsa común: {{ view().p.purse.gold }} de oro.</p> }
      <span class="grow"></span>
      <button type="button" class="ink" data-testid="book-next" (click)="desk.act({ type: 'next' })">{{ camp() ? 'Apagar el fuego' : 'Volver al mapa' }}</button>
    </footer>
  `,
})
export class RestPageComponent {
  readonly desk = inject(Desk);
  readonly view = input.required<View>();
  readonly still = input(false);
  readonly art = art; readonly artSet = artSet; readonly picture = picture;
  readonly WARES = WARES; readonly ITEMS = ITEMS; readonly ABILITIES = ABILITIES;
  readonly camp = computed(() => this.view().page.kind === 'camp');
  /** Item being handed over. */
  readonly held = signal<{ from: string; item: string } | null>(null);

  readonly heroes = computed(() => {
    const p = this.view().p;
    return Object.entries(p.party).map(([id, h]) => ({
      id, ...BOOK.characters[id], ...bookHealth(p, id), cls: h.cls ? CLASSES[h.cls]?.name : undefined, xp: p.xp?.[id] ?? 0,
      // cards are bought at camp (REGLAMENTO §20.4.4); the ones already known are not offered again
      lessons: this.camp() ? bookLessons(p, id).filter((c) => !c.owned) : [],
      worn: SLOTS.flatMap((s) => (h.equipment[s] ? [ITEMS[h.equipment[s]!]] : [])),
      items: [...new Set(h.inventory)].map((i) => ({ ...ITEMS[i], n: h.inventory.filter((x) => x === i).length })),
    }));
  });

  constructor() {
    effect(() => {
      this.view();
      if (!this.still()) this.desk.forward.set(() => this.desk.act({ type: 'next' }));
    });
  }
  learn(hero: string, ability: string) { this.desk.audio.play('stamp'); this.desk.act({ type: 'learn', hero, ability }); }
  hold(from: string, item: string) {
    const k = this.held();
    this.desk.audio.play('click');
    this.held.set(k?.from === from && k.item === item ? null : { from, item });
  }
  give(to: string) {
    const k = this.held()!;
    this.held.set(null);
    this.desk.audio.play('loot');
    this.desk.act({ type: 'give', from: k.from, to, item: k.item });
  }
}
