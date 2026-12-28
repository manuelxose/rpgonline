/**
 * Development-only animation laboratory (/dev/animation-lab): the board, the presenter, the clip controller and the rules engine
 * of the game, on a small arena with a dummy to strike. Kept out of production by the AOTH_DEV-guarded import in app.ts.
 */
import { AfterViewInit, Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import {
  ABILITIES, abilitiesOf, CLASSES, HEROES, ITEMS, ROSTER, UNIT_DEFS, activateEnemy, applyCommand, createGame, getMap, redactState, registerMap, spawnAt, unregisterMap, validateAbility, weaponCard,
  type GameCommand, type GameEvent, type GameState, type HeroId, type MapDef, type StatusId, type Target, type Zone,
} from '@aoth/game-core';
import { AudioService } from '../core/audio';
import { graphicsPreset, SettingsService } from '../core/settings';
import { tc } from '../core/i18n';
import { Presenter } from '../game/presenter';
import { CLIPS } from '../render/art/clips';
import { CLIP_STANCE, HELD, LOOKS, clipFor, missingClips, stanceOf, turnsOf } from '../render/art/archetypes';
import type { FigureEvent } from '../render/art/contracts';
import { BoardRenderer } from '../render/board';
import { DiceTray } from '../render/dice-tray';

const W = 14, H = 11, ME = 'lab';
const arena = (id: string, extra: Partial<MapDef> = {}): MapDef => ({
  id, name: id, intro: '', rows: ['#'.repeat(W), ...Array<string>(H - 2).fill('#' + '.'.repeat(W - 2) + '#'), '#'.repeat(W)],
  areas: [{ id: 'all', name: 'Laboratorio', rect: { x0: 1, y0: 1, x1: W - 2, y1: H - 2 } }], startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 5, y: 5 }, { x: 4, y: 7 }, { x: 3, y: 7 }, { x: 2, y: 7 }],
  enemies: [{ defId: 'hollow_guard', x: 6, y: 5 }, { defId: 'hollow_guard', x: 7, y: 6 }], reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }], ...extra,
});
const RISE = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x > 8 && x < W - 1 && y > 0 && y < H - 1 ? '2' : '0')).join(''));
const MAPS_LAB: Record<string, () => MapDef> = {
  lab_flat: () => arena('lab_flat'),
  // the outdoor renderer draws heights: same light as the pass, a terrace reached by one flight of stairs
  lab_rise: () => arena('lab_rise', { elevation: RISE, rows: arena('').rows.map((r, y) => (y === 5 ? r.slice(0, 8) + 's' + r.slice(9) : r)), environment: { ...getMap('raven_pass').def.environment!, backdrop: undefined, particles: [], surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false } } }),
};
type Outcome = 'any' | 'hit' | 'miss' | 'block' | 'kill';
export interface LabRow { hero: string; ability: string; expected: string; played: string[]; events: string[]; ms: number; error: string }

