import { ChangeDetectionStrategy, Component, OnDestroy, ElementRef, afterEveryRender, computed, effect, inject, output, signal } from '@angular/core';
import { BLOOD_BOOK, VIGIL_BOOK, type CampaignBook, type HeroId, placeOf, sceneOf, type Ambience } from '@aoth/game-core';
import { NarrationService } from '../../core/narration';
import { SettingsService } from '../../core/settings';
import { Desk, type Page } from './desk';
import { InspectorComponent } from './inspector';
import { SpreadComponent } from './spread';

const ACTS = ['Introducción', 'Acto primero', 'Acto segundo', 'Final'];
const AIR: Partial<Record<Page['kind'], Ambience>> = { map: 'wind', shop: 'market' };

/**
 * The campaign book on its table: closed, opening, open, and the sheet that turns.
 * Only the object lives here. What each page says is in the page components; what the campaign does, in game-core.
 */
@Component({
  selector: 'aoth-book',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SpreadComponent, InspectorComponent],
  providers: [Desk],
  styleUrl: './book.css',
  host: { '(document:keydown)': 'keys($event)' },
  template: `
    <div class="desktop" [attr.data-volume]="book.id" [class.open]="desk.opened()" [class.still]="desk.still()" data-testid="campaign-book" [style.--read]="read()">
      <img class="table" src="assets/campaign/table.webp" alt="" draggable="false" />
      <div class="candles" aria-hidden="true"><i></i><i></i><i></i></div>

      <div class="stage" [attr.inert]="desk.inspecting() || desk.torn() ? '' : null">
        <div class="book">
          <div class="shade" aria-hidden="true"></div>
          <div class="board back" aria-hidden="true"></div>
          <div class="edge spine" aria-hidden="true"></div><div class="edge fore" aria-hidden="true"></div><div class="edge tail" aria-hidden="true"></div>
          <div class="cover" aria-hidden="true" (transitionend)="lifted($event)"><img class="out" [src]="cover(book)" [attr.data-volume]="book.id" alt="" draggable="false" /><img class="in" src="assets/campaign/endpaper.webp" alt="" draggable="false" /></div>
          <div class="stack l" [class.in]="turned()" aria-hidden="true"></div><div class="stack r" aria-hidden="true"></div>

          @if (desk.view(); as v) {
            <div class="pages" tabindex="-1" role="group" aria-label="Páginas abiertas" [class.shut]="!desk.opened()" [class.first]="desk.flip()?.from?.page?.kind === 'flyleaf'" [attr.inert]="desk.opened() ? null : ''"><aoth-spread [view]="v" /></div>
            @for (f of flips(); track f.from) {
              @if (f.ink; as ink) {
                <div class="inked" aria-hidden="true" inert [style.--at]="ink.x + '% ' + ink.y + '%'" (animationend)="landed($event)"><aoth-spread [view]="f.from" [still]="true" /></div>
              } @else {
              <div class="half" [class.r]="f.back" aria-hidden="true" inert><div><aoth-spread [view]="f.from" [still]="true" /></div></div>
              <div class="leaf" [class.back]="f.back" aria-hidden="true" inert (animationend)="landed($event)">
                <div class="face r"><div><aoth-spread [view]="f.back ? v : f.from" [still]="true" /></div></div>
                <div class="face l"><div><aoth-spread [view]="f.back ? f.from : v" [still]="true" /></div></div>
              </div>
              }
            }
            @if (desk.torn()) {
              <div class="torn" aria-hidden="true" inert><div><aoth-spread [view]="v" [still]="true" /></div><div><aoth-spread [view]="v" [still]="true" /></div></div>
            }
          }

          @if (turned()) {
            <nav class="marks" aria-label="Señaladores">
              <button type="button" [class.on]="!desk.past() && kind() !== 'map'" data-testid="mark-now" (click)="desk.home()">Ahora</button>
              <button type="button" [class.on]="kind() === 'map'" data-testid="mark-map" (click)="go({ kind: 'map' })">Mapa</button>
              <button type="button" [class.on]="kind() === 'chronicle'" data-testid="mark-chronicle" (click)="go({ kind: 'chronicle', at: 0 })">Crónica</button>
            </nav>
            <nav class="marks left" aria-label="Libro">
              <button type="button" data-testid="close-book" (click)="desk.close()">Cerrar</button>
              <button type="button" [attr.aria-expanded]="desk.sound()" data-testid="book-sound" (click)="desk.sound.set(!desk.sound())">Sonido</button>
            </nav>
            @if (desk.sound()) {
              <div class="volume">
                <label>Ambiente <input type="range" min="0" max="1" step=".05" [value]="settings.s.ambience" (input)="settings.patch({ ambience: +$any($event.target).value })" /></label>
                <label>Efectos <input type="range" min="0" max="1" step=".05" [value]="settings.s.effects" (input)="settings.patch({ effects: +$any($event.target).value })" /></label>
                <label>Música <input type="range" min="0" max="1" step=".05" [value]="settings.s.music" (input)="settings.patch({ music: +$any($event.target).value })" /></label>
                <label>Narrador <input type="range" min="0" max="1" step=".05" data-testid="voice-volume" [value]="settings.s.voice" (input)="settings.patch({ voice: +$any($event.target).value })" /></label>
                <label class="check"><input type="checkbox" data-testid="narration-on" [checked]="settings.s.narration" (change)="settings.patch({ narration: $any($event.target).checked })" /> Leer las páginas en voz alta</label>
              </div>
            }
            @if (desk.canBack()) { <button type="button" class="corner l" aria-label="Página anterior" data-testid="page-back" (click)="desk.back()"></button> }
            @if (desk.canAhead()) { <button type="button" class="corner r" aria-label="Página siguiente" data-testid="page-ahead" (click)="desk.ahead()"></button> }
          } @else if (!desk.opened()) {
            <button type="button" class="opener" data-testid="book-open" [attr.aria-label]="'Abrir ' + book.title" (click)="desk.open()"></button>
          }
        </div>
      </div>

      @if (!desk.opened()) {
        <div class="caption">
          <h1>{{ book.title }}</h1>
          @if (!asking()) {
            <nav aria-label="Libros de campaña">
              <span class="series">Campaña independiente</span>
              @for (volume of desk.campaign.books; track volume.id) {
                @if (volume === vigil) { <span class="series">Ciclo de Saradyn</span> }
                <button class="word" [attr.data-testid]="'volume-' + volume.id" [attr.aria-pressed]="book.id === volume.id"
                  (click)="select(volume)"><img [src]="cover(volume, true)" alt="" />{{ volume.title }}</button>
              }
            </nav>
          }
          <p>{{ summary() }}</p>
          @if (asking()) {
            <p>La campaña actual se borrará para siempre.</p>
            <div><button type="button" class="word" data-testid="book-new-yes" (click)="restart()">Borrarla y empezar</button><button type="button" class="word" (click)="asking.set(false)">Conservarla</button></div>
          } @else {
            <div>
              @if (book.id === vigil.id && desk.campaign.prog()?.phase === 'end') {
                <button class="word main" data-testid="next-volume" (click)="continueSaga()">Continuar con Herederos de Sangre</button>
              }
              <button type="button" class="word main" (click)="desk.open()">Abrir el libro</button>
              @if (desk.campaign.prog()) { <button type="button" class="word" data-testid="book-new" (click)="asking.set(true)">Empezar de nuevo</button> }
              <button type="button" class="word" data-testid="book-menu" (click)="leave.emit('menu')">Menú principal</button>
            </div>
          }
        </div>
      }
    </div>
    @if (desk.inspecting()) { <aoth-inspector /> }
  `,
})
export class BookComponent implements OnDestroy {
  readonly vigil = VIGIL_BOOK;
  cover(book: CampaignBook, small = false) {
    return 'assets/campaign/cover-' + (book.id === 'ashes' ? 'front' : book.id) + (small ? '.sm' : '') + '.webp';
  }

