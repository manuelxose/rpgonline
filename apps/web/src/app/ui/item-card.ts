import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FAMILY_NAME, ITEMS, RELICS, RELIC_ROWS, artOf, illustrationOf, linesOf, weaponCard, wearBlock, type DieType, type Family, type HeroProgress, type Theme } from '@aoth/game-core';
import { DIE_STYLE } from '../render/dice-tray';
import { lang, t, tc, tm } from '../core/i18n';
import { ICONS, IconComponent, ITEM_ICON } from './icon';

/** Colours of the plate an entry shows until it is painted, by what it is made of. */
const TONE: Record<Theme, [string, string]> = {
  forge: ['#7a3a17', '#f0a35a'], bone: ['#6b6048', '#efe2bd'], crystal: ['#3d3f72', '#b9c4ff'], root: ['#3d4a22', '#c2d08a'], marsh: ['#24463f', '#8fcab4'], ruin: ['#55483a', '#d8c19a'],
  ash: ['#45413f', '#cfc8c0'], ice: ['#2c5266', '#bfe6f2'], fire: ['#7d2416', '#ffb46a'], light: ['#7c6224', '#fff0b8'], shadow: ['#2f2338', '#c3a6dd'],
};
const FAMILY_ICON: Record<Family, string> = {
  shortsword: 'sword', longsword: 'sword', greatsword: 'greatsword', axe: 'axe', dagger: 'dagger', mace: 'mace', hammer: 'hammer', pick: 'pick', spear: 'spear', halberd: 'halberd', scythe: 'scythe', sickle: 'sickle', club: 'mace', flail: 'flail', polehook: 'polehook', thrown: 'dagger', sidearm: 'dagger',
  lightbow: 'bow', longbow: 'bow', compoundbow: 'bow', crossbow: 'crossbow', handcrossbow: 'crossbow', sling: 'sling', firearm: 'firearm', exotic: 'crossbow',
  wand: 'wand', staff: 'staff', scepter: 'mace', rune: 'rune', grimoire: 'book', focus: 'focus', orb: 'orb', seal: 'seal', summoner: 'skull',
  buckler: 'shield', shield: 'shield', lightarmor: 'armor', mediumarmor: 'armor', heavyarmor: 'armor', robe: 'cloak', cloak: 'cloak',
  ring: 'ring', pendant: 'amulet', brooch: 'seal', mask: 'mask', helm: 'helm', gloves: 'gloves', bracer: 'bracer', belt: 'belt', boots: 'boots', talisman: 'amulet',
  potion: 'potion', food: 'food', bomb: 'bomb', scroll: 'scroll', tool: 'pick', map: 'map', device: 'gear',
};
const ROLE_ICON = { offence: 'sword', defence: 'shield', support: 'heal', field: 'flag', command: 'crown', events: 'hourglass' } as Record<string, string>;
const RELIC = Object.fromEntries(RELIC_ROWS.map((r) => [r.id, r]));

export const itemIcon = (id: string): string => {
  const i = ITEMS[id];
  return i?.relic ? ROLE_ICON[RELIC[id]?.role ?? ''] ?? 'amulet' : i?.family ? FAMILY_ICON[i.family as Family] : ITEM_ICON[id] ?? 'bag';
};
/** Painted picture of an item, or nothing while it waits for one (docs/OBJETOS.md): the pages draw its plate instead. */
export const pictureOf = (id: string, hollow = false): string | null =>
  artOf(id) === 'ART_READY' ? `assets/illustrations/${illustrationOf(id)}${hollow ? '.hollow' : ''}.webp`
    : ITEMS[id]?.classSkill || illustrationOf(id) !== id ? `assets/illustrations/${illustrationOf(id)}.webp` : null;