@Component({
  selector: 'aoth-animation-lab',
  template: `
  <main #host></main>
  <canvas #tray class="tray"></canvas>
  <aside>
    <h1>Laboratorio de animación</h1>
    @if (missing.length) { <p class="bad" data-testid="lab-missing">Faltan clips: {{ missing.join(', ') }}</p> } @else { <p class="ok" data-testid="lab-missing">Registro completo: ningún clip ausente.</p> }
    <label>Héroe <select data-testid="lab-hero" (change)="setHero($any($event.target).value)">@for (h of roster; track h) { <option [value]="h" [selected]="h === hero()">{{ heroes[h].name }} · {{ heroes[h].archetype }}</option> }</select></label>
    @if (looks[hero()].stand; as s) { <p class="bad">Figura provisional: usa la malla de {{ heroes[s].name }}.</p> }
    <label>Arma <select data-testid="lab-weapon" (change)="setWeapon($any($event.target).value)">@for (w of weapons; track w) { <option [value]="w" [selected]="w === weapon()">{{ tc('item:' + w) }}</option> }</select></label>
    <label>Terreno <select data-testid="lab-map" (change)="setMap($any($event.target).value)"><option value="lab_flat" [selected]="map() === 'lab_flat'">Llano</option><option value="lab_rise" [selected]="map() === 'lab_rise'">Desnivel y escalera</option></select></label>

    <h2>Habilidades con el motor real</h2>
    <label>Resultado <select (change)="outcome.set($any($event.target).value)"><option value="any">El que salga</option><option value="hit">Impacto</option><option value="miss">Fallo</option><option value="block">Bloqueo</option><option value="kill">Muerte</option></select></label>
    <div class="row">@for (a of abilities(); track a) { <button [attr.data-testid]="'lab-ab-' + a" [disabled]="busy()" [title]="clipOf(a)" (click)="cast(a)">{{ tc('ability:' + a) }}</button> }</div>

    <h2>Pruebas</h2>
    <div class="row">
      <button [disabled]="busy()" (click)="struck()" data-testid="lab-struck">Que ataque el muñeco</button><button [disabled]="busy()" (click)="walk()" data-testid="lab-walk">Recorrido</button>
      <button [disabled]="busy()" (click)="fake('damage')">Daño</button><button [disabled]="busy()" (click)="fake('down')">Derribo</button><button [disabled]="busy()" (click)="fake('rise')">Reanimación</button>
      @for (s of statuses; track s) { <button [disabled]="busy()" [class.on]="active().includes(s)" (click)="status(s)">{{ tc('status:' + s) }}</button> }
      <button [disabled]="busy()" (click)="reset()">Reiniciar</button>
    </div>
    <p class="hint">Un clic en una casilla mueve al héroe con las reglas del juego.</p>

    <h2>Clip</h2>
    <label>Clip <select data-testid="lab-clip" (change)="inspect($any($event.target).value)"><option value="">Controlador del juego</option>@for (c of clips(); track c) { <option [value]="c" [selected]="c === clip()">{{ c }}</option> }</select></label>
    <div class="line"><input type="range" min="0" [max]="length()" step="0.01" [value]="at()" (input)="seek(+$any($event.target).value)" aria-label="Línea de tiempo" />
      @for (m of marks(); track $index) { <i [class]="m.kind" [style.left.%]="100 * m.t / length()" [title]="m.kind + ' ' + m.t"></i> }</div>
    <p class="mono">{{ playing() }} · {{ at().toFixed(2) }} / {{ length().toFixed(2) }} s</p>
    <div class="row">
      <button (click)="toggle()" data-testid="lab-pause">{{ paused() ? 'Reproducir' : 'Pausar' }}</button><button (click)="replay()">Repetir</button>
      <button (click)="step(-1)">−1 fotograma</button><button (click)="step(1)">+1 fotograma</button>
      <label>Velocidad <select (change)="setSpeed(+$any($event.target).value)">@for (s of [0.1, 0.25, 0.5, 1, 2]; track s) { <option [value]="s" [selected]="s === speed()">{{ s }}×</option> }</select></label>
    </div>

    <h2>Ver</h2>
    <div class="row">@for (v of views; track v.id) { <button [class.on]="shown()[v.id]" [attr.data-testid]="'lab-see-' + v.id" (click)="see(v.id)">{{ v.label }}</button> }
      <button (click)="board?.rotate(-1)">Girar ⟲</button><button (click)="board?.rotate(1)">Girar ⟳</button></div>

    <h2>Rendimiento</h2>
    <p class="mono" data-testid="lab-perf">{{ perf() }}</p>
    <h2>Eventos</h2>
    <ol class="mono log">@for (e of log(); track $index) { <li>{{ e }}</li> }</ol>

    <h2>Revisión completa</h2>
    <div class="row"><button [disabled]="busy()" (click)="playAll([hero()])" data-testid="lab-all-hero">Este héroe</button><button [disabled]="busy()" (click)="playAll()" data-testid="lab-all">Todos</button></div>
    <p data-testid="lab-report">{{ rows().length }} habilidades probadas, {{ failures().length }} con fallo.</p>
    @for (r of failures(); track $index) { <p class="bad">{{ r.hero }} · {{ r.ability }}: {{ r.error }}</p> }
  </aside>`,
  styles: [`
  :host { position: fixed; inset: 0; display: grid; grid-template-columns: 1fr 390px; background: #0d0b0e; color: #e8dcc4; font: 14px/1.4 var(--sans); }
  main { position: relative; min-width: 0; overflow: hidden; }
  .tray { position: absolute; left: 0; bottom: 0; width: 300px; height: 170px; pointer-events: none; }
  aside { overflow: auto; padding: 14px; border-left: 1px solid #4a3a28; background: #15100d; }
  h1 { font-size: 19px; margin: 0 0 8px; } h2 { font-size: 14px; margin: 16px 0 6px; color: var(--gold); }
  p { margin: 4px 0; } label { display: inline-flex; gap: 8px; align-items: center; margin: 3px 10px 3px 0; }
  select, button { font: inherit; color: inherit; background: #241a15; border: 1px solid #57432c; border-radius: 3px; padding: 4px 8px; } button:disabled { opacity: .4; } button.on { background: #6e1f2a; }
  .row { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; } .bad { color: #ff9a8a; } .ok { color: #8fd8a0; } .hint { color: #a99a82; }
  .mono { font: 12px/1.5 ui-monospace, Consolas, monospace; } .log { max-height: 150px; overflow: auto; margin: 0; padding-left: 22px; }
  .line { position: relative; padding-bottom: 8px; } .line input { width: 100%; margin: 0; }
  .line i { position: absolute; bottom: 0; width: 3px; height: 9px; background: #888; } .line .impacto { background: #ff6a4a; } .line .paso { background: #7fb4e8; } .line .estela { background: #ffd27a; }`],
})
export class AnimationLab implements AfterViewInit, OnDestroy {
  private audio = inject(AudioService);
  private settings = inject(SettingsService);
  readonly tc = tc;
  readonly heroes = HEROES;
  readonly looks = LOOKS;
  readonly roster = ROSTER;
  readonly missing = missingClips();
  readonly weapons = Object.keys(HELD).filter((w) => HELD[w]!.stance);
  readonly statuses: StatusId[] = ['stunned', 'immobilized', 'poisoned', 'burning', 'weakened', 'shielded', 'blessed'];
  readonly views = [{ id: 'skeleton', label: 'Esqueleto' }, { id: 'hitbox', label: 'Casilla y volumen' }, { id: 'sockets', label: 'Anclajes' }] as const;
  readonly hero = signal<HeroId>('kael');
  readonly weapon = signal('guard_blade');
  readonly outcome = signal<Outcome>('any');
  /** Campaign class, with every card of its deck bought; empty outside `playDecks`. */
  readonly cls = signal('');
  readonly busy = signal(false);
  readonly clip = signal('');
  readonly playing = signal('');
  readonly at = signal(0);
  readonly paused = signal(false);
  readonly speed = signal(1);
  readonly active = signal<string[]>([]);
  readonly log = signal<string[]>([]);
  readonly perf = signal('');
  readonly rows = signal<LabRow[]>([]);
  readonly shown = signal<Record<string, boolean>>({});
  readonly failures = computed(() => this.rows().filter((r) => r.error));
  readonly abilities = computed(() => { const w = weaponCard(this.weapon()), own = HEROES[this.hero()]!.abilities, k = CLASSES[this.cls()]; if (k) return [...new Set([k.basic, ...[ITEMS[this.weapon()]?.classSkill ?? []].flat(), ...k.deck.map((c) => c.ability)])]; return [...own, ...(own.includes('vanish') ? ['reappear'] : []), ...(w ? [w.id] : [])]; });
  readonly clips = computed(() => Object.keys(CLIPS).filter((c) => { const s = stanceOf(this.weapon()), of = CLIP_STANCE[c] ?? /_(guard|axe|dagger|bow|staff|mace|hammer|crook|hatchet|aim|sling|spear|dart)$/.exec(c)?.[1]; return !of || of === s; }));
  readonly length = computed(() => CLIPS[this.playing()]?.dur ?? 1);
  readonly marks = computed(() => { const c = CLIPS[this.playing()]; return [...(c?.hits ?? []).map((t) => ({ t, kind: 'impacto' })), ...(c?.steps ?? []).map((t) => ({ t, kind: 'paso' })), ...(c?.swing ?? []).map((t) => ({ t, kind: 'estela' }))]; });

  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  private trayCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('tray');
  board?: BoardRenderer;
  private tray?: DiceTray;
  private presenter!: Presenter;
  readonly map = signal('lab_flat');
  private state!: GameState;
  private helpers = new THREE.Group();
  private frames: number[] = [];
  private seen: string[] = [];
  private figureEvents: string[] = [];
  private seed = 1;