  select(volume: CampaignBook) {
    this.desk.view.set(null);
    this.desk.campaign.select(volume);
  }

  continueSaga() {
    const party = this.desk.campaign.prog()?.party;
    this.select(BLOOD_BOOK);
    if (!this.desk.campaign.prog() && !this.desk.campaign.damaged() && party) {
      this.desk.campaign.begin(Object.keys(party) as HeroId[]);
      for (const [hero, { cls }] of Object.entries(party)) {
        if (cls) this.desk.campaign.act({ type: 'class', hero, cls });
      }
    }
    if (!this.desk.campaign.damaged()) this.desk.open();
  }

  get book() { return this.desk.campaign.book(); }
  readonly desk = inject(Desk);
  readonly settings = inject(SettingsService);
  /** Created with the table, so the recordings are known before the cover opens. */
  private narration = inject(NarrationService);
  readonly leave = output<'menu' | 'game'>({ alias: 'go' });
  readonly asking = signal(false);

  readonly kind = computed(() => this.desk.view()?.page.kind);
  /** A list, so that every turn is a sheet of its own: one that follows another at once would find the last one already fallen, and never land. */
  readonly flips = computed(() => { const f = this.desk.flip(); return f ? [f] : []; });
  /** The first sheet has been turned: there are pages on the left. */
  readonly turned = computed(() => this.desk.opened() && this.kind() !== 'flyleaf');
  /** How much of the book lies on the left, 0–1. */
  readonly read = computed(() => Math.min(1, .06 + (this.desk.campaign.prog()?.journal.length ?? 0) / 160));
  readonly summary = computed(() => {
    const p = this.desk.campaign.prog();
    if (!p) return this.desk.campaign.damaged() ? 'El libro guardado no se puede leer. Se conserva una copia; al abrirlo empieza una campaña nueva.' : 'Nadie lo ha abierto todavía.';
    const done = Object.keys(p.results), act = Math.max(0, ...done.map((id) => placeOf(this.book, id).act ?? 0));
    if (p.phase === 'end') return 'Esta historia ya está contada.';
    if (!done.length) return 'Apenas habéis pasado las primeras páginas.';
    return `${this.book.id === this.vigil.id ? 'Preludio' : ACTS[act]}. ${done.length === 1 ? 'Una misión resuelta' : `${done.length} misiones resueltas`}.`;
  });

