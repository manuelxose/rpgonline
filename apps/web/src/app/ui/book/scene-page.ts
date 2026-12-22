import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { ABILITIES, HEROES, ITEMS, ROSTER, beatsAt, bookHealth, choicesOf, classesOf, entrance, pageOf, placeOf, sceneOf, shopAt, validParty, type Beat, type Choice, type Consequence, type NarrationCue } from '@aoth/game-core';
import { NarrationService } from '../../core/narration';
import { SettingsService } from '../../core/settings';
import { Desk, art, artSet, key, painted, type View } from './desk';

const GAINED: Record<'gold' | 'xp', string> = { gold: 'de oro para la bolsa común', xp: 'de experiencia' };
/** Time a paragraph stays alone on the page before the next one is written. */
const pace = (b: Beat) => Math.max(1600, b.text.length * 42);

/**
 * A scene of the story on a double page. The five layouts share the same text column: what is told, what is decided,
 * what came of it, and the way on. The text is written little by little, or follows the narrator when the page has a recording
 * (core/narration.ts): each paragraph appears when the voice starts it.
 */
@Component({
  selector: 'aoth-scene-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./page.css', './scene-page.css'],
  host: { '[class]': "'lay-' + scene().layout", '[class.still]': 'still()' },
  template: `
    @if (face(); as f) {
      <div class="sheet l portrait"><img class="plate" [src]="art(f.art)" [alt]="f.name" /><p class="who"><b>{{ f.name }}</b>{{ f.role }}</p></div>
    } @else {
      <div class="picture"><img [class.drift]="!still()" [src]="art(scene().art)" [attr.srcset]="artSet(scene().art)" sizes="(max-width: 900px) 800px, 1600px" alt="" data-testid="scene-art" /></div>
    }

    <section class="told" data-testid="scene" [attr.data-scene]="id()">
      @if (scene().kicker; as k) { <p class="kicker">{{ k }}</p> }
      <h2>{{ scene().title }}</h2>
      @if (scene().layout === 'chapter') { <img class="orn" src="assets/campaign/orn-1.webp" alt="" /> }
      <div class="text scroll" #column aria-live="polite">
        @if (subtitles()) {
          @for (b of beats(); track $index) {
            @if ($index < shown()) {
              @if (b.who) { <p class="line"><b>{{ name(b.who) }}</b>{{ b.text }}</p> } @else { <p [class.lead]="$first && b.text.length > 110">{{ b.text }}</p> }
            }
          }
        }
        @if (told() && chosen(); as c) { @if (past()) { <p class="note decided">Decidisteis: {{ c.label }}</p> } }
        @if (told() && gains().length) { <ul class="gains" data-testid="gains">@for (g of gains(); track $index) { <li>{{ g }}</li> }</ul> }

        @if (mission(); as m) {
          <ul class="four" aria-label="Vida del grupo">
            @for (h of party(); track h.id) { <li><img [src]="art(h.art)" alt="" /><b>{{ h.name }}</b><span [class.hurt]="h.hp < h.max">{{ h.hp }} de {{ h.max }}</span></li> }
          </ul>
          @if (!m.mapId) { <p class="note pending" data-testid="dungeon-pending">Esta mazmorra todavía no está construida. La misión queda abierta hasta que exista: no se puede ganar ni perder.</p> }
        }
      </div>

      @if (!past()) {
        <div class="way">
          @if (!told()) {
            <button type="button" class="quiet" data-testid="tell-all" (click)="tellAll()">Leer la página entera</button>
          } @else if (deciding()) {
            <div class="choices" role="group" aria-label="Decisión">
              @for (c of choices(); track c.id) {
                <button type="button" class="ink" [disabled]="!c.open || still()" [attr.data-testid]="'choose-' + c.id" (click)="choose(c)">{{ c.label }}@if (!c.open) { <small>Ahora no podéis</small> }</button>
              }
            </div>
          } @else if (mission(); as m) {
            @if (m.kind === 'mission' && m.mapId && muster().length) {
              <div class="muster" role="group" aria-label="Clases">
                <p class="note">Antes de partir, cada héroe elige su clase para la campaña.</p>
                @for (h of muster(); track h.id) {
                  <p class="pick"><b>{{ h.name }}</b>
                    @for (k of h.options; track k.id) {
                      <button type="button" class="ink" [disabled]="still()" [title]="k.idea + ' Básica: ' + ABILITIES[k.basic].name + '.'" [attr.data-testid]="'class-' + h.id + '-' + k.id" (click)="desk.act({ type: 'class', hero: h.id, cls: k.id })">{{ k.name }}<small>{{ k.idea }}</small></button>
                    }
                    @if (reserves(h.id); as others) { @if (others.length) { <select [disabled]="still()" [attr.aria-label]="'Quién va en lugar de ' + h.name" [attr.data-testid]="'swap-' + h.id" (change)="desk.act({ type: 'swap', out: h.id, in: $any($event.target).value })"><option value="">Que vaya otro en su lugar…</option>@for (r of others; track r) { <option [value]="r">{{ HEROES[r].name }}</option> }</select> } }
                  </p>
                }
              </div>
            } @else if (m.mapId) { <button type="button" class="ink seal" data-testid="book-play" (click)="desk.play()">{{ m.kind === 'skirmish' ? (desk.campaign.resumable() ? 'Volver al combate' : 'Empezar el combate') : desk.campaign.resumable() ? 'Reanudar la misión' : 'Iniciar la misión' }}</button> }
            @if (m.kind === 'skirmish') {} @else if (leaving()) {
              <p class="note lose">Se perderá lo que lleváis jugado de esta misión.</p>
              <button type="button" class="quiet" data-testid="retreat-yes" (click)="desk.act({ type: 'retreat' })">Abandonarla</button>
              <button type="button" class="quiet" (click)="leaving.set(false)">Seguir aquí</button>
            } @else { <button type="button" class="quiet" data-testid="retreat" (click)="desk.campaign.resumable() ? leaving.set(true) : desk.act({ type: 'retreat' })">Regresar al refugio</button> }
          } @else if (view().p.phase === 'end') {
            <button type="button" class="ink seal" data-testid="book-finish" (click)="desk.close()">Cerrar el libro</button>
          } @else {
            @if (shop(); as s) { <button type="button" class="ink seal" data-testid="book-shop" (click)="desk.browse(true)">Ver el género de {{ name(s.keeper) }}</button> }
            <button type="button" class="ink" data-testid="book-next" (click)="desk.act({ type: 'next' })">Pasar página</button>
          }
          <span class="grow"></span>
          <div class="reader" role="group" aria-label="Narración">
            @if (ours()?.cue?.status === 'temporary') { <small class="provisional" data-testid="voice-temporary" title="Voz genérica de prueba: se sustituirá por la del narrador">Voz provisional</small> }
            @if (!told() || narration.speaking() || narration.state() === 'paused') { <button type="button" class="quiet" data-testid="pause" (click)="paused.set(!paused())">{{ paused() ? 'Seguir' : 'Pausa' }}</button> }
            @if (recorded()) {
              <button type="button" class="quiet" data-testid="replay" (click)="replay()">{{ ours() ? 'Repetir' : 'Escuchar' }}</button>
              <button type="button" class="quiet" data-testid="subtitles" (click)="subtitles.set(!subtitles())">{{ subtitles() ? 'Ocultar texto' : 'Mostrar texto' }}</button>
            }
          </div>
        </div>
        @if (scene().layout === 'plate' || scene().layout === 'dialogue') { <img class="tail" src="assets/campaign/orn-3.webp" alt="" /> }
      } @else { <p class="note way">Página ya vivida. Lo decidido no cambia.</p> }
    </section>
  `,
})
export class ScenePageComponent implements OnDestroy {
  get book() { return this.desk.campaign.book(); }
  readonly desk = inject(Desk);
  readonly narration = inject(NarrationService);
  private settings = inject(SettingsService);
  readonly view = input.required<View>();
  readonly still = input(false);
  readonly art = art; readonly artSet = artSet;