  ngAfterViewInit() {
    for (const make of Object.values(MAPS_LAB)) registerMap(make());
    this.tray = new DiceTray(this.trayCanvas().nativeElement, true);
    this.build();
    (window as unknown as { __lab?: AnimationLab }).__lab = this;
  }
  ngOnDestroy() { this.board?.dispose(); this.tray?.dispose(); for (const id of Object.keys(MAPS_LAB)) unregisterMap(id); }

  // ------------------------------------------------------------------ table
  private build() {
    this.board?.dispose();
    const st = this.settings.s;
    const board = this.board = new BoardRenderer(this.host().nativeElement, {
      graphics: graphicsPreset(st.quality), quality: st.quality, reducedMotion: st.reducedMotion, vfx: st.vfx, cameraShake: st.cameraShake, showGrid: true, cutaway: true, colorblind: false,
      onFootfall: (id) => this.presenter.footfall(id), onHover: () => {}, onClick: (c, b) => { if (!b) void this.move(c); },
    }, this.map());
    this.presenter = new Presenter(board, this.tray!, this.audio, () => ({ ...this.settings.s, cinematicCamera: false }));
    board.scene.add(this.helpers);
    board.onFrame = (dt) => this.frame(dt);
    this.reset();
  }

  /** A fresh table: the hero, a hurt ally beside it and two guards with health to spare. */
  private fresh(seed = this.seed): GameState {
    const hero = this.hero(), mate: HeroId = hero === 'kael' ? 'maelis' : 'kael';
    const s = createGame({ seed, mapId: this.map(), heroes: [hero, mate], owners: { [hero]: ME, [mate]: ME } });
    s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
    delete s.order;
    for (const u of Object.values(s.units)) if (u.side === 'enemy') { u.awake = true; u.maxHp = u.hp = 40; }
    s.units[mate]!.hp = 5;
    const u = s.units[hero]!;
    u.hp = Math.max(4, u.maxHp - 4);
    u.equipment = { ...u.equipment, weapon: this.weapon() };
    if (this.cls()) { u.cls = this.cls(); u.skills = this.abilities(); }
    if (stanceOf(this.weapon()) !== stanceOf(this.ownWeapon(hero))) delete u.equipment.offhand;
    return s;
  }
  private ownWeapon(h: HeroId) { const c = ABILITIES[HEROES[h]!.basic]!; return Object.keys(HELD).find((w) => ITEMS[w]?.classSkill === c.id) ?? createGame({ seed: 1, mapId: 'lab_flat', heroes: [h], owners: {} }).units[h]!.equipment.weapon!; }

