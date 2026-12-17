import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import {
  ASHES_BOOK, bookStep, destinations, placeOf, routeTo, startBook,
  type BookAction, type BookProgress, type Place, type Stop, type TravelIcon,
} from '@aoth/game-core';
import { SessionService } from '../core/session';
import { AudioService } from '../core/audio';

const BOOK = ASHES_BOOK;
const SAVE = 'aoth.book.v1';
type Pt = { x: number; y: number };

/** Route drawn as a gentle quadratic curve from the hub; stops sit evenly along it. */
function curve(a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, k = len * 0.16;
  const c = { x: (a.x + b.x) / 2 - (dy / len) * k, y: (a.y + b.y) / 2 + (dx / len) * k };
  const at = (t: number): Pt => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
  return { d: `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`, at };
}

/** Scattered terrain glyphs: fixed pseudo-random so the map never reshuffles. */
function scatter(n: number, x0: number, y0: number, w: number, h: number, seed: number): Pt[] {
  let s = seed;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 2 ** 32;
  return Array.from({ length: n }, () => ({ x: Math.round(x0 + r() * w), y: Math.round(y0 + r() * h) }));
}
const MOUNTAINS = scatter(44, 180, 50, 660, 230, 11).sort((a, b) => a.y - b.y);
const TREES = scatter(64, 30, 420, 230, 700, 23).sort((a, b) => a.y - b.y);
const WAVES = scatter(22, 800, 330, 160, 640, 37);

const ICON_NAME: Record<TravelIcon, string> = { road: 'Camino', mountain: 'Montaña', water: 'Agua', forest: 'Bosque' };
const ACT_NAME = ['Introducción', 'Acto I', 'Acto II', 'Final'];

function load(): BookProgress | null {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as BookProgress | null;
    return p?.bookId === BOOK.id ? p : null;
  } catch { return null; }
}