  readonly id = computed(() => { const g = this.view().page; return g.kind === 'scene' ? g.scene : ''; });
  readonly past = computed(() => { const g = this.view().page; return g.kind === 'scene' && g.past !== undefined; });
  readonly scene = computed(() => sceneOf(this.book, this.id()));
  readonly choices = computed(() => choicesOf(this.book, this.view().p, this.id()));
  /** The choice made here: now, or back then when the page is read again. */
  readonly chosen = computed(() => {
    const { page: g, p } = this.view();
    if (g.kind !== 'scene') return undefined;
    if (g.past === undefined) return this.choices().find((c) => c.id === p.chosen);
    for (const j of p.journal.slice(g.past + 1)) {
      if (j.kind === 'scene') break;
      if (j.kind === 'decision' && j.scene === g.scene) return this.choices().find((c) => c.id === j.choice);
    }
    return undefined;
  });
  readonly deciding = computed(() => !!this.choices().length && !this.chosen());
  /** Only the lines this party reads: those with a condition depend on who came and on what was done before. */
  private lines = computed(() => { const { page: g, p } = this.view(); return pageOf(this.book, p, g.kind === 'scene' ? g.past : undefined); });
  readonly beats = computed(() => [...this.lines().beats, ...this.lines().outcome]);
  readonly mission = computed(() => (this.past() ? null : entrance(this.book, this.view().p) ?? null));
  readonly shop = computed(() => (this.past() ? undefined : shopAt(this.book, this.view().p)));
  readonly party = computed(() => Object.keys(this.view().p.party).map((id) => ({ id, name: this.book.characters[id].name, art: this.book.characters[id].art, ...bookHealth(this.view().p, id) })));