  reset() {
    this.active.set([]);
    this.show(this.fresh());
    void this.board!.focusOn({ x: 5.5, y: 5 }, true, 7);
  }
  private show(s: GameState, events: GameEvent[] = []) { this.state = s; this.presenter.enqueue({ revision: s.revision, events, snapshot: redactState(s, { debug: true }) }); } // as a player gets it: nobody sees a trap that has not been found
  private async settled() { do await new Promise((r) => setTimeout(r, 30)); while (this.presenter.busy()); }

  setHero(h: HeroId) { this.cls.set(''); this.hero.set(h); this.weapon.set(this.ownWeapon(h)); this.inspect(''); this.reset(); }
  setWeapon(w: string) { this.weapon.set(w); this.inspect(''); this.reset(); }
  setMap(id: string) { this.map.set(id); this.build(); }
  clipOf(a: string) { return clipFor(this.hero(), stanceOf(this.weapon()), 'cast', a); }

  // ------------------------------------------------------------------ rules
  private readonly want: Record<Exclude<Outcome, 'any'>, (e: Extract<GameEvent, { type: 'attack' }>) => boolean> = {
    hit: (e) => e.breakdown.damage > 0 && !e.killed, miss: (e) => e.breakdown.miss, block: (e) => !e.breakdown.miss && e.breakdown.damage === 0 && e.breakdown.defense > 0, kill: (e) => e.killed,
  };

  /** What a card needs on the table before it can be played: marks, a bond, a stance, a step already taken, an ally at hand. */
  private lay(s: GameState, id: string) {
    const a = ABILITIES[id]!, u = s.units[this.hero()]!, mate = Object.values(s.units).find((x) => x.side === 'hero' && x !== u)!;
    const mark = (kind: Zone['kind'], x: number, y: number, radius = 0) => { s.zones = [...(s.zones ?? []), { id: `lab${s.zones?.length ?? 0}`, kind, by: u.id, x, y, radius, until: s.round + 1 }]; };
    if (a.targeting === 'ally' && a.range === 1) { mate.x = 5; mate.y = 6; }
    if (a.special === 'detect') for (const [i, [x, y]] of ([[8, 4], [6, 3]] as const).entries()) s.objects[`labtrap${i}`] = { id: `labtrap${i}`, kind: 'trap', x, y, state: 'armed', detected: false };
    switch (a.needs) {
      case 'moved': s.activeHeroId = u.id; u.usedThisActivation.push('moved'); break; // the start of a turn would wipe it
      case 'fury': s.activeHeroId = u.id; u.stance = 'fury'; break;
      case 'bond': u.bond = { to: mate.id, until: s.round + 1 }; break;
      case 'seals': mark('seal', 4, 4); mark('seal', 4, 6); break;
      case 'anchor': case 'servant': mark(a.needs, 4, 4); break;
      case 'gloom': case 'motif': mark(a.needs, u.x, u.y, 1); break;
    }
  }