/** The picture of an item, whatever the size: fills the box it is given. */
@Component({
  selector: 'aoth-item-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.hollow]': 'hollow()', '[class.painted]': '!!src()', '[style.--deep]': 'tone()[0]', '[style.--lit]': 'tone()[1]' },
  template: `@if (src(); as s) { <img [src]="s" alt="" draggable="false" loading="lazy" /> } @else {
    <svg viewBox="0 0 24 24" aria-hidden="true" [attr.data-pending]="id()"><title>{{ t('artPending') }}</title><path [attr.d]="path()" /></svg>
  }`,
  styles: [`
  :host { display: block; position: relative; overflow: hidden; background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--lit) 34%, var(--deep)), var(--deep) 62%, #120c0c); }
  :host(.hollow) { background: radial-gradient(circle at 50% 60%, #5b1420, #1d0a12 62%, #080406); }
  img, svg { display: block; width: 100%; height: 100%; pointer-events: none; }
  /* the whole square, however wide the box: its sides melt into the ground it is painted on */
  :host(.painted) { background: #21120b; }
  img { width: auto; max-width: 100%; aspect-ratio: 1; margin-inline: auto; object-fit: cover; mask: linear-gradient(90deg, #0000, #000 12% 88%, #0000); }
  path { fill: none; stroke: var(--lit); stroke-width: 1.1; stroke-linecap: round; stroke-linejoin: round; transform: translate(12px, 12px) scale(.66) translate(-12px, -12px); }
  :host(.hollow) path { stroke: #e98a7c; }
  `],
})
export class ItemArtComponent {
  readonly id = input.required<string>();
  readonly hollow = input(false);
  readonly t = t;
  readonly src = computed(() => pictureOf(this.id(), this.hollow()));
  readonly tone = computed(() => TONE[(ITEMS[this.id()]?.theme ?? 'ruin') as Theme]);
  readonly path = computed(() => ICONS[itemIcon(this.id())]);
}

export const slotKey = { weapon: 'slotWeapon', offhand: 'slotOffhand', armor: 'slotArmor', trinket: 'slotTrinket', trinket2: 'slotTrinket' } as const;
/** Why a hero cannot wear it, in words; empty when they can. */
export function wearText(hero: string, equipment: HeroProgress['equipment'], id: string): string {
  const b = wearBlock(hero, equipment, id);
  return !b ? '' : b === 'twice' ? t('wearTwice') : t('wearNeeds', { attr: tm({ key: `attr_${b.attribute}` }), need: b.need, has: b.has });
}

/**
 * The card of an item (docs/OBJETOS.md): inventory, market, chests, rewards and the armoury all show this one. Numbers and
 * rules come from the catalogue, never from the card. A relic shows the face its owner uses; the other one only when asked for.
 */