@Component({
  selector: 'aoth-book',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './book.css',
  template: `
  <div class="book-table">
    <div class="book" [class.opened]="opened()" data-testid="campaign-book">
      <!-- Left page: the campaign map -->
      <section class="page left" aria-label="Mapa de la campaña">
        <svg viewBox="0 0 1000 1220" role="img" [attr.aria-label]="'Mapa: ' + BOOK.title">
          <defs>
            <radialGradient id="bk-vig" cx="50%" cy="50%" r="70%">
              <stop offset="60%" stop-color="#6b4a22" stop-opacity="0" /><stop offset="100%" stop-color="#6b4a22" stop-opacity=".45" />
            </radialGradient>
            <filter id="bk-grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .24  0 0 0 0 .12  0 0 0 .22 0" /><feComposite in2="SourceGraphic" operator="in" /></filter>
          </defs>
          <rect width="1000" height="1220" fill="#ead6a6" />
          <!-- terrain -->
          <path d="M800 300 C880 270 1000 290 1000 380 L1000 1010 C930 1050 820 1030 800 960 C770 880 850 800 800 720 C760 650 740 560 770 470 C785 410 760 340 800 300 Z" fill="#b9c7b4" stroke="#6d7f73" stroke-width="2" opacity=".75" />
          <path d="M520 330 C560 420 640 440 690 500 S760 560 790 600" fill="none" stroke="#7f98a0" stroke-width="7" stroke-linecap="round" opacity=".8" />
          @for (w of waves; track $index) { <path [attr.d]="'M'+w.x+' '+w.y+' q8 -6 16 0 t16 0'" class="glyph water" /> }
          @for (m of mountains; track $index) { <path [attr.d]="'M'+(m.x-24)+' '+(m.y+26)+' L'+m.x+' '+(m.y-16)+' L'+(m.x+24)+' '+(m.y+26)" class="glyph mountain" /><path [attr.d]="'M'+m.x+' '+(m.y-16)+' L'+(m.x+8)+' '+(m.y+26)" class="glyph mountain-shade" /> }
          @for (t of trees; track $index) { <path [attr.d]="'M'+t.x+' '+(t.y+16)+' V'+(t.y+6)" class="glyph trunk" /><circle [attr.cx]="t.x" [attr.cy]="t.y" r="11" class="glyph tree" /> }

          <!-- routes -->
          @for (r of routes(); track r.place.id) {
            <path [attr.d]="r.d" class="route" [class.active]="r.place.id === prog()?.target" />
            @for (s of r.stops; track $index) {
              <g class="stop" [class.passed]="r.place.id === prog()?.target && $index < (prog()?.stop ?? 0)" [attr.transform]="'translate('+s.p.x+' '+s.p.y+')'">
                <circle r="17" /><path [attr.d]="glyphOf(s.stop)" transform="scale(1.3)" />
              </g>
            }
          }
          <!-- the hub town -->
          <g class="town" [attr.transform]="'translate('+hub.x+' '+hub.y+') scale(1.4)'">
            <path d="M-34 14 V-6 L-24 -16 L-14 -6 V14 Z M-14 14 V-14 L-4 -30 L6 -14 V14 Z M6 14 V-2 L18 -14 L30 -2 V14 Z" />
            <text y="48">{{ hub.name }}</text>
          </g>
          <!-- missions -->
          @for (p of shown(); track p.id) {
            <g [class]="'place ' + stateOf(p)" [attr.transform]="'translate('+p.x+' '+p.y+')'"
               (click)="canGo(p) && act({ type: 'go', to: p.id })" [attr.role]="canGo(p) ? 'button' : null" [attr.aria-label]="p.name">
              <circle r="22" class="seal" />
              @if (prog()?.results?.[p.id]; as v) { <text class="mark" y="6">{{ v === 'heroes' ? '✓' : '✕' }}</text> }
              <g class="place-label" [attr.transform]="'translate(' + bannerDx(p) + ' ' + (p.y > 1000 ? -52 : 50) + ')'">
                <rect [attr.x]="-p.name.length * 6.3 - 12" y="-19" [attr.width]="p.name.length * 12.6 + 24" height="34" rx="4" />
                <text y="6">{{ p.name }}</text>
              </g>
            </g>
          }
          <!-- the party -->
          <g class="party-token" [style.transform]="'translate(' + party().x + 'px,' + party().y + 'px)'">
            <path d="M0 0 V-46 M0 -46 L26 -37 L0 -28" /><circle r="7" />
          </g>
          <rect width="1000" height="1220" fill="url(#bk-vig)" pointer-events="none" />
          <rect width="1000" height="1220" filter="url(#bk-grain)" fill="#000" pointer-events="none" />
        </svg>
      </section>

      <!-- Right page: what happens now -->
      <section class="page right" aria-live="polite">
        @if (prog(); as p) {
          <div class="folio">{{ folio() }}</div>
          @switch (p.phase) {
            @case ('prologue') {
              <h2>{{ BOOK.prologue.title }}</h2>
              @for (para of BOOK.prologue.text; track $index) { <p [class.dropcap]="$first">{{ para }}</p> }
              <div class="actions"><button class="ink" data-testid="book-next" (click)="act({ type: 'next' })">Pasar página</button></div>
            }
            @case ('map') {
              <h2>¿Adónde vais?</h2>
              <p class="hint">Elegid una ruta en el mapa o aquí. Cada icono del camino es un encuentro.</p>
              <ul class="choices">
                @for (d of open(); track d.id) {
                  <li><button class="choice" [attr.data-testid]="'go-' + d.id" (click)="act({ type: 'go', to: d.id })">
                    <b>{{ d.name }}</b><small>{{ actName(d) }} · {{ iconsTo(d) }}</small></button></li>
                }
              </ul>
              @if (journal().length) {
                <h3>Crónica</h3>
                <ol class="journal">@for (j of journal(); track j.name) { <li>{{ j.name }} — <i>{{ j.won ? 'victoria de los héroes' : 'victoria del Hueco' }}</i></li> }</ol>
              }
            }
            @case ('travel') {
              @if (stopView(); as v) {
                <p class="kicker">{{ v.kicker }}</p>
                <h2>{{ v.title }}</h2>
                @for (para of v.text; track $index) { <p [class.dropcap]="$first">{{ para }}</p> }
              }
              <div class="actions"><button class="ink" data-testid="book-next" (click)="act({ type: 'next' })">Seguir el camino</button></div>
            }
            @case ('mission') {
              @if (target(); as t) {
                <p class="kicker">{{ actName(t) }}</p>
                <h2>{{ t.scene.title }}</h2>
                @for (para of t.scene.text; track $index) { <p [class.dropcap]="$first">{{ para }}</p> }
                <div class="actions">
                  @if (t.mapId) { <button class="ink primary" data-testid="book-play" (click)="play(t)">Bajar a la mazmorra</button> }
                  @else { <p class="hint">Esta mazmorra aún no está construida.</p> }
                </div>
                <!-- shortcut: manual outcome until every mission has a playable map -->
                <p class="hint">Anotar el desenlace a mano:</p>
                <div class="actions">
                  <button class="ink" data-testid="book-win" (click)="act({ type: 'resolve', by: 'heroes' })">Ganan los héroes</button>
                  <button class="ink" data-testid="book-lose" (click)="act({ type: 'resolve', by: 'hollow' })">Gana el Hueco</button>
                </div>
              }
            }
            @case ('camp') {
              <p class="kicker">Fase de campaña</p>
              <h2>Campamento</h2>
              <p class="dropcap">El fuego es pequeño y nadie habla mucho. Se cuentan las monedas, se vendan las heridas y cada cual piensa en lo que ha visto.</p>
              <ol class="steps"><li>Botín a oro</li><li>Descanso: curación completa</li><li>Recompensas y XP</li><li>Gastar XP</li></ol>
              <div class="actions"><button class="ink" data-testid="book-next" (click)="act({ type: 'next' })">Volver a Brasal</button></div>
            }
            @case ('shop') {
              <p class="kicker">Fase de campaña</p>
              <h2>El mercado de Brasal</h2>
              <p class="dropcap">Los puestos huelen a hierro y a sebo. El oro es del grupo; lo que se compra, se comparte.</p>
              <p class="hint">El mercado del acto llegará con el sistema de oro y objetos (Hito 05).</p>
              <div class="actions"><button class="ink" data-testid="book-next" (click)="act({ type: 'next' })">Abrir el mapa</button></div>
            }
            @case ('end') {
              <h2>Fin</h2>
              <p class="dropcap">{{ endText() }}</p>
              <div class="actions"><button class="ink" (click)="reset()">Empezar un libro nuevo</button></div>
            }
          }
        }
      </section>

      @for (k of [turn()]; track k) { @if (k) { <div class="leaf" aria-hidden="true"></div> } }

      <!-- Cover -->
      <div class="cover" aria-hidden="true" [attr.inert]="opened() ? '' : null">
        <div class="cover-front">
          <span class="cover-orn">✦</span>
          <h1>{{ BOOK.title }}</h1>
          <p>Ashes of the Hollow</p>
        </div>
        <div class="cover-back"></div>
      </div>
    </div>

    <div class="book-bar">
      @if (!opened()) { <button class="btn primary" data-testid="book-open" (click)="openBook()">{{ prog() ? 'Abrir el libro' : 'Empezar la campaña' }}</button> }
      <button class="btn" (click)="close()">Cerrar</button>
      @if (opened() && prog()?.phase !== 'prologue') { <button class="btn" (click)="reset()">Empezar de nuevo</button> }
    </div>
  </div>`,
})
export class BookComponent {
  readonly BOOK = BOOK;
  readonly go = output<'menu' | 'game'>();
  private session = inject(SessionService);
  private audio = inject(AudioService);