  /** A passive or a reaction as the presenter gets it when the engine sets it off (specialization.spec.ts covers when it does). */
  private answer(id: string): { s: GameState; ev: GameEvent[] } {
    const before = this.fresh(), s = structuredClone(before), foe = /enemy|foe/.test(ABILITIES[id]!.window ?? '');
    this.show(before);
    s.revision++;
    const to = Object.values(s.units).find((x) => (x.side === 'enemy') === foe && x.id !== this.hero())!, ev: GameEvent[] = [{ type: 'answer', unitId: this.hero(), abilityId: id, targetId: to.id }];
    if (id === 'threshold_guide') { const from = { x: to.x, y: to.y }; to.x--; ev.push({ type: 'moved', unitId: to.id, path: [from, { x: to.x, y: to.y }], mode: 'walk' }); } // it is the ally who walks
    return { s, ev };
  }

  /** The first legal target of a card from where everyone stands, moving the guard back for ranged cards. */
  private refused = '';
  private aim(s: GameState, id: string): Target | null {
    const a = ABILITIES[id]!, u = s.units[this.hero()]!, map = getMap(s.mapId), foes = Object.values(s.units).filter((x) => x.side === 'enemy');
    if (a.targeting === 'enemy' && a.range > 2) { foes[0]!.x = 8; foes[1]!.x = 8; foes[1]!.y = 7; }
    const ok = (t: Target) => { try { validateAbility(s, map, u, a, t); return true; } catch (e) { this.refused = e instanceof Error ? e.message : ''; return false; } };
    if (a.targeting === 'self') return ok({}) ? {} : null;
    const picks: Target[] = a.targeting === 'cell' || a.targeting === 'area'
      ? [...(a.targeting === 'area' ? [{ cell: { x: foes[0]!.x, y: foes[0]!.y } }] : []), ...Array.from({ length: 49 }, (_, i) => ({ cell: { x: 2 + (i % 7), y: 8 - Math.floor(i / 7) } })).sort((p, q) => Math.hypot(p.cell.x - 7, p.cell.y - 4) - Math.hypot(q.cell.x - 7, q.cell.y - 4))]
      : Object.values(s.units).map((x) => ({ unitId: x.id }));
    return picks.find(ok) ?? null;
  }

  private run(id: string): { s: GameState; ev: GameEvent[] } | string {
    const hero = this.hero(), o = this.outcome(), attacks = ABILITIES[id]!.style !== 'support' && !!ABILITIES[id]!.dice?.length;
    if (ABILITIES[id]!.kind) return this.answer(id);
    let why = 'sin blanco legal';
    for (let k = 0; k < (o === 'any' || !attacks ? 1 : 300); k++) {
      const s = this.fresh(this.seed + k), u = s.units[hero]!;
      if (o === 'kill') for (const f of Object.values(s.units)) if (f.side === 'enemy') f.hp = 1;
      if (id === 'last_stitch') { const m = Object.values(s.units).find((x) => x.side === 'hero' && x !== u)!; m.x = 5; m.y = 6; m.hp = 0; m.downed = true; }
      if (id === 'reappear') { u.hidden = { x: u.x, y: u.y }; u.x = u.y = -99; }
      if (!abilitiesOf(u).includes(id)) { u.cls ||= Object.keys(CLASSES).find((c) => CLASSES[c]!.archetype === HEROES[hero]!.archetype && !CLASSES[c]!.hero); u.skills = [...(u.skills ?? []), id]; } // a card nobody holds today can still be looked at
      this.lay(s, id);
      const target = this.aim(s, id);
      if (!target) return `${why}: ${this.refused}`;
      const r = applyCommand(s, ME, { type: 'ability', heroId: hero, abilityId: id, target });
      if (!r.ok) { why = r.error ?? 'rechazado'; continue; }
      const first = r.events.find((e) => e.type === 'attack');
      if (o !== 'any' && attacks && !(first && this.want[o](first))) { why = 'no ha salido ese resultado en 300 semillas'; continue; }
      this.show(s);
      return { s: r.state, ev: r.events };
    }
    return why;
  }