  constructor() {
    this.desk.play = () => {
      if (this.desk.torn() || !this.desk.campaign.play()) return;
      if (this.desk.still()) return this.leave.emit('game');
      this.desk.torn.set(true);
      this.desk.audio.play('parchment');
      this.tear = setTimeout(() => this.leave.emit('game'), 850);
    };
    effect(() => {
      const v = this.desk.view(), g = v?.page, scene = g?.kind === 'scene' ? g.scene : g?.kind === 'shop' ? v!.p.scene : undefined; // a merchant is met inside a scene
      const open = this.desk.opened(), hush = this.desk.hush(), told = scene && open ? sceneOf(this.book, scene) : undefined;
      this.desk.audio.setScene(hush ? null : !g || !open ? 'hearth' : told ? told.ambience ?? 'wind' : AIR[g.kind] ?? 'hearth');
      this.desk.audio.theme(!hush && told?.music || 'none');
    });
    for (const id of ['endpaper', 'page-left', 'page-right', 'chapter-1']) new Image().src = `assets/campaign/${id}.webp`;
  }
  private tear?: ReturnType<typeof setTimeout>;
  ngOnDestroy() { clearTimeout(this.tear); this.desk.destroy(); }

  /** Pages, buttons and panels come and go under the reader: the keyboard is never left pointing at nothing. */
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private keep = afterEveryRender(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    const to = this.desk.inspecting() ? 'aoth-inspector [tabindex]' : this.desk.opened() ? '.pages' : '.opener';
    this.host.querySelector<HTMLElement>(to)?.focus({ preventScroll: true });
  });

  go(page: Page) { this.desk.show(page, page.kind === 'chronicle'); }
  restart() { this.asking.set(false); this.desk.campaign.begin(); this.desk.open(); }
  lifted(e: TransitionEvent) { if (e.target === e.currentTarget) setTimeout(() => this.desk.settle(), 500); } // time to see the frontispiece
  landed(e: AnimationEvent) { if (e.target === e.currentTarget) this.desk.flip.set(null); }
  keys(e: KeyboardEvent) {
    if (this.desk.torn() || !this.turned() || this.desk.inspecting() || e.repeat) return; // one page for each press
    if (e.key === 'Escape') { if (this.desk.sound()) this.desk.sound.set(false); else if (this.desk.picked()) this.desk.picked.set(null); else this.desk.close(); }
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') this.desk.ahead();
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (this.desk.canBack()) this.desk.back(); }
  }
}
