import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ABILITIES, CLASSES, ITEMS, OMENS, bookHealth, bookLessons, canSell, compareGear, handsClash, holds, illustrationOf, resaleOf, sceneOf, shopAt, slotFor, suits, type EquipSlot, type Unit } from '@aoth/game-core';
import { t, type I18nKey } from '../../core/i18n';
import { ItemArtComponent, ItemCardComponent, wearText } from '../item-card';
import { MedalsComponent } from './spoils';
import { Desk, art, artSet, type View } from './desk';

const SLOTS: EquipSlot[] = ['weapon', 'offhand', 'armor', 'trinket', 'trinket2'];
/** Picture of a class card. */
const picture = (id: string) => `assets/illustrations/${illustrationOf(id)}.webp`;

/** Camp and market: the painting over both pages, and the real party under it. */
@Component({
  selector: 'aoth-rest-page',
  imports: [ItemArtComponent, ItemCardComponent, MedalsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page.css', './rest-page.css'],
  host: { '[class.market]': '!camp()' },
  template: `
    <div class="picture"><img [src]="art(painting())" [attr.srcset]="artSet(painting())" sizes="(max-width: 900px) 800px, 1600px" alt="" /></div>
    <header class="title">
      <h2>{{ camp() ? 'El campamento' : shop()?.name ?? 'El mercado' }}</h2>
      @if (camp() || !shop()) { <p class="kicker">{{ camp() ? 'Al raso' : 'Plaza del mercado' }}</p> }
    </header>

    @if (!camp() && ware(); as w) {
      <aside class="shown" aria-live="polite" (click)="pickWare(w)">
        <aoth-item-card [id]="w" [price]="ITEMS[w].price" [why]="tooDear(w)" />
        @if (instead(); as was) { <aoth-item-card class="was" [id]="was.item"><small class="note">Lleva {{ was.name }} ahora</small></aoth-item-card> }
      </aside>
    }
    @if (!camp()) {
      <section class="stall" [attr.aria-label]="'Puesto de ' + keeper().name">
        <p class="line"><b>{{ keeper().name }}{{ shop() ? '' : ', maestra del mercado' }}</b>{{ shop()?.line ?? 'Los puestos huelen a hierro y a sebo.' }} <span data-testid="gold">{{ view().p.purse.gold }} de oro</span> en la bolsa común.</p>
        <ul class="wares">
          @for (w of wares(); track w.id) {
            <li><button type="button" class="ware" [class.on]="ware() === w.id" [class.dear]="!!tooDear(w.id)" [disabled]="still()" [attr.data-testid]="'ware-' + w.id" [attr.data-rarity]="w.rarity" [title]="w.description" (click)="pickWare(w.id)"><aoth-item-art [id]="w.id" /><b>{{ w.name }}@if (w.n > 1) { ({{ w.n }}) }</b><small>{{ w.price }} de oro<br /><span>{{ w.description }}</span></small></button></li>
          }
          @for (id of sold(); track $index) { <li><p class="ware gone" data-testid="gone"><aoth-item-art [id]="id" /><b>{{ ITEMS[id].name }}</b><small>Vendido</small></p></li> }
        </ul>
        @if (short(); as s) { <p class="note" data-testid="shortage">{{ s }}</p> }
        @if (!shop() && view().p.market?.closing && !ware()) { <p class="note" data-testid="closing">Garrán saca todo lo que le queda: después de hoy solo venderá género del Acto II.</p> }
        @if (!wares().length) { <p class="note">{{ keeper().name }} no tiene más género{{ shop() ? '' : ' hasta la próxima visita' }}.</p> }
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
            <p class="ask">Cartas de su especialización</p>
            <div class="learn">
              @for (u of h.lessons; track u.ability) {
                <button type="button" class="lesson" [class.known]="u.owned" [disabled]="still() || u.owned || !u.affordable" [title]="ABILITIES[u.ability].description + (u.owned || u.affordable ? '' : ' Faltan ' + (u.xp - h.xp) + ' XP.')" [attr.data-testid]="'learn-' + h.id + '-' + u.ability" (click)="learn(h.id, u.ability)"><img [src]="picture(u.ability)" alt="" /><span>{{ ABILITIES[u.ability].name }}<i>{{ costOf(u.ability) }}</i></span><small>{{ u.owned ? 'Suya' : u.xp + ' XP' }}</small></button>
              }
            </div>
          }
          @if (ware(); as w) {
            <button type="button" class="quiet" [disabled]="still() || !!tooDear(w)" [title]="tooDear(w)" [attr.data-testid]="'buy-' + h.id" (pointerenter)="over.set(h.id)" (focus)="over.set(h.id)" (pointerleave)="over.set(null)" (blur)="over.set(null)" (click)="buy(h.id)">Comprar para {{ h.name }}</button>
            <p class="fit" [class.no]="!!bar(h.id, w)" [attr.data-testid]="'fit-' + h.id">{{ bar(h.id, w) || change(h.id, w) }}</p>
          }
          @if (!camp() || !h.lessons.length) {
            @if (held(); as k) {
              @if (k.from !== h.id) {
                @if (!k.worn && !ITEMS[k.item].classSkill) { <button type="button" class="quiet" [attr.data-testid]="'give-' + h.id" (click)="give(h.id)">Dárselo a {{ h.name }}</button> }
              }
            }
            <div class="pack">
              @for (i of h.worn; track $index) {
                <button type="button" class="item worn" [class.on]="held()?.from === h.id && held()?.item === i.id" [disabled]="still()" [title]="i.name + ' (equipado): ' + i.description" [attr.aria-label]="i.name + ' (equipado)'" [attr.data-testid]="'worn-' + h.id + '-' + i.id" (click)="hold(h.id, i.id, true)"><aoth-item-art [id]="i.id" /></button>
              }
              @for (i of h.items; track i.id) {
                <button type="button" class="item" [class.on]="held()?.from === h.id && held()?.item === i.id" [disabled]="still()" [title]="i.name + ': ' + i.description" [attr.aria-label]="i.name + (i.n > 1 ? ', ' + i.n : '') + '. Dar a otro héroe'" [attr.data-testid]="'item-' + h.id + '-' + i.id" (click)="hold(h.id, i.id)"><aoth-item-art [id]="i.id" />@if (i.n > 1) { <b>{{ i.n }}</b> }</button>
              }
            </div>
          }
        </article>
      }
    </section>

    @if (camp()) {
      <p class="note hollow" data-testid="hollow">El Hueco guarda {{ view().p.xp?.['hollow'] ?? 0 }} XP@if (hollowOmens().length) {. Presagios ganados: {{ hollowOmens() }}}.@if (hollowRelics().length) { <span data-testid="hollow-relics">Reliquias en su poder: <aoth-medals [of]="hollowRelics()" /></span> }</p>
    }

    <footer>
      @if (held(); as k) {
        <p class="note held"><aoth-medals [of]="[{ id: k.item, note: k.worn ? '' : bar(k.from, k.item) }]" /> {{ ITEMS[k.item].name }}@if (!k.worn && !ITEMS[k.item].classSkill) {: ¿para quién?}</p>
        @if (ITEMS[k.item].slot) { <button type="button" class="quiet" [attr.data-testid]="'equip-' + k.from" [disabled]="!k.worn && !!bar(k.from, k.item)" [title]="k.worn ? '' : bar(k.from, k.item)" (click)="equip()">{{ k.worn ? 'Quitárselo' : 'Equiparlo' }}</button> }
        @if (!camp() && canSell(view().p, k.from, k.item)) { <button type="button" class="quiet" [attr.data-testid]="'sell-' + k.from" (click)="sell()">Venderlo por {{ resaleOf(k.item) }} de oro</button> }
      } @else if (view().p.purse.gold) { <p class="note">Bolsa común: {{ view().p.purse.gold }} de oro.</p> }
      <span class="grow"></span>
      <button type="button" class="ink" data-testid="book-next" (click)="leave()">{{ camp() ? 'Apagar el fuego' : shop() ? 'Seguir la historia' : 'Volver al mapa' }}</button>
    </footer>
  `,
})
export class RestPageComponent {
  get book() { return this.desk.campaign.book(); }
  readonly desk = inject(Desk);
  readonly view = input.required<View>();
  readonly still = input(false);
  readonly art = art; readonly artSet = artSet; readonly picture = picture;
  readonly ITEMS = ITEMS; readonly ABILITIES = ABILITIES; readonly resaleOf = resaleOf; readonly canSell = canSell;
  readonly hollowOmens = computed(() => (this.view().p.hollow?.omens ?? []).map((id) => OMENS[id]?.name ?? id).join(', '));
  readonly hollowRelics = computed(() => (this.view().p.hollow?.relics ?? []).map((id) => ({ id, by: 'hollow' as const })));
  /** Hero whose purchase is being considered: what they wear in that place is laid beside the card. */
  readonly over = signal<string | null>(null);
  readonly instead = computed(() => {
    const w = this.ware(), hero = this.over(), p = this.view().p, worn = hero && p.party[hero]?.equipment;
    const item = w && worn && ITEMS[w]?.slot ? worn[slotFor(worn, w)] : undefined;
    return item ? { item, name: this.book.characters[hero!]?.name ?? '' } : null;
  });
  /** Bought on this visit, still on the stall with its mark. */
  readonly sold = computed(() => {
    const p = this.view().p, led = p.ledger ?? [];
    return led.slice(led.map((x) => x.kind).lastIndexOf('mission') + 1).flatMap((x) => (x.kind === 'buy' && x.place === this.shop()?.id ? x.items ?? [] : []));
  });
  tooDear(id: string) { const short = (ITEMS[id]?.price ?? 0) - this.view().p.purse.gold; return short > 0 ? `Faltan ${short} de oro` : ''; }
  /** Why a hero could carry it but not wear it. */
  bar(hero: string, id: string) { return ITEMS[id]?.slot ? wearText(hero, this.view().p.party[hero]!.equipment, id) : ''; }
  /** What would change if they wore it. */
  change(hero: string, id: string) {
    const p = this.view().p, equipment = p.party[hero]!.equipment, slot = ITEMS[id]?.slot;
    if (!slot) return 'Se guarda en la mochila';
    const at = slotFor(equipment, id), was = equipment[at], loses = handsClash({ ...equipment, [at]: id }) ? equipment[at === 'weapon' ? 'offhand' : 'weapon'] : undefined;
    const stats = compareGear({ defId: hero, equipment } as Unit, id).map((d) => `${t(({ maxHp: 'gearHealth', stamina: 'sheetStamina' }[d.stat as string] ?? d.stat) as I18nKey)} ${d.delta > 0 ? '+' : ''}${d.delta}`);
    return [was ? `En lugar de ${ITEMS[was]!.name}` : 'Ocupa un hueco libre', ...(loses ? [`deja ${ITEMS[loses]!.name}`] : []), ...stats, ...(suits(p, hero, id) ? [] : ['no es de su oficio'])].join(' · ');
  }
  /** The merchant of the story met on this page; without one, this is Garrán's market after a camp. */
  readonly shop = computed(() => (this.camp() ? undefined : shopAt(this.book, this.view().p)));
  readonly keeper = computed(() => this.book.characters[this.shop()?.keeper ?? 'garran'] ?? { name: 'Garrán' });
  readonly painting = computed(() => (this.camp() ? 'camp' : this.shop() ? sceneOf(this.book, this.view().p.scene!).art : 'market'));
  /** What is laid out: the merchant's own stock, or one card per hero plus one (REGLAMENTO §20.4.5). */
  readonly wares = computed(() => {
    const ids = this.shop()?.wares ?? this.view().p.market?.shown ?? [];
    return [...new Set(ids)].map((id) => ({ ...ITEMS[id]!, n: ids.filter((x) => x === id).length }));
  });
  /** Why the market lays out so little. */
  readonly short = computed(() => {
    const s = this.book.shortage, p = this.view().p;
    return s && !this.camp() && !this.shop() && p.market?.act === 1 && !p.market.closing && s.when.every((c) => holds(p, c)) ? s.note : '';
  });
  /** Card of the stall being bought. */
  readonly ware = signal<string | null>(null);
  readonly camp = computed(() => this.view().page.kind === 'camp');
  /** Item being handed over. */
  readonly held = signal<{ from: string; item: string; worn?: boolean } | null>(null);

  readonly heroes = computed(() => {
    const p = this.view().p;
    return Object.entries(p.party).map(([id, h]) => ({
      id, ...this.book.characters[id], ...bookHealth(p, id), cls: h.cls ? CLASSES[h.cls]?.name : undefined, xp: p.xp?.[id] ?? 0,
      // cards are bought at camp (REGLAMENTO §20.4.4); once all are known the pack takes their place
      lessons: this.camp() && bookLessons(p, id).some((c) => !c.owned) ? bookLessons(p, id) : [],
      worn: SLOTS.flatMap((s) => (h.equipment[s] ? [ITEMS[h.equipment[s]!]] : [])),
      items: [...new Set(h.inventory)].map((i) => ({ ...ITEMS[i], n: h.inventory.filter((x) => x === i).length })),
    }));
  });

  constructor() {
    effect(() => {
      this.view();
      if (!this.still()) this.desk.forward.set(() => this.leave());
    });
  }
  leave() { if (this.shop()) this.desk.browse(false); else this.desk.act({ type: 'next' }); }
  /** What playing it costs in a dungeon, apart from the XP of learning it. */
  costOf(id: string) {
    const a = ABILITIES[id]!;
    return (a.kind === 'passive' ? 'Pasiva' : a.kind === 'reaction' ? 'Reacción' : a.cost ? 'Acción' : 'Sin acción') + (a.fatigue ? ` · ${a.fatigue} de fatiga` : '');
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