  async cast(id: string): Promise<LabRow> {
    this.busy.set(true);
    this.inspect('');
    const row: LabRow = { hero: this.hero(), ability: id, expected: ABILITIES[id]!.kind === 'passive' ? '' : this.clipOf(id), played: [], events: [], ms: 0, error: '' };
    const onError = (e: ErrorEvent) => { row.error ||= e.message; }, original = console.error;
    window.addEventListener('error', onError);
    console.error = (...a: unknown[]) => { row.error ||= a.map(String).join(' ').slice(0, 200); original(...a); };
    try {
      const r = this.run(id);
      if (typeof r === 'string') { row.error = r; return row; }
      await this.settled(); // the table is laid before the card is played
      this.seen = []; this.figureEvents = [];
      const t0 = performance.now();
      this.show(r.s, r.ev);
      await this.settled();
      await this.until(() => !!CLIPS[this.playing()]?.loop, 3000);
      row.ms = Math.round(performance.now() - t0);
      row.played = [...this.seen]; row.events = [...new Set(this.figureEvents)];
      if (this.board!.miniature(this.hero())?.figure && row.expected && !turnsOf(row.expected).some((c) => row.played.includes(c))) row.error ||= `no se ha visto ${row.expected}`;
      return row;
    } finally {
      window.removeEventListener('error', onError); console.error = original;
      this.busy.set(false); this.seed++;
    }
  }
  /** A monster plays one of its cards by the rules: alone on the table with the heroes and with nothing else to choose from. */
  async foe(defId: string, id: string, x = 8): Promise<LabRow> {
    const row: LabRow = { hero: defId, ability: id, expected: '', played: [], events: [], ms: 0, error: 'no ha querido hacerlo en 40 semillas' }, def = UNIT_DEFS[defId]!, own = def.abilities;
    for (let k = 0; k < 40; k++) {
      const s = this.fresh(this.seed++); s.phase = 'enemies';
      for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; else u.hp = u.maxHp = 40;
      const ctx = { s, map: getMap(s.mapId), events: [] as GameEvent[], debug: false };
      if (!spawnAt(ctx, defId, 1, [{ x, y: 5 }, { x, y: 4 }])) { row.error = 'no cabe'; break; }
      const e = Object.values(s.units).find((u) => u.side === 'enemy')!, before = structuredClone(s);
      if (ABILITIES[id]!.special === 'enemy_heal' || ABILITIES[id]!.targeting === 'ally') { spawnAt(ctx, 'hollow_guard', 1, [{ x: x - 1, y: 6 }]); Object.values(s.units).find((u) => u.defId === 'hollow_guard')!.hp = 1; Object.assign(before, structuredClone(s)); }
      ctx.events.length = 0; def.abilities = [id];
      let after: ReturnType<typeof applyCommand> | undefined;
      try { activateEnemy(ctx, e); if (s.telegraphs.length) { s.phase = 'heroes'; for (const t of s.telegraphs) t.resolveRound = s.round; after = applyCommand(s, ME, { type: 'endRound' }); } } finally { def.abilities = own; } // what it has marked breaks on the next turn of the Hollow
      if (!ctx.events.some((v) => 'abilityId' in v && v.abilityId === id)) {
        const near = ABILITIES[id]!.targeting; if (k < 3 || near !== 'self' && near !== 'ally') continue;
        Object.assign(s, structuredClone(before)); ctx.events.length = 0; ctx.events.push({ type: 'abilityCast', unitId: e.id, abilityId: id, style: ABILITIES[id]!.style, ...(near === 'ally' ? { targetId: Object.values(s.units).find((u) => u.defId === 'hollow_guard')?.id ?? e.id } : {}) }); // it needs its rite or its gauge: the gesture and the spell are the same without them
      }
      const o = this.outcome(), first = ctx.events.find((v) => v.type === 'attack');
      if (o !== 'any' && first?.type === 'attack' && !this.want[o](first)) continue;
      row.error = ''; this.show(before); await this.settled(); await this.until(() => Object.keys(before.units).every((u) => { const m = this.board!.miniature(u); return !m || !!(m.figure || m.creature); }), 15_000); this.seen = []; // the figure itself, not what stands in while it loads
      s.revision++; this.show(s, ctx.events); if (after?.ok) this.show(after.state, after.events); await this.settled(); row.played = [...new Set(ctx.events.map((v) => v.type))];
      break;
    }
    return row;
  }
  private async until(done: () => boolean, ms: number) { const end = performance.now() + ms; while (!done() && performance.now() < end) await new Promise((r) => setTimeout(r, 30)); }

