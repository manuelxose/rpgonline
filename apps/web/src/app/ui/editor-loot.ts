import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ITEMS, POOL, POOLS, drawPool, oddsOf, poolOf, stateOf, type GameState, type LootEntry, type LootPool, type MapDef } from '@aoth/game-core';
import { ItemArtComponent } from './item-card';

const WHAT: Record<LootEntry['kind'], string> = { item: 'Objeto', gold: 'Oro suelto', itemAndGold: 'Objeto y oro', shop: 'Carta del mercado', empty: 'Vacío', resource: 'Suministros', event: 'Suceso' };
const EVENT = { respite: 'un respiro', whisper: 'un susurro del Hueco', ambush: 'emboscada' };
export const entryText = (e: LootEntry): string => [e.item ? `${ITEMS[e.item]?.name ?? e.item}${(e.n ?? 1) > 1 ? ` ×${e.n}` : ''}` : e.event ? `${WHAT.event}: ${EVENT[e.event]}` : WHAT[e.kind], ...(e.gold ? [`${e.gold} de oro`] : [])].join(' + ');
const MODE: Record<LootPool['mode'], string> = { bag: 'bolsa sin reposición', weights: 'pesos, con reposición' };
const RESET: Record<LootPool['reset'], string> = { mission: 'se rellena en cada misión', act: 'se rellena al cambiar de acto', campaign: 'dura toda la campaña' };

