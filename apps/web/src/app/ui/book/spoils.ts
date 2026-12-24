import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ITEMS, RELICS, placeOf, type BookProgress, type CampaignBook, type Transaction, type Victor } from '@aoth/game-core';
import { ItemArtComponent, ItemCardComponent } from '../item-card';

/** Relics and cards as small medals; pressing one opens its card, with the face its owner uses. */
@Component({
  selector: 'aoth-medals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ItemArtComponent, ItemCardComponent],
  template: `
    @for (m of of(); track m.id + $index) {
      <button type="button" [class.theirs]="m.by === 'hollow'" [attr.data-testid]="'medal-' + m.id" [title]="nameOf(m)" [attr.aria-label]="'Ver la carta: ' + nameOf(m)" (click)="$event.stopPropagation(); open.set(m); d.showModal()"><aoth-item-art [id]="m.id" [hollow]="m.by === 'hollow'" /></button>
    }
    <dialog #d (keydown)="$event.stopPropagation()" (click)="$event.stopPropagation(); d.close()" (close)="open.set(null)" aria-label="Carta">
      @if (open(); as m) { <aoth-item-card [id]="m.id" [hollow]="m.by === 'hollow'" [why]="m.note ?? ''" /><button type="button" autofocus>Cerrar</button> }
    </dialog>`,
  styles: [`
  :host { display: inline-flex; flex-wrap: wrap; gap: .45em; vertical-align: middle; }
  :host > button { width: 2.5em; height: 2.5em; padding: 0; border: 0; border-radius: 50%; overflow: hidden; cursor: pointer; background: none; box-shadow: 0 0 0 1px #4d2c10, 0 0 0 .18em #b98d45, 0 0 0 calc(.18em + 1px) #4d2c10, 0 .2em .4em rgba(40, 18, 4, .55); }
  :host > button.theirs { box-shadow: 0 0 0 1px #2a0710, 0 0 0 .18em #7a1f14, 0 0 0 calc(.18em + 1px) #2a0710; }
  :host > button:is(:hover, :focus-visible) { outline: 2px solid #a5351f; outline-offset: .26em; }
  :host > button aoth-item-art { width: 100%; height: 100%; }
  dialog { padding: 0; border: 0; background: none; overflow: visible; }
  dialog::backdrop { background: rgba(10, 5, 4, .6); }
  dialog aoth-item-card { width: min(320px, 86vw); font-size: 16px; }
  dialog button { display: block; margin: 12px auto 0; padding: 8px 22px; font: 700 15px var(--serif); color: #f7e3b8; background: #7a1f14; border: 1px solid #f4d18c; border-radius: 4px; cursor: pointer; }
  `],
})
export class MedalsComponent {
  readonly of = input.required<{ id: string; by?: Victor; note?: string }[]>();
  readonly open = signal<{ id: string; by?: Victor; note?: string } | null>(null);
  nameOf(m: { id: string; by?: Victor }) { return (m.by === 'hollow' && RELICS[m.id]?.name) || ITEMS[m.id]?.name || m.id; }
}

/** The account of a finished mission: what it paid and who took each relic. Read from the ledger, never worked out again. */
@Component({
  selector: 'aoth-spoils',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MedalsComponent],
  template: `
    @let x = of();
    <span class="gold">{{ x.gold[1] === x.gold[0] ? 'Sin oro' : '+' + (x.gold[1] - x.gold[0]) + ' de oro (' + x.gold[0] + ' → ' + x.gold[1] + ')' }}</span>
    @if (x.items?.length) { <span>Os quedáis: <aoth-medals [of]="kept()" /></span> }
    @for (r of taken(); track r.id) { <span class="relic" [class.theirs]="r.by === 'hollow'" [attr.data-testid]="'taken-' + r.id"><aoth-medals [of]="[r]" /> <span>{{ r.note }}</span></span> }`,
  styles: [`:host { display: flex; flex-wrap: wrap; align-items: center; gap: .4em 1.1em; font-size: .95em; line-height: 1.25; } .gold { font-weight: 700; color: #6d4c1a; } .relic { display: inline-flex; align-items: center; gap: .6em; font-weight: 700; color: #1f4f3b; } .relic.theirs { color: #8e1b12; }`],
})
export class SpoilsComponent {
  readonly of = input.required<Transaction>();
  readonly kept = computed(() => (this.of().items ?? []).map((id) => ({ id })));
  readonly taken = computed(() => (this.of().relics ?? []).map((r) => {
    const name = (r.to === 'hollow' ? RELICS[r.id]?.name : ITEMS[r.id]?.name) ?? r.id;
    return { id: r.id, by: r.to, note: r.to === 'hollow' ? `El Hueco se lleva «${name}»` : r.from ? `Recuperáis «${name}»` : `Ganáis «${name}»` };
  }));
}

/** The account of the mission just finished, while the page after it is being read. */
export function freshSpoils(p: BookProgress): Transaction | undefined {
  const last = p.ledger?.at(-1), from = p.journal.map((j) => j.kind).lastIndexOf('mission');
  return last?.kind === 'mission' && from >= 0 && p.journal.slice(from).filter((j) => j.kind === 'scene').length <= 1 ? last : undefined;
}
export const placeName = (book: CampaignBook, x: Transaction) => (x.place ? placeOf(book, x.place).name : '');