@Component({
  selector: 'aoth-item-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ItemArtComponent],
  host: { '[attr.data-rarity]': 'item()?.rarity', '[class.hollow]': 'hollow()', '[class.off]': '!!blocked()', '[attr.data-testid]': "'card-' + id()", role: 'article', '[attr.aria-label]': 'name()' },
  template: `
    @if (item(); as i) {
      <div class="art">
        <aoth-item-art [id]="i.id" [hollow]="hollow()" />
        <small class="kind">{{ kind() }}</small>
        @if (value(); as v) { <span class="value" [class.found]="found()">{{ v }}</span> }
        @if (blocked(); as b) { <span class="stamp" data-testid="card-blocked">{{ b }}</span> }
      </div>
      <h3>{{ name() }}</h3>
      @if (dice().length || i.hands || reach()) {
        <p class="nums">
          @for (d of dice(); track $index) { <i class="die" [style.background]="DIE[d].body" [style.border-color]="DIE[d].edge" [title]="DIE[d].name"></i> }
          @if (reach(); as r) { <span [title]="t('range')"><aoth-icon name="focus" [size]="13" />{{ r }}</span> }
          @if (i.hands; as h) { <span [title]="t('handsNeeded', { n: h })"><aoth-icon name="hand" [size]="13" />{{ h }}</span> }
        </p>
      }
      <ul>@for (l of lines(); track $index) { <li [class.ember]="l.startsWith('✦')">{{ l }}</li> }</ul>
      @if (why(); as w) { <p class="why" data-testid="card-why">{{ w }}</p> }
      @if (flavor(); as f) { <p class="flavor">{{ f }}</p> }
      <ng-content />
    }`,
  styles: [`
  :host { --edge: #795730; display: flex; flex-direction: column; gap: 5px; min-width: 0; padding: 7px; border: 3px double var(--edge); border-radius: 9px; color: #361909; text-align: left; font: 14px/1.22 var(--sans);
    background: radial-gradient(ellipse at 42% 45%, #fff5cd, #eed4a1 63%, #c0905a); box-shadow: inset 0 0 8px #91552766, 0 2px #6b3b19, 2px 5px 8px #18090366; }
  :host([data-rarity=uncommon]) { --edge: #275f46; } :host([data-rarity=rare]) { --edge: #214865; } :host([data-rarity=relic]) { --edge: #983924; }
  :host(.hollow) { --edge: #7c1c2a; color: #f0d8c4; background: radial-gradient(ellipse at 42% 45%, #43212a, #241018 63%, #10070c); }
  .art { position: relative; height: 118px; }
  aoth-item-art { height: 100%; border-radius: 5px; border: 1px solid var(--edge); }
  .kind { position: absolute; top: -4px; left: -4px; padding: 3px 7px; font: 700 11.5px/1.1 var(--sans); color: #ffedc9; background: var(--edge); border: 1px solid #e6bd77; border-radius: 3px; }
  .value { position: absolute; right: -4px; bottom: -4px; padding: 3px 8px; font: 700 14px/1.1 var(--serif); color: #fff1c6; background: #7a1f14; border: 1px solid #f4d18c; border-radius: 12px; }
  .value.found { background: #6d4c1a; }
  .stamp { position: absolute; left: 6%; right: 6%; top: 38%; padding: 4px; text-align: center; font: 700 14px/1.15 var(--serif); color: #fff1c6; background: #541620ee; border: 1px solid #f4d18c; border-radius: 3px; rotate: -4deg; }
  :host(.off) aoth-item-art { filter: grayscale(.85) brightness(.7); }
  h3 { margin: 2px 0 0; font: 700 16px/1.1 var(--serif); letter-spacing: 0; overflow-wrap: anywhere; }
  .nums { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 0; }
  .nums span { display: inline-flex; align-items: center; gap: 2px; margin-left: 5px; font-weight: 700; }
  .die { width: 14px; height: 14px; border: 2px solid; border-radius: 3px; }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 3px; }
  li { overflow-wrap: anywhere; } li.ember { padding-left: 6px; border-left: 2px solid #c0761c; }
  .why { margin: 0; font-weight: 700; color: #8e1b12; } :host(.hollow) .why { color: #ffb09c; }
  .flavor { margin: auto 0 0; padding-top: 3px; font: italic 13px/1.2 Georgia, serif; opacity: .82; }
  `],
})
export class ItemCardComponent {
  readonly id = input.required<string>();
  /** The enemy face of a relic. */
  readonly hollow = input(false);
  /** What it costs here; without it no price is shown. */
  readonly price = input<number>();
  /** Gold it is worth as a find: never shown as a price. */
  readonly found = input<number>();
  /** Stamp over the picture: sold out, spent… */
  readonly blocked = input('');
  /** Why it cannot be bought, worn or used now. */
  readonly why = input('');
  readonly t = t; readonly DIE = DIE_STYLE as Record<DieType, { body: string; edge: string; name: string }>;
  readonly item = computed(() => ITEMS[this.id()]);
  readonly name = computed(() => tc((this.hollow() && RELICS[this.id()] ? 'relic:' : 'item:') + this.id()));
  readonly value = computed(() => (this.price() !== undefined ? t('priceGold', { n: this.price()! }) : this.found() ? t('worthGold', { n: this.found()! }) : ''));
  readonly kind = computed(() => {
    const i = this.item()!, f = i.family && FAMILY_NAME[i.family as Family];
    return i.relic ? t(this.hollow() ? 'relicHollow' : 'relic') : `${f ? f[lang() === 'es' ? 0 : 1] : i.slot ? t(slotKey[i.slot]) : t('consumable')}`;
  });
  readonly dice = computed((): DieType[] => { const a = !this.hollow() && this.item()?.slot === 'weapon' ? weaponCard(this.id()) : undefined; return a?.dice ? ['ivory', ...a.dice] : []; });
  readonly reach = computed(() => (this.dice().length ? weaponCard(this.id())?.range : 0) || 0);
  readonly lines = computed(() => {
    const card = weaponCard(this.id()); // the older weapons say what they give, and their own card what they do
    return linesOf(this.id(), lang(), this.hollow()) ?? [tc('item.desc:' + this.id()), ...(card ? [`${tc('ability:' + card.id)}: ${tc('ability.desc:' + card.id)}`] : [])];
  });
  readonly flavor = computed(() => tc((this.hollow() ? 'relic.flavor:' : 'item.flavor:') + this.id()));
}
