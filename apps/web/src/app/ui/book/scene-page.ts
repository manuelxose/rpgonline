import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { ABILITIES, HEROES, ITEMS, ROSTER, beatsAt, bookHealth, choicesOf, classesOf, entrance, gearOf, pageOf, placeOf, sceneOf, shopAt, validParty, type Beat, type Choice, type ClassDef, type Consequence, type HeroId, type NarrationCue, type Shot } from '@aoth/game-core';
import { NarrationService } from '../../core/narration';
import { SettingsService } from '../../core/settings';
import { Desk, art, artSet, key, painted, type View } from './desk';
import { handOf, stageOf } from './stage';
import { SpoilsComponent, freshSpoils } from './spoils';
import { TownPlanComponent } from './town-plan';

const GAINED: Record<'gold' | 'xp', string> = { gold: 'de oro para la bolsa común', xp: 'de experiencia' };
const WHOLE: Shot = { x: 50, y: 50, zoom: 1 };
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
  imports: [SpoilsComponent, TownPlanComponent],
  styleUrls: ['./page.css', './scene-page.css'],
  host: { '[class]': "'lay-' + scene().layout", '[class.still]': 'still()', '[class.calm]': 'settings.s.reducedMotion || still()', '[class.tremble]': 'trembling()', '[class.blank]': 'blank()', '[style.--ra]': 'ratio()', '[style.--x]': 'frame().x', '[style.--y]': 'frame().y', '[style.--z]': 'frame().zoom' },
  template: `
    @if (scene().plan) {
      <aoth-town-plan data-testid="town-plan" [open]="open()" [lit]="glow()" [late]="open().length < choices().length || id() === 'c1_hub_late'" [still]="still() || settings.s.reducedMotion" (pick)="pickOn($event)" />
    } @else {
      <div class="picture" [class.behind]="cast().length && !looking()" [attr.data-light]="frame().light">
        <div class="plane">
          <img [class.drift]="!still() && !scene().shots" [src]="art(scene().art)" [attr.srcset]="artSet(scene().art)" sizes="(max-width: 900px) 800px, 1600px" alt="" data-testid="scene-art" (load)="measure($event)" />
          @for (z of zones(); track z.id) { <i class="zone" [class.on]="glow() === z.id" [attr.data-zone]="z.id" [style.--zx.%]="z.x" [style.--zy.%]="z.y" [style.--zr]="z.r"></i> }
        </div>
      </div>
      @if (scene().layout === 'dialogue') {
        <div class="cast" [class.away]="looking()" [class.pair]="cast().length > 1" data-testid="cast">
          @for (c of cast(); track c.who) { <img class="act" [class]="c.side" [class.speaks]="c.who === speaker()" [class.listens]="speaker() && c.who !== speaker()" [src]="art(c.art)" [alt]="c.name" [attr.data-who]="c.who" /> }
        </div>
        @if (plate(); as c) { <p class="who" [class.away]="looking()"><b>{{ c.name }}</b>{{ c.role }}</p> }
      }
      @if (scene().find; as f) {
        <div class="picture over">
          <div class="plane">
            <button type="button" class="find" [class.found]="found()" [style.left.%]="f.x" [style.top.%]="f.y" [attr.aria-label]="f.name" [attr.aria-pressed]="found()" [disabled]="still()" data-testid="find"
              (click)="found.set(!found())" (focus)="peek.set($any($event.target).matches(':focus-visible'))" (blur)="peek.set(false)">
              @if (found()) {
                <svg viewBox="0 0 60 40" aria-hidden="true" [attr.class]="f.draw">
                  @switch (f.draw) {
                    @case ('paws') { @for (p of PAWS; track $index) { <g [attr.transform]="p" [style.animation-delay.s]="$index * .28"><ellipse cy="1.6" rx="2.5" ry="2" /><circle cx="-2.7" cy="-1.200" r="1" /><circle cx="-.95" cy="-2.500" r="1.050" /><circle cx=".95" cy="-2.500" r="1.050" /><circle cx="2.700" cy="-1.200" r="1" /></g> } }
                    @case ('sun') { <circle cx="30" cy="20" r="8.500" /><circle class="worn" cx="30" cy="20" r="4.800" /><path d="M30 8.500V2.500M30 31.500v6M18.500 20h-6M41.500 20h6M21.900 11.900l-4.200-4.200M38.100 11.900l4.200-4.200M21.900 28.100l-4.200 4.200M38.100 28.100l4.200 4.200" /> }
                    @case ('plate') { <g class="turns"><ellipse cx="30" cy="20" rx="17" ry="9" /><ellipse class="in" cx="30" cy="19.500" rx="11" ry="5.400" /></g> }
                    @case ('noughts') { <path d="M25 6v28M35 6v28M16 15h28M16 25h28" /><circle cx="20.500" cy="10.500" r="2.600" /><circle cx="39.500" cy="29.500" r="2.600" /><path d="M28 18l4 4M32 18l-4 4M37.500 8.500l4 4M41.500 8.500l-4 4" /><path class="new" d="M18.500 27.500l4 4M22.500 27.500l-4 4" /> }
                    @case ('seat') { <path class="stone" d="M6 30h48v3H6zM9 33v5M51 33v5" /><path class="ash" d="M36 30c-1-6 0-10 3-11.500c-2-2-1.700-6 1.500-6s3.500 4 1.500 6c3 1.500 4 5.500 3 11.500z" /> }
                  }
                </svg>
              }
            </button>
          </div>
          <p class="slip" role="status" [class.unsaid]="f.unsaid">@if (found()) { <span>{{ f.text }}</span> }</p>
        </div>
      }
    }

    @for (p of opens(); track p) { <i class="dark" data-testid="opening" (animationend)="desk.dawned.add(p)"></i> }

    <section class="told" data-testid="scene" [attr.data-scene]="id()">
      @if (scene().kicker; as k) { <p class="kicker">{{ k }}</p> }
      <h2>{{ scene().title }}</h2>
      @if (scene().layout === 'chapter') { <img class="orn" src="assets/campaign/orn-1.webp" alt="" /> }
      <div class="text scroll" #column aria-live="polite">
        @if (subtitles()) {
          @for (b of beats(); track $index) {
            @if ($index < shown()) {
              @if (captions()[$index]; as sound) { <small class="sound">({{ sound }})</small> }
              @if (b.who === 'hueco') { <p class="hollow" [attr.data-hand]="handOf(b)">{{ b.text }}</p> }
              @else if (b.who) { <p class="line" [attr.data-hand]="handOf(b)"><b>{{ name(b.who) }}</b>{{ b.text }}</p> } @else { <p [class.lead]="$first && b.text.length > 110">{{ b.text }}</p> }
            }
          }
        }
        @if (told() && chosen(); as c) { @if (past()) { <p class="note decided">Decidisteis: {{ c.label }}</p> } }
        @if (told() && gains().length) { <ul class="gains" data-testid="gains">@for (g of gains(); track $index) { <li>{{ g }}</li> }</ul> }

        @if (told() && !past() && spoils(); as x) { <aoth-spoils class="gains" data-testid="spoils" [of]="x" /> }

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
                <button type="button" class="ink" [disabled]="!c.open || still()" [attr.data-testid]="'choose-' + c.id" (click)="choose(c)" (mouseenter)="lit.set(c.id)" (mouseleave)="lit.set(null)" (focus)="lit.set(c.id)" (blur)="lit.set(null)">{{ c.label }}@if (!c.open) { <small>Ahora no podéis</small> }</button>
              }
            </div>
          } @else if (mission(); as m) {
            @if (m.kind === 'mission' && m.mapId && muster().length) {
              <div class="muster" role="group" aria-label="Especializaciones">
                <p class="note">Cada héroe elige su especialización. La primera es la suya.</p>
                @for (h of muster(); track h.id) {
                  <p class="pick"><b>{{ h.name }}</b>
                    @for (k of h.options; track k.id) {
                      <button type="button" class="ink" [disabled]="still()" [title]="kitOf(h.id, k)" [attr.data-testid]="'class-' + h.id + '-' + k.id" (click)="desk.act({ type: 'class', hero: h.id, cls: k.id })">{{ k.name }}<small>{{ k.idea }}</small></button>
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
  readonly settings = inject(SettingsService);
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
  readonly shown = computed(() => (this.past() || this.settings.s.reducedMotion ? this.beats().length : this.still() ? this.desk.read.get(this.page()) ?? 1 : Math.max(this.count(), this.desk.read.get(this.page()) ?? 1)));
  readonly told = computed(() => this.shown() >= this.beats().length);
  readonly paused = signal(false);
  /** Asking before giving up a dungeon left half-way. */
  readonly leaving = signal(false);
  readonly ABILITIES = ABILITIES;
  readonly HEROES = HEROES;
  /** Heroes who may take this one's place: only before the first mission, and as long as the party stays legal. */
  /** What the mission just finished paid, on the page that follows it. */
  readonly spoils = computed(() => freshSpoils(this.view().p));
  reserves(out: string) { const p = this.view().p; return Object.keys(p.results).length ? [] : ROSTER.filter((h) => !p.party[h] && validParty(Object.keys(p.party).map((x) => (x === out ? h : x)))); }
  /** Heroes still without a class (REGLAMENTO §19): they pick it at the entrance of their first dungeon. */
  /** What it starts with and what it may learn, for the choice that lasts the whole campaign. */
  kitOf(hero: string, k: ClassDef) {
    const name = (id: string) => ABILITIES[id]!.name, gear = gearOf(hero as HeroId, k.id);
    return `Empieza con ${[...new Set([k.basic, ...gear.map((i) => ITEMS[i]!.classSkill!)])].map(name).join(', ')}. Equipo: ${gear.map((i) => ITEMS[i]!.name).join(', ')}. Aprende: ${k.deck.map((d) => `${name(d.ability)} (${d.xp} XP)`).join(', ')}.`;
  }
  readonly muster = computed(() => Object.entries(this.view().p.party).filter(([, h]) => !h.cls)
    .map(([id]) => ({ id, name: this.book.characters[id]?.name ?? id, options: classesOf(id) })));
  readonly subtitles = signal(true);
  private page = computed(() => key(this.view()));

  // ------------------------------------------------------------------ what the page shows and sounds like (book-direction.md)
  readonly handOf = handOf;
  readonly PAWS = ['translate(9 32) rotate(58)', 'translate(20 25) rotate(66)', 'translate(31 25) rotate(58)', 'translate(42 17) rotate(66)', 'translate(53 16) rotate(60)'];
  private stage = computed(() => (this.scene().layout === 'dialogue' ? stageOf(this.beats().slice(0, this.shown())) : { seats: [], speaker: undefined }));
  readonly speaker = computed(() => this.stage().speaker);
  /** Portraits on the page. Those still to be painted leave their place empty. */
  readonly cast = computed(() => this.stage().seats.flatMap(({ who, side }) => { const c = this.book.characters[who]; return c && painted(c.art) ? [{ who, side, name: c.name, art: c.art }] : []; }));
  /** Name under the portraits: whoever speaks, and nobody for the Hollow. */
  readonly plate = computed(() => { const who = this.speaker(); return who && who !== 'hueco' ? this.book.characters[who] : undefined; });

  /** Choice looked at, with the pointer or the keyboard. */
  readonly lit = signal<string | null>(null);
  readonly glow = computed(() => this.lit() ?? this.chosen()?.id ?? null);
  readonly zones = computed(() => Object.entries(this.scene().zones ?? {}).map(([id, z]) => ({ id, ...z })));
  readonly open = computed(() => (this.chosen() ? [this.chosen()!.id] : this.choices().filter((c) => c.open).map((c) => c.id)));
  pickOn(id: string) { const c = this.deciding() && this.told() && !this.still() ? this.choices().find((x) => x.id === id && x.open) : undefined; if (c) this.choose(c); }
  /** The hidden thing of the plate: reached with the keyboard, and touched. */
  readonly peek = signal(false);
  readonly found = signal(false);
  readonly looking = computed(() => this.found() || this.peek());

  /** Shot the lines told so far have reached. */
  private at = computed(() => this.beats().slice(0, this.shown()).filter((b) => b.shot !== undefined).at(-1)?.shot ?? 0);
  /** What the page looks at now. */
  readonly frame = computed<Shot>(() => {
    const s = this.scene(), shot = s.shots?.[this.at()] ?? WHOLE, zone = s.zones?.[this.glow() ?? ''];
    if (s.find && this.looking()) return { ...s.find, zoom: 1.35 };
    if (zone) return { ...zone, zoom: 1 };
    return this.settings.s.reducedMotion ? { ...WHOLE, light: shot.light } : shot;
  });
  /** Width of the plate for each unit of height. */
  readonly ratio = signal(1.5);
  measure(e: Event) { const i = e.target as HTMLImageElement; if (i.naturalHeight) this.ratio.set(i.naturalWidth / i.naturalHeight); }
  readonly trembling = computed(() => !this.still() && !this.past() && !this.settings.s.reducedMotion && !!this.scene().shots?.[this.at()]?.cues?.includes('hammer-seven'));
  /** The chapter opens in the dark, and an ember lights the paper from inside. Once: going back to the page finds it lit. */
  readonly opens = computed(() => (['prologue', 'c1_lead'].includes(this.id()) && !this.past() && !this.settings.s.reducedMotion && !this.desk.dawned.has(this.page()) ? [this.page()] : []));
  /** After the blast there is nothing on the paper for a second. */
  readonly blank = computed(() => !this.still() && !this.past() && !this.settings.s.reducedMotion && this.frame().light === 'white');
  /** Sounds told in writing, before the first line of their shot. */
  readonly captions = computed(() => { const seen = new Set<number>(); return this.beats().map(({ shot }) => { if (shot === undefined || seen.has(shot)) return undefined; seen.add(shot); return this.scene().shots?.[shot]?.caption; }); });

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
    // each shot is heard once, when the page gets to it
    effect(() => {
      const at = this.at(), page = this.page(), shot = this.scene().shots?.[at];
      if (this.still()) return;
      const here = !this.past() && this.desk.opened();
      this.desk.hush.set(here && !!shot?.hush);
      if (!here || at <= (this.desk.heard.get(page) ?? -1)) return;
      this.desk.heard.set(page, at);
      for (const cue of shot?.cues ?? []) this.desk.audio.foley(cue, at ? 0 : .7); // the sheet is still falling
    });
    effect(() => { this.page(); this.shown(); this.found.set(false); });
    // a page longer than the sheet scrolls by itself to the first paragraph just written
    afterRenderEffect(() => {
      const page = this.page(), n = this.shown(), from = page === this.followed.page ? this.followed.n : n, box = this.column().nativeElement;
      this.followed = { page, n };
      const p = n > from ? box.querySelectorAll('p')[from] : undefined;
      if (p) box.scrollTop = Math.max(box.scrollTop, p.offsetTop + p.offsetHeight - box.offsetTop - box.clientHeight);
      if (this.told() && this.chosen() && !this.past()) box.scrollTop = box.scrollHeight; // and to what the choice brought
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
          this.lit.set(null);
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
    this.lit.set(null);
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
  ngOnDestroy() { clearTimeout(this.timer); this.quiet(); if (!this.still()) this.desk.hush.set(false); }

  name = (who: string) => this.book.characters[who]?.name ?? who;
  private tell(e: Consequence): string[] {
    switch (e.type) {
      case 'item': return [`${ITEMS[e.item].name}${e.hero in this.book.characters ? `, para ${this.name(e.hero)}` : ', en una de vuestras mochilas'}`];
      case 'wound': return [`${e.hero in this.book.characters ? this.name(e.hero) : e.hero === 'all' ? 'Todo el grupo' : 'Uno de vosotros'} empieza la próxima misión con ${e.n} de vida menos`];
      case 'gold': return [`${e.n} ${GAINED.gold}`];
      case 'xp': return [`${e.n} ${GAINED.xp}${e.to ? ' para el Hueco' : ''}`];
      case 'discover': return [`Nuevo lugar en el mapa: ${placeOf(this.book, e.place).name}`];
      case 'detour': return ['El camino se alarga'];
      case 'shortcut': return ['El camino se acorta'];
      case 'world': return [e.text];
      default: return [];
    }
  }
}