  readonly prog = signal<BookProgress | null>(load());
  readonly opened = signal(false);
  /** Bumped on every page turn so the turning leaf remounts and plays again. */
  readonly turn = signal(0);
  readonly mountains = MOUNTAINS;
  readonly trees = TREES;
  readonly waves = WAVES;
  readonly hub = placeOf(BOOK, BOOK.hub);

  readonly open = computed(() => { const p = this.prog(); return p ? destinations(BOOK, p) : []; });
  readonly target = computed(() => { const t = this.prog()?.target; return t ? placeOf(BOOK, t) : null; });
  /** Only what the party knows of: resolved missions, open ones, and the current target. */
  readonly shown = computed(() => {
    const p = this.prog(); if (!p) return [];
    const open = new Set(this.open().map((x) => x.id));
    return BOOK.places.filter((x) => x.kind === 'mission' && (x.id in p.results || open.has(x.id) || x.id === p.target));
  });
  readonly routes = computed(() => this.shown().map((place) => {
    const c = curve(this.hub, place), stops = routeTo(BOOK, place.id).stops;
    return { place, d: c.d, stops: stops.map((stop, i) => ({ stop, p: c.at((i + 1) / (stops.length + 1)) })) };
  }));
  /** The page met at the current stop: a milestone scene, or the incident drawn for its icon. */
  readonly stopView = computed(() => {
    const p = this.prog(), s = p?.target ? routeTo(BOOK, p.target).stops[p.stop] : undefined;
    if (!p || !s) return null;
    if ('scene' in s) return { kicker: 'Hito del camino', title: s.scene.title, text: s.scene.text };
    const card = BOOK.incidents.find((i) => i.id === p.drawn[p.stop]);
    return { kicker: `Encuentro · ${ICON_NAME[s.icon]}`, title: card?.title ?? 'El camino', text: [card?.effects[s.icon] ?? 'El camino sigue sin sobresaltos.'] };
  });
  readonly party = computed<Pt>(() => {
    const p = this.prog(), t = this.target();
    if (!p || !t || p.phase === 'camp' || p.phase === 'shop') return this.hub;
    if (p.phase === 'travel') return this.routes().find((r) => r.place.id === t.id)?.stops[p.stop]?.p ?? this.hub;
    return t;
  });
  readonly journal = computed(() => Object.entries(this.prog()?.results ?? {}).map(([id, v]) => ({ name: placeOf(BOOK, id).name, won: v === 'heroes' })));
  readonly folio = computed(() => {
    const t = this.target(), p = this.prog();
    return p?.phase === 'prologue' ? BOOK.title : t ? this.actName(t) : `Crónica · ${Object.keys(p?.results ?? {}).length} misiones`;
  });
  readonly endText = computed(() => this.prog()?.results['finA'] === 'heroes' || this.prog()?.results['finB'] === 'heroes'
    ? 'El Ascua sigue ardiendo. Brasal no sabrá nunca cuánto le faltó para apagarse.'
    : 'El fuego se apaga. En el trono de la plaza, por fin, hay alguien sentado.');

