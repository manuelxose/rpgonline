import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ABILITIES, CLASSES, ITEMS, OMENS, RELICS, bookHealth, bookLessons, illustrationOf, resaleOf } from '@aoth/game-core';
import { BOOK } from '../../core/campaign';
import { Desk, art, artSet, type View } from './desk';

const SLOTS = ['weapon', 'offhand', 'trinket'] as const;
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
        <p class="line"><b>Garrán, maestra del mercado</b>Los puestos huelen a hierro y a sebo. <span data-testid="gold">{{ view().p.purse.gold }} de oro</span> en la bolsa común.</p>
        <ul class="wares">
          @for (w of wares(); track w.id) {
            <li><button type="button" class="ware" [class.on]="ware() === w.id" [disabled]="still()" [attr.data-testid]="'ware-' + w.id" [title]="w.description" (click)="pickWare(w.id)"><img [src]="picture(w.id)" alt="" /><b>{{ w.name }}</b><small>{{ w.price }} de oro<br /><span>{{ w.description }}</span></small></button></li>
          }
        </ul>
        @if (view().p.market?.closing) { <p class="note" data-testid="closing">Garrán saca todo lo que le queda: después de hoy solo venderá género del Acto II.</p> }
        @if (!wares().length) { <p class="note">Garrán no tiene más género hasta la próxima visita.</p> }
        @else if (ware(); as w) { <p class="note">{{ ITEMS[w].name }}: ¿para quién?</p> }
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
          @if (ware(); as w) {
            <button type="button" class="quiet" [disabled]="still() || view().p.purse.gold < (ITEMS[w].price ?? 0)" [attr.data-testid]="'buy-' + h.id" (click)="buy(h.id)">Comprar para {{ h.name }}</button>
          }
          @if (!camp() || !h.lessons.length) {
            <div class="pack">
              @for (i of h.worn; track $index) {
                <button type="button" class="item worn" [class.on]="held()?.from === h.id && held()?.item === i.id" [disabled]="still()" [title]="i.name + ' (equipado): ' + i.description" [attr.data-testid]="'worn-' + h.id + '-' + i.id" (click)="hold(h.id, i.id, true)"><img [src]="picture(i.id)" [alt]="i.name + ' (equipado)'" /></button>
              }
              @for (i of h.items; track i.id) {
                <button type="button" class="item" [class.on]="held()?.from === h.id && held()?.item === i.id" [disabled]="still()" [title]="i.name + ': ' + i.description" [attr.data-testid]="'item-' + h.id + '-' + i.id" (click)="hold(h.id, i.id)"><img [src]="picture(i.id)" [alt]="i.name + (i.n > 1 ? ', ' + i.n : '') + '. Dar a otro héroe'" />@if (i.n > 1) { <b>{{ i.n }}</b> }</button>
              }
            </div>
            @if (held(); as k) {
              @if (k.from !== h.id) {
                @if (!k.worn && !ITEMS[k.item].classSkill) { <button type="button" class="quiet" [attr.data-testid]="'give-' + h.id" (click)="give(h.id)">Dárselo a {{ h.name }}</button> }
              }
            }
          }
        </article>
      }
    </section>

    @if (camp()) {
      <p class="note hollow" data-testid="hollow">El Hueco guarda {{ view().p.xp?.['hollow'] ?? 0 }} XP@if (hollowOmens().length) {. Presagios ganados: {{ hollowOmens() }}}@if (hollowRelics().length) {. Reliquias de sus heraldos: {{ hollowRelics() }}}.</p>
    }

    <footer>
      @if (held(); as k) {
        <p class="note held">{{ ITEMS[k.item].name }}@if (!k.worn && !ITEMS[k.item].classSkill) {: ¿para quién?}</p>
        @if (ITEMS[k.item].slot) { <button type="button" class="quiet" [attr.data-testid]="'equip-' + k.from" (click)="equip()">{{ k.worn ? 'Quitárselo' : 'Equiparlo' }}</button> }
        @if (!camp() && !ITEMS[k.item].relic) { <button type="button" class="quiet" [attr.data-testid]="'sell-' + k.from" (click)="sell()">Venderlo por {{ resaleOf(k.item) }} de oro</button> }
      } @else if (view().p.purse.gold) { <p class="note">Bolsa común: {{ view().p.purse.gold }} de oro.</p> }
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
  readonly ITEMS = ITEMS; readonly ABILITIES = ABILITIES; readonly resaleOf = resaleOf;
  readonly hollowOmens = computed(() => (this.view().p.hollow?.omens ?? []).map((id) => OMENS[id]?.name ?? id).join(', '));
  readonly hollowRelics = computed(() => (this.view().p.hollow?.relics ?? []).map((id) => RELICS[id]?.name ?? id).join(', '));
  /** What Garrán lays out this visit: one card per hero plus one (REGLAMENTO §20.4.5). */
  readonly wares = computed(() => (this.view().p.market?.shown ?? []).map((id) => ITEMS[id]!));
  /** Card of the stall being bought. */
  readonly ware = signal<string | null>(null);
  readonly camp = computed(() => this.view().page.kind === 'camp');
  /** Item being handed over. */
  readonly held = signal<{ from: string; item: string; worn?: boolean } | null>(null);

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
  hold(from: string, item: string, worn = false) {
    const k = this.held();
    this.desk.audio.play('click');
    this.ware.set(null);
    this.held.set(k?.from === from && k.item === item ? null : { from, item, worn });
  }
  pickWare(id: string) { this.desk.audio.play('click'); this.held.set(null); this.ware.set(this.ware() === id ? null : id); }
  buy(hero: string) { const item = this.ware()!; this.ware.set(null); this.desk.audio.play('loot'); this.desk.act({ type: 'buy', item, hero }); }
  sell() { const k = this.held()!; this.held.set(null); this.desk.audio.play('loot'); this.desk.act({ type: 'sell', hero: k.from, item: k.item }); }
  equip() { const k = this.held()!; this.held.set(null); this.desk.audio.play('stamp'); this.desk.act({ type: 'equip', hero: k.from, item: k.item }); }
  give(to: string) {
    const k = this.held()!;
    this.held.set(null);
    this.desk.audio.play('loot');
    this.desk.act({ type: 'give', from: k.from, to, item: k.item });
  }
}
