import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ITEMS, RELICS, RELIC_ROWS, ROWS, artOf, marketDeck, shelfOf, stateOf } from '@aoth/game-core';
import { ItemCardComponent, itemIcon } from './item-card';

type Shown = 'act1' | 'act2' | 'chest' | 'relics' | 'arsenal';
/** Dev-only: every item of the catalogue on its card, and each relic by both faces, with what still has to be done to it. */
@Component({
  selector: 'aoth-editor-armoury',
  imports: [ItemCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <section data-testid="ed-armoury-panel">
    <header>
      @for (s of shelves; track s.id) { <button class="btn small ghost" [class.on]="shown() === s.id" [attr.data-testid]="'arm-' + s.id" (click)="shown.set(s.id)">{{ s.label }}</button> }
      <input type="search" placeholder="Buscar por nombre o familia" aria-label="Buscar" data-testid="arm-search" (input)="find.set($any($event.target).value.toLowerCase())" />
      <span data-testid="arm-count">{{ list().length }} fichas · {{ pending() }} sin ilustración</span>
    </header>
    <div class="grid">
      @for (x of list(); track x.id + x.hollow) {
        <aoth-item-card [id]="x.id" [hollow]="x.hollow" [price]="x.hollow ? undefined : ITEMS[x.id].price"><small>{{ x.id }} · {{ stateOf(x.id) }} · {{ artOf(x.id) }}</small></aoth-item-card>
      }
    </div>
  </section>`,
  styles: [`
  :host { display: block; height: 100%; overflow: auto; } section { padding: 14px 20px 40px; }
  header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 14px; } input { flex: 0 1 260px; }
  header .on { background: #7a4a1e; border-color: #e6bd77; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(206px, 1fr)); gap: 14px; } small { font-size: 11px; overflow-wrap: anywhere; }
  `],
})
export class EditorArmouryComponent {
  readonly ITEMS = ITEMS; readonly stateOf = stateOf; readonly artOf = artOf;
  readonly shelves: { id: Shown; label: string }[] = [{ id: 'act1', label: 'Mercado I' }, { id: 'act2', label: 'Mercado II' }, { id: 'chest', label: 'Cofres' }, { id: 'relics', label: 'Reliquias' }, { id: 'arsenal', label: 'Equipo de especialización' }];
  readonly shown = signal<Shown>('act1');
  readonly find = signal('');
  readonly list = computed(() => {
    const at = this.shown(), q = this.find();
    const ids = at === 'relics' ? RELIC_ROWS.map((r) => r.id) : at === 'arsenal' ? Object.values(ITEMS).filter((i) => i.classSkill).map((i) => i.id)
      : at === 'chest' ? ROWS.filter((r) => r.origin === 'chest').map((r) => r.id) : [...new Set(marketDeck(at === 'act1' ? 1 : 2))];
    const shelf = (id: string) => (ITEMS[id]!.family ? shelfOf(ITEMS[id]!.family!) : itemIcon(id));
    return ids.filter((id) => !q || `${ITEMS[id]!.name} ${RELICS[id]?.name ?? ''} ${ITEMS[id]!.family ?? ''}`.toLowerCase().includes(q)).sort((a, b) => (at === 'relics' ? 0 : shelf(a).localeCompare(shelf(b)) || (ITEMS[a]!.price ?? 0) - (ITEMS[b]!.price ?? 0)))
      .flatMap((id) => (at === 'relics' ? [{ id, hollow: false }, { id, hollow: true }] : [{ id, hollow: false }]));
  });
  readonly pending = computed(() => this.list().filter((x) => artOf(x.id) === 'ART_PENDING' && !ITEMS[x.id]!.classSkill).length);
}