  private async command(cmd: GameCommand, want: (ev: GameEvent[]) => boolean = () => true) {
    this.busy.set(true);
    this.inspect('');
    let found = false;
    for (let k = 0; k < 2000 && !found; k++) { // a full block comes up about once in a hundred blows
      const s = structuredClone(this.state); s.rngState = this.seed++ * 7919;
      const r = applyCommand(s, ME, cmd);
      if (!r.ok) { this.note('rechazado: ' + r.error); found = true; break; }
      if (!want(r.events)) continue;
      this.show(r.state, r.events);
      await this.settled();
      found = true;
    }
    if (!found) this.note('no ha salido ese resultado');
    this.busy.set(false);
  }
  /** The guards' own turn, through the engine. */
  async struck() {
    this.reset(); await this.settled();
    const o = this.outcome();
    await this.command({ type: 'endRound' }, (ev) => { const a = ev.find((e) => e.type === 'attack' && e.targetId === this.hero()) as Extract<GameEvent, { type: 'attack' }> | undefined; return !!a && (o === 'any' || o === 'kill' || this.want[o](a)); });
  }
  async move(to: { x: number; y: number }) {
    if (this.busy()) return;
    const u = this.state.units[this.hero()]!;
    u.ap = 2; u.move = 0; u.fatigue = 0; u.activated = false; this.state.activeHeroId = null; this.state.phase = 'heroes';
    await this.command({ type: 'move', heroId: this.hero(), to });
  }
  async walk() {
    this.reset(); await this.settled();
    for (const to of this.map() === 'lab_rise' ? [{ x: 7, y: 4 }, { x: 10, y: 5 }, { x: 11, y: 3 }, { x: 7, y: 4 }] : [{ x: 7, y: 3 }, { x: 9, y: 5 }, { x: 5, y: 8 }, { x: 5, y: 5 }]) await this.move(to);
  }
  /** Presentation only: the events the engine would send, without its dice. */
  async fake(what: 'damage' | 'down' | 'rise') {
    this.busy.set(true);
    const s = structuredClone(this.state), u = s.units[this.hero()]!;
    s.revision++;
    u.hp = what === 'damage' ? Math.max(1, u.hp - 2) : what === 'down' ? 0 : 6; u.downed = what === 'down';
    this.show(s, [what === 'rise' ? { type: 'revived', unitId: u.id, byId: u.id, hpAfter: u.hp } : { type: 'damage', targetId: u.id, amount: 2, source: 'lab', hpAfter: u.hp, killed: false, downed: u.downed } as GameEvent]);
    await this.settled();
    this.busy.set(false);
  }
  status(id: StatusId) {
    const s = structuredClone(this.state), u = s.units[this.hero()]!, on = !u.statuses.some((x) => x.id === id);
    s.revision++;
    u.statuses = on ? [...u.statuses, { id, rounds: 2, value: 2 }] : u.statuses.filter((x) => x.id !== id);
    this.active.set(u.statuses.map((x) => x.id));
    this.show(s, [{ type: 'status', targetId: u.id, status: id, added: on, rounds: 2, value: 2 } as GameEvent]);
  }

  /** Every card of every hero through the engine and the presenter. `window.__lab.rows()` holds the table for the coverage matrix. */
  async playAll(heroes: readonly HeroId[] = ROSTER, speed = 2) {
    this.rows.set([]);
    const kept = this.speed();
    this.setSpeed(speed);
    for (const h of heroes) {
      this.setHero(h);
      await this.until(() => !!this.board!.miniature(h)?.figure, 15000);
      if (!this.board!.miniature(h)?.figure) { this.rows.update((r) => [...r, { hero: h, ability: '—', expected: '', played: [], events: [], ms: 0, error: 'la figura no ha cargado' }]); continue; }
      for (const a of this.abilities()) { const row = await this.cast(a); this.rows.update((r) => [...r, row]); }
    }
    this.setSpeed(kept);
    return this.rows();
  }

  /** The cards no starting sheet carries: class decks bought with XP, and those of found weapons. */
  async playDecks(speed = 2) {
    this.rows.set([]);
    const kept = this.speed(); this.setSpeed(speed);
    const sheets = new Set(ROSTER.flatMap((h) => HEROES[h]!.abilities)), weapon = (gear: string[]) => gear.find((g) => HELD[g]?.stance)!;
    const jobs = [...Object.values(CLASSES).map((k) => ({ cls: k.id, weapon: weapon(k.gear), heroes: k.hero ? [k.hero as HeroId] : ROSTER.filter((h) => HEROES[h]!.archetype === k.archetype) })),
      ...this.weapons.filter((w) => weaponCard(w)).map((w) => ({ cls: '', weapon: w, heroes: [...ROSTER] }))];
    for (const j of jobs) {
      const h = j.heroes.find((x) => stanceOf(this.ownWeapon(x)) === stanceOf(j.weapon)) ?? j.heroes[0]!;
      this.setHero(h); this.cls.set(j.cls); this.setWeapon(j.weapon);
      await this.until(() => !!this.board!.miniature(h)?.figure, 15000);
      for (const a of this.abilities().filter((x) => !sheets.has(x))) { const row = await this.cast(a); this.rows.update((r) => [...r, row]); }
    }
    this.setSpeed(kept); this.setHero(this.hero());
    return this.rows();
  }

