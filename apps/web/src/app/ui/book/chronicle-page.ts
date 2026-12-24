import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { choicesOf, placeOf, sceneOf, type BookProgress, type Victor } from '@aoth/game-core';
import { ITEMS, RELICS, relicOwner, type Transaction } from '@aoth/game-core';
import { Desk, art, artSet, painted, type View } from './desk';
import { MedalsComponent, SpoilsComponent } from './spoils';

/** One line of the diary. Scenes carry the decision taken in them and can be read again. */
interface Entry { kind: 'scene' | 'mission' | 'note'; at: number; title: string; text: string; art?: string; by?: Victor; decided?: string; spoils?: Transaction }
const PER_SPREAD = 8;

function diary(BOOK: import('@aoth/game-core').CampaignBook, p: BookProgress): Entry[] {
  const out: Entry[] = [];
  p.journal.forEach((j, at) => {
    switch (j.kind) {
      case 'scene': { const s = sceneOf(BOOK, j.scene); out.push({ kind: 'scene', at, title: s.title, text: s.kicker ?? 'En el camino', art: s.art }); break; }
      case 'decision': { const last = out.filter((e) => e.kind === 'scene').at(-1); if (last) last.decided = choicesOf(BOOK, p, j.scene).find((c) => c.id === j.choice)?.label; break; }
      case 'mission': { const x = placeOf(BOOK, j.place); out.push({ kind: 'mission', at, title: x.name, text: j.by === 'heroes' ? 'Victoria de los héroes' : 'Victoria del Hueco', art: x.art, by: j.by, spoils: p.ledger?.find((l) => l.kind === 'mission' && l.place === j.place) }); break; }
      case 'travel': out.push({ kind: 'note', at, title: BOOK.routes.find((r) => r.id === j.route)?.name ?? '', text: 'Camino recorrido' }); break;
      case 'meet': out.push({ kind: 'note', at, title: BOOK.characters[j.who].name, text: 'Os habéis conocido' }); break;
      case 'discover': out.push({ kind: 'note', at, title: placeOf(BOOK, j.place).name, text: 'Añadido al mapa' });
    }
  });
  return out;
}