/** What each chest of the map holds (docs/OBJETOS.md §6): fixed things and a pool, with its odds and a draw that touches no game. */
@Component({
  selector: 'aoth-editor-loot',
  imports: [ItemArtComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Cofres ({{ chests().length }})</h3>
    @for (c of chests(); track c.at) {
      <div class="chest" [attr.data-testid]="'ed-chest-' + c.at">
        <b>{{ c.what }} {{ c.at }}</b>
        <label>Bolsa <select [attr.data-testid]="'ed-pool-' + c.at" (change)="setPool(c.at, $any($event.target).value)">
          <option value="" [selected]="!c.pool">Sin bolsa: solo lo fijo</option>
          @for (p of pools; track p.id) { <option [value]="p.id" [selected]="c.pool?.id === p.id">{{ p.es }} · Acto {{ p.act }}{{ p.biome ? ' · ' + p.biome : '' }}</option> }
        </select></label>
        <p class="fixed">
          @for (i of c.fixed; track $index) { <button type="button" [title]="'Quitar ' + name(i)" (click)="drop(c.at, $index)"><aoth-item-art [id]="i" />{{ name(i) }} ✕</button> } @empty { <small>Nada fijo.</small> }
          <select [attr.data-testid]="'ed-fixed-' + c.at" [attr.aria-label]="'Añadir objeto fijo a ' + c.at" (change)="add(c.at, $any($event.target).value); $any($event.target).value = ''"><option value="">Añadir objeto fijo…</option>@for (i of items; track i.id) { <option [value]="i.id">{{ i.name }}</option> }</select>
        </p>
        @if (c.pool; as p) {
          <details [open]="open() === c.at" (toggle)="open.set($any($event.target).open ? c.at : open() === c.at ? '' : open())">
            <summary>{{ mode[p.mode] }}, {{ reset[p.reset] }}</summary>
            <table [attr.data-testid]="'ed-odds-' + c.at">
              @for (o of odds(p); track $index) { <tr><td>{{ text(o.entry) }}</td><td>{{ (o.chance * 100).toFixed(1) }} %</td></tr> }
            </table>
          </details>
        }
      </div>
    } @empty { <p>Este mapa no tiene cofres, sarcófagos ni restos hundidos. Pinta uno (C, X, S o $).</p> }
    @if (chests().length) {
      <div class="try">
        <label>Semilla <input type="number" data-testid="ed-loot-seed" [value]="seed()" (change)="setSeed($any($event.target).value)" /></label>
        <button type="button" class="btn small" data-testid="ed-loot-try" (click)="tried.set(true)">Abrirlos todos en seco</button>
        @if (tried()) { <button type="button" class="btn small ghost" data-testid="ed-loot-reset" (click)="tried.set(false)">Vaciar la prueba</button> }
      </div>
      @if (tried()) { <ol data-testid="ed-loot-result">@for (r of draws(); track $index) { <li>{{ r }}</li> }</ol> <small>Es una prueba en memoria: ninguna partida guardada cambia.</small> }
    }`,
  styles: [`
  :host { display: block; }
  .chest { margin: 0 0 8px; padding: 7px 9px; border: 1px solid #5c4a34; border-radius: 5px; background: #1c1517; display: grid; gap: 5px; }
  .chest label, .try { display: flex; align-items: center; gap: 6px; } .chest select { min-width: 0; flex: 1; }
  .fixed { display: flex; flex-wrap: wrap; gap: 5px; margin: 0; align-items: center; } .fixed > select { flex: 1 0 130px; }
  .fixed button { display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px 2px 2px; border: 1px solid #7a613c; border-radius: 4px; background: #2c2022; color: inherit; cursor: pointer; font: 13px var(--sans); }
  .fixed aoth-item-art { width: 24px; height: 24px; border-radius: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; } td { padding: 2px 0; border-bottom: 1px solid #3d3228; } td + td { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  summary { cursor: pointer; font-size: 13px; } .try input { width: 90px; } ol { margin: 6px 0; padding-left: 22px; font-size: 13px; }
  `],
})
export class EditorLootComponent {
  readonly def = input.required<MapDef>();
  readonly changed = output<MapDef['loot']>();
  readonly pools = Object.values(POOLS).sort((a, b) => a.act - b.act || a.es.localeCompare(b.es));
  readonly items = Object.values(ITEMS).filter((i) => !i.classSkill && !i.relic && (i.kind === 'consumable' || i.market || i.gold) && (i.market || i.act ? stateOf(i.id) !== 'DRAFT' : true)).sort((a, b) => a.name.localeCompare(b.name));
  readonly mode = MODE; readonly reset = RESET; readonly text = entryText;
  readonly open = signal(''); readonly seed = signal(7); readonly tried = signal(false);
  readonly odds = (p: LootPool) => oddsOf(p).sort((a, b) => b.chance - a.chance);
  name(id: string) { return ITEMS[id]?.name ?? id; }
  setSeed(v: string) { this.seed.set(+v | 0); }
  readonly chests = computed(() => this.def().rows.flatMap((row, y) => [...row].flatMap((ch, x) => {
    const what = { C: 'Cofre', X: 'Cofre con trampa', S: 'Sarcófago', $: 'Restos hundidos' }[ch];
    if (!what) return [];
    const at = `${x},${y}`, loot = this.def().loot[at] ?? [];
    return [{ at, what, fixed: loot.filter((i) => !i.startsWith(POOL)), pool: loot.map(poolOf).find((p) => !!p) }];
  })));
  /** Every chest opened once, in reading order, from fresh bags. */
  readonly draws = computed(() => {
    const s = { rngState: this.seed() } as GameState;
    return this.chests().map((c) => {
      const d = c.pool && drawPool(s, c.pool);
      return `${c.what} ${c.at}: ${[...c.fixed.map((i) => this.name(i)), ...(d ? [`${entryText(d.entry)}${d.kept ? ` (${d.items.map((i) => this.name(i)).join(', ')})` : ''}`] : [])].join(' · ') || 'nada'}`;
    });
  });
  private put(at: string, fixed: string[], pool?: string) {
    const loot = { ...this.def().loot, [at]: [...fixed, ...(pool ? [POOL + pool] : [])] };
    if (!loot[at]!.length) delete loot[at];
    this.changed.emit(loot);
  }
  private at(at: string) { return this.chests().find((c) => c.at === at)!; }
  setPool(at: string, id: string) { this.put(at, this.at(at).fixed, id); }
  add(at: string, id: string) { if (id) this.put(at, [...this.at(at).fixed, id], this.at(at).pool?.id); }
  drop(at: string, i: number) { this.put(at, this.at(at).fixed.filter((_, k) => k !== i), this.at(at).pool?.id); }
}