  /** Paragraphs already written on the page. */
  private count = signal(1);
  readonly shown = computed(() => (this.past() || this.still() || this.settings.s.reducedMotion ? this.beats().length : Math.max(this.count(), this.desk.read.get(this.page()) ?? 1)));
  readonly told = computed(() => this.shown() >= this.beats().length);
  readonly paused = signal(false);
  /** Asking before giving up a dungeon left half-way. */
  readonly leaving = signal(false);
  readonly ABILITIES = ABILITIES;
  readonly HEROES = HEROES;
  /** Heroes who may take this one's place: only before the first mission, and as long as the party stays legal. */
  reserves(out: string) { const p = this.view().p; return Object.keys(p.results).length ? [] : ROSTER.filter((h) => !p.party[h] && validParty(Object.keys(p.party).map((x) => (x === out ? h : x)))); }
  /** Heroes still without a class (REGLAMENTO §19): they pick it at the entrance of their first dungeon. */
  readonly muster = computed(() => Object.entries(this.view().p.party).filter(([, h]) => !h.cls)
    .map(([id]) => ({ id, name: this.book.characters[id]?.name ?? id, options: classesOf(id) })));
  readonly subtitles = signal(true);
  private page = computed(() => key(this.view()));

  /** Who is speaking, in the dialogue layout: the last voice heard on the page. */
  readonly face = computed(() => {
    if (this.scene().layout !== 'dialogue') return null;
    const who = this.beats().slice(0, this.shown()).filter((b) => b.who).at(-1)?.who, c = who ? this.book.characters[who] : undefined;
    return c && painted(c.art) ? c : null;
  });

  readonly gains = computed(() => [...this.lines().left, ...(this.scene().effects ?? []), ...(this.chosen()?.effects ?? [])].flatMap((e) => this.tell(e)));
  private timer?: ReturnType<typeof setTimeout>;

  /** Recording told on this page, and the paragraph where it starts (a decision's outcome follows the scene's). */
  private telling = signal<{ cue: NarrationCue; from: number } | null>(null);
  /** The narrator is on this page's recording, not on another page's. */
  readonly ours = computed(() => { const t = this.telling(); return t && this.narration.cue() === t.cue ? t : null; });
  /** This page can be listened to. */
  readonly recorded = computed(() => !this.past() && (!!this.narration.find(this.id(), this.lines().beats) || this.beats().some((b) => this.take(b))));
  private started = '';
  private column = viewChild.required<ElementRef<HTMLElement>>('column');
  private followed = { page: '', n: 0 };