/** The diary of the campaign: a summary spread, then everything that happened, in order. Reading it changes nothing. */
@Component({
  selector: 'aoth-chronicle-page',
  imports: [MedalsComponent, SpoilsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page.css', './chronicle-page.css'],
  template: `
    @if (at() === 0) {
      <section class="sheet l" data-testid="chronicle">
        <p class="kicker">Crónica</p><h2>{{ book.title }}</h2>
        <img class="orn" src="assets/campaign/orn-2.webp" alt="" />
        @if (missions().length) {
          <ol class="seals">
            @for (m of missions(); track m.at) { <li><img [src]="'assets/campaign/mk-' + (m.by === 'heroes' ? 'won' : 'lost') + '.webp'" alt="" /><b>{{ m.title }}</b><span>{{ m.text }}</span></li> }
          </ol>
        } @else { <p class="empty">Todavía no se ha ganado ni perdido nada.</p> }
        <img class="orn end" src="assets/campaign/orn-3.webp" alt="" />
      </section>
      <section class="sheet r">
        <h3>Gente del camino</h3>
        @if (people().length) {
          <ul class="people">@for (c of people(); track c.name) { <li><img [src]="art(c.art)" alt="" /><b>{{ c.name }}</b><span>{{ c.role }}</span></li> }</ul>
        } @else { <p class="empty">Nadie os ha dicho aún su nombre.</p> }
        @if (relics().length) {
          <h3>Reliquias halladas</h3>
          <p class="relics" data-testid="chronicle-relics">
            @if (ours().length) { <span>Del grupo <aoth-medals [of]="ours()" /></span> }
            @if (theirs().length) { <span>Del Hueco <aoth-medals [of]="theirs()" /></span> }
          </p>
        }
        <h3>Lo que ha cambiado</h3>
        <div class="scroll grow">
          @for (w of world(); track $index) { <p class="change">{{ w }}</p> } @empty { <p class="empty">El mundo sigue como lo encontrasteis.</p> }
        </div>
        @if (pages() > 1) { <button type="button" class="ink" data-testid="chronicle-next" (click)="turn(1)">Leer desde el principio</button> }
      </section>
    } @else {
      @for (side of sides(); track $index) {
        <section class="sheet" [class.l]="$index === 0" [class.r]="$index === 1" data-testid="chronicle-days">
          @for (e of side; track e.at) {
            @if (e.kind === 'note') { <p class="aside"><b>{{ e.title }}</b>{{ e.text }}</p> }
            @else {
              <article>
                <img class="thumb" [src]="art(e.art!)" [attr.srcset]="artSet(e.art!)" sizes="200px" alt="" />
                @if (e.by) { <img class="seal" [src]="'assets/campaign/mk-' + (e.by === 'heroes' ? 'won' : 'lost') + '.webp'" alt="" /> }
                <div><p class="kicker">{{ e.text }}</p><h3>{{ e.title }}</h3>
                  @if (e.spoils; as x) { <aoth-spoils [of]="x" [attr.data-testid]="'spoils-' + x.place" /> }
                  @if (e.decided) { <p class="decided">{{ e.decided }}</p> }
                  @if (e.kind === 'scene') { <button type="button" class="quiet" [attr.data-testid]="'reread-' + e.at" [attr.aria-label]="'Volver a leer: ' + e.title" (click)="desk.reread(e.at)">Volver a leer</button> }
                </div>
              </article>
            }
          }
          @if ($index === 1 && at() < pages() - 1) { <span class="grow"></span><button type="button" class="ink" data-testid="chronicle-next" (click)="turn(at() + 1)">Seguir leyendo</button> }
        </section>
      }
    }
  `,
})
export class ChroniclePageComponent {
  get book() { return this.desk.campaign.book(); }
  readonly desk = inject(Desk);
  readonly view = input.required<View>();
  readonly still = input(false);
  readonly art = art; readonly artSet = artSet;
  private diary = computed(() => diary(this.book, this.view().p));
  readonly pages = computed(() => 1 + Math.ceil(this.diary().length / PER_SPREAD));
  readonly at = computed(() => { const g = this.view().page; return g.kind === 'chronicle' ? Math.min(g.at, this.pages() - 1) : 0; });
  readonly missions = computed(() => this.diary().filter((e) => e.kind === 'mission'));
  readonly people = computed(() => this.view().p.met.map((w) => this.book.characters[w]).map((c) => ({ ...c, art: painted(c.art) ? c.art : 'mk-star' })));
  /** Every relic found so far, with who holds it now and what became of it. */
  readonly relics = computed(() => Object.keys(RELICS).filter((id) => ITEMS[id]?.relic).flatMap((id) => {
    const p = this.view().p, by = relicOwner(p, id), told = (p.ledger ?? []).flatMap((x) => (x.relics ?? []).filter((r) => r.id === id).map((r) => `${x.place ? placeOf(this.book, x.place).name : ''}: ${r.to === 'hollow' ? 'se la llevó el Hueco' : r.from ? 'recuperada por el grupo' : 'la ganó el grupo'}`));
    return by ? [{ id, by, note: told.join('. ') }] : [];
  }));
  readonly ours = computed(() => this.relics().filter((r) => r.by === 'heroes'));
  readonly theirs = computed(() => this.relics().filter((r) => r.by === 'hollow'));
  readonly world = computed(() => [...new Set(this.view().p.journal.flatMap((j) => (j.kind === 'world' ? [j.text] : [])))]);
  readonly sides = computed(() => {
    const from = (this.at() - 1) * PER_SPREAD, e = this.diary().slice(from, from + PER_SPREAD);
    return [e.slice(0, PER_SPREAD / 2), e.slice(PER_SPREAD / 2)];
  });

  constructor() {
    effect(() => { const at = this.at(), last = this.pages() - 1; if (!this.still()) this.desk.forward.set(at < last ? () => this.turn(at + 1) : null); });
  }
  turn(at: number) { this.desk.show({ kind: 'chronicle', at }); }
}