  // ------------------------------------------------------------------ clip inspection
  inspect(name: string) {
    this.clip.set(name);
    const f = this.figure;
    if (f) f.scrub = name ? { clip: name, t: 0 } : null;
    this.paused.set(false); this.pace();
  }
  private get figure() { return this.board?.miniature(this.hero())?.figure; }
  seek(t: number) { if (!this.clip()) this.clip.set(this.playing()); const f = this.figure; if (f) f.scrub = { clip: this.clip(), t }; this.paused.set(true); this.pace(); }
  step(n: number) { if (this.figure?.scrub) this.seek(Math.min(this.length(), Math.max(0, this.at() + n / 30))); else { this.paused.set(true); this.pace(); if (n > 0) this.board!.nudge = n / 30; } }
  toggle() { this.paused.update((p) => !p); this.pace(); }
  replay() { if (this.figure?.scrub) { this.figure.scrub.t = 0; this.paused.set(false); this.pace(); } else { const c = this.playing(); if (c) void this.board!.play(this.hero(), 'select', 1, { clip: c }); } }
  setSpeed(s: number) { this.speed.set(s); this.pace(); }
  private pace() { if (this.board) this.board.timeScale = this.paused() ? 0 : this.speed(); }

  private note(text: string) { this.log.update((l) => [text, ...l].slice(0, 60)); }
  private watched?: unknown;
  private frame(elapsed: number) {
    const mini = this.board!.miniature(this.hero()), f = mini?.figure;
    this.frames.push(elapsed * 1000); if (this.frames.length > 240) this.frames.shift();
    if (this.frames.length % 30 === 0 || this.frames.length === 240 && Math.random() < .03) {
      const s = [...this.frames].sort((a, b) => a - b), i = this.board!.renderer.info.render;
      this.perf.set(`${this.board!.fps} FPS · mediana ${s[s.length >> 1]!.toFixed(1)} ms · p95 ${s[Math.floor(s.length * .95)]!.toFixed(1)} ms · ${i.calls} llamadas · ${i.triangles.toLocaleString('es')} triángulos`);
    }
    if (!mini || !f) return;
    if (this.watched !== mini) {
      this.watched = mini;
      const board = mini.onEvent;
      mini.onEvent = (e: FigureEvent) => { board?.(e); this.figureEvents.push(e.type); this.note(`${f.state} · ${e.type === 'step' ? 'paso' : 'estela'}`); };
      this.draw();
    }
    if (f.scrub && !this.paused()) f.scrub.t = (f.scrub.t + elapsed * this.speed()) % (CLIPS[f.scrub.clip]?.dur ?? 1);
    if (f.state !== this.playing()) { this.playing.set(f.state); this.seen.push(f.state); this.note(f.state); }
    this.at.set(f.scrub?.t ?? f.clock);
    for (const h of this.helpers.children) (h.userData['follow'] as (() => void) | undefined)?.();
  }

  see(id: string) { this.shown.update((s) => ({ ...s, [id]: !s[id] })); this.draw(); }
  /** Skeleton, cell and volume, and the bones that carry weapons and effects. */
  private draw() {
    this.helpers.clear();
    const mini = this.board?.miniature(this.hero()), f = mini?.figure, s = this.shown();
    if (!mini || !f) return;
    if (s['skeleton']) { const h = new THREE.SkeletonHelper(f.root); (h.material as THREE.LineBasicMaterial).depthTest = false; h.renderOrder = 20; this.helpers.add(h); }
    if (s['hitbox']) for (const [w, h, color] of [[1, .02, 0xffd27a], [.82, mini.height, 0x7fb4e8]] as const) {
      const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, w)), new THREE.LineBasicMaterial({ color, depthTest: false }));
      box.renderOrder = 20; box.userData['follow'] = () => box.position.copy(mini.root.position).setY(mini.root.position.y + h / 2);
      this.helpers.add(box);
    }
    if (s['sockets']) for (const name of ['WeaponR', 'WeaponL', 'HandR', 'Chest', 'Pelvis', 'Nock', 'Arrow']) {
      const bone = f.root.getObjectByName(name), axes = new THREE.AxesHelper(.16);
      if (!bone) { this.note('falta el hueso ' + name); continue; }
      (axes.material as THREE.LineBasicMaterial).depthTest = false; axes.renderOrder = 21;
      axes.userData['follow'] = () => { bone.getWorldPosition(axes.position); bone.getWorldQuaternion(axes.quaternion); };
      this.helpers.add(axes);
    }
  }
}