  constructor() {
    // Back from the table: the mission played from the book writes its own ending.
    const r = this.session.bookResult;
    this.session.bookResult = null;
    const p = this.prog();
    if (r && p?.phase === 'mission' && p.target === r.mission) {
      this.save(bookStep(BOOK, p, { type: 'resolve', by: r.won ? 'heroes' : 'hollow' }));
      this.opened.set(true);
    }
  }

  stateOf(p: Place) {
    const pr = this.prog();
    if (pr?.results[p.id]) return pr.results[p.id] === 'heroes' ? 'won' : 'lost';
    return p.id === pr?.target ? 'target' : 'open';
  }
  /** Keeps a label inside the page when its place sits near an edge. */
  bannerDx(p: Place) { const half = p.name.length * 6.3 + 16; return Math.min(Math.max(p.x, half), 1000 - half) - p.x; }
  canGo = (p: Place) => this.prog()?.phase === 'map' && this.open().some((x) => x.id === p.id);
  actName = (p: Place) => ACT_NAME[p.act ?? 0];
  iconsTo(p: Place) {
    const s = routeTo(BOOK, p.id).stops;
    return s.length ? s.map((x) => ('icon' in x ? ICON_NAME[x.icon] : 'hito')).join(', ') : 'bajo el pueblo';
  }
  glyphOf(s: Stop): string {
    if ('scene' in s) return 'M0 -8 L2.5 -2.5 L8 0 L2.5 2.5 L0 8 L-2.5 2.5 L-8 0 L-2.5 -2.5 Z';
    return { road: 'M-6 6 L-2 -6 M6 6 L2 -6 M0 4 V1 M0 -2 V-5', mountain: 'M-8 6 L0 -7 L8 6 Z', water: 'M-8 -2 q4 -4 8 0 t8 0 M-8 4 q4 -4 8 0 t8 0', forest: 'M0 -8 L6 2 H-6 Z M0 2 V8' }[s.icon];
  }

  openBook() {
    this.audio.unlock(); this.audio.play('click');
    if (!this.prog()) this.save(startBook(BOOK, (Math.random() * 2 ** 31) | 0));
    this.opened.set(true);
  }
  act(a: BookAction) {
    const p = this.prog(); if (!p) return;
    try { this.save(bookStep(BOOK, p, a)); } catch (e) { this.session.toast((e as Error).message); return; }
    this.audio.play('click');
    this.turn.update((n) => n + 1);
  }
  play(t: Place) {
    this.session.bookMission = t.id;
    this.session.startLocal(false, undefined, t.mapId);
    this.go.emit('game');
  }
  reset() {
    if (!confirm('¿Empezar un libro nuevo? Se pierde el progreso de esta campaña.')) return;
    this.save(startBook(BOOK, (Math.random() * 2 ** 31) | 0));
    this.turn.update((n) => n + 1);
  }
  close() { this.audio.play('click'); this.go.emit('menu'); }

  private save(p: BookProgress) {
    this.prog.set(p);
    try { localStorage.setItem(SAVE, JSON.stringify(p)); } catch { /* storage full or blocked: progress stays in memory */ }
  }
}