  constructor() {
    // a page longer than the sheet scrolls by itself to the first paragraph just written
    afterRenderEffect(() => {
      const page = this.page(), n = this.shown(), from = page === this.followed.page ? this.followed.n : n, box = this.column().nativeElement;
      this.followed = { page, n };
      const p = n > from ? box.querySelectorAll('p')[from] : undefined;
      if (p) box.scrollTop = Math.max(box.scrollTop, p.offsetTop + p.offsetHeight - box.offsetTop - box.clientHeight);
    });
    // a new page: start telling it from the beginning, with its narrator if it has a recording
    effect(() => {
      const page = this.page();
      this.narration.loaded();
      untracked(() => {
        if (this.still()) return;
        if (page !== this.started) {
          this.started = page;
          this.count.set(1);
          this.paused.set(false);
          this.leaving.set(false);
        } else if (this.ours() || this.count() > 1) return; // recordings arrived late: only for a page nobody has read yet
        this.narrate(this.id(), this.lines().beats, 0);
      });
    });
    effect(() => {
      const beats = this.beats(), n = this.shown(), paused = this.paused() || !this.desk.opened() || this.desk.inspecting();
      clearTimeout(this.timer);
      if (this.still()) return;
      this.desk.read.set(untracked(this.page), n);
      const go = this.past() || this.mission() || this.view().p.phase === 'end' ? null : !this.told() ? () => this.tellAll() : this.deciding() ? null : () => this.desk.act({ type: 'next' });
      if (this.desk.opened()) this.desk.forward.set(go);
      const t = this.ours();
      if (t) {
        // the voice sets the pace: a paragraph is written when it starts being said
        if (paused) this.narration.pause(); else if (this.narration.state() === 'paused') this.narration.resume();
        const ended = this.narration.state() === 'ended', heard = t.from + (ended ? t.cue.beats.length : beatsAt(t.cue, this.narration.time()));
        if (heard > n) { this.count.set(Math.min(beats.length, heard)); return; }
        // a line recorded on its own leads to the next one, also when the page is being listened to again
        if (!ended || (heard < n && untracked(() => this.say(heard, n)))) return;
      }
      if (paused || n >= beats.length) return;
      this.timer = setTimeout(() => { this.count.set(n + 1); this.say(n, n + 1); }, t?.from === n - 1 ? t.cue.direction.pause : pace(beats[n - 1]));
    });
  }

  /** The line's own recording. */
  private take(b?: Beat) { return b?.id ? this.narration.find(b.id, [b]) : null; }
  /** Plays the first recorded line of the page from `from` up to `to`. False when there is none. */
  private say(from: number, to: number): boolean {
    for (let i = from; i < to; i++) {
      const cue = this.take(this.beats()[i]);
      if (cue) { this.telling.set({ cue, from: i }); this.narration.play(cue); return true; }
    }
    return false;
  }
  /** Starts the recording of these paragraphs, or of the first, if there is one: on entering (unless the direction waits) or when asked. */
  private narrate(id: string, beats: readonly Beat[], from: number, asked = false) {
    const cue = this.past() ? null : this.narration.find(id, beats) ?? this.take(beats[0]);
    if (cue && (asked || cue.direction.trigger === 'enter')) { this.telling.set({ cue, from }); this.narration.play(cue); }
    else this.quiet();
  }
  choose(c: Choice) {
    this.desk.act({ type: 'choose', choice: c.id });
    const { beats, outcome } = this.lines();
    if (this.chosen()?.id === c.id && outcome.length) this.narrate(`${this.id()}#${c.id}`, outcome, beats.length);
  }
  replay() {
    this.desk.touched(); this.paused.set(false);
    if (this.narration.find(this.id(), this.lines().beats)) this.narrate(this.id(), this.lines().beats, 0, true);
    else this.say(0, this.shown());
  }
  /** Skips the narration: the whole page is written at once. */
  tellAll() { this.desk.touched(); this.quiet(); this.count.set(this.beats().length); }
  /** Releases the narrator, only if it is telling this page: the page that replaced this one may already be speaking. */
  private quiet() { if (this.ours()) this.narration.stop(); this.telling.set(null); }
  ngOnDestroy() { clearTimeout(this.timer); this.quiet(); }

  name = (who: string) => this.book.characters[who]?.name ?? who;
  private tell(e: Consequence): string[] {
    switch (e.type) {
      case 'item': return [`${ITEMS[e.item].name}${e.hero in this.book.characters ? `, para ${this.name(e.hero)}` : ', en una de vuestras mochilas'}`];
      case 'wound': return [`${e.hero in this.book.characters ? this.name(e.hero) : e.hero === 'all' ? 'Todo el grupo' : 'Uno de vosotros'} empieza la próxima misión con ${e.n} de vida menos`];
      case 'gold': case 'xp': return [`${e.n} ${GAINED[e.type]}`];
      case 'discover': return [`Nuevo lugar en el mapa: ${placeOf(this.book, e.place).name}`];
      case 'detour': return ['El camino se alarga'];
      case 'shortcut': return ['El camino se acorta'];
      case 'world': return [e.text];
      default: return [];
    }
  }
}
