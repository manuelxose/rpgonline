/**
 * Development-only dice laboratory (/dev/dice-lab, docs/dados/README.md): every face of the catalogue in 2D and 3D, pools thrown
 * with the real rules and a seed, exact odds against a simulation, and a game with the experimental dice in its own save slot.
 * Kept out of production by the AOTH_DEV-guarded import in app.ts. Forcing a face here only draws it: no rule or room ever sees it.
 */
import { AfterViewInit, Component, ElementRef, OnDestroy, computed, inject, input, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ALL_DICE, DICE_PROFILES, DIE_TYPES, HERO_IDS, REFERENCE_DIE_TYPES, applyCommand, attackOdds, countSymbols, createEpicGame, expectedSymbols, faceOf,
  randomInt, rollDice, spendEmbers, stretch, validateDice,
  type DiceProfileId, type DieId, type DieRoll, type DieSymbol, type EmberCard, type GameEvent,
} from '@aoth/game-core';
import { SessionService, localOwners } from '../core/session';
import { FACE_NORMALS, FACE_TOPS, sideOf } from '../render/dice-orient';
import { loadDieModel, type DieModel } from '../render/dice-models';
import { DiceTray, dieGeometry, dieMaterials, type TrayRoll } from '../render/dice-tray';
import { DieComponent, dieName, faceText } from './die';

export const LAB_SLOT = 'aoth.diceLab.v1';
const LIGHTS = {
  studio: { name: 'Estudio', key: 0xffffff, keyPower: 1.7, fill: 0xdfe8ff, fillPower: .7, env: .55 },
  torch: { name: 'Antorcha', key: 0xff9a4a, keyPower: 4.2, fill: 0x3a4a6a, fillPower: .6, env: .22 },
  shadow: { name: 'Sombra fría', key: 0x7fa4d8, keyPower: 1.5, fill: 0x2a3650, fillPower: .8, env: .16 },
} as const;
type Look = keyof typeof LIGHTS;

@Component({
  selector: 'aoth-dice-lab',
  imports: [DieComponent],
  template: `
  <header>
    <h1>Laboratorio de dados</h1>
    <label>Reglas <select data-testid="dl-profile" (change)="setProfile($any($event.target).value)">@for (p of profiles; track p.id) { <option [value]="p.id" [selected]="p.id === profile()">{{ p.name }} · {{ p.id }}</option> }</select></label>
    <span data-testid="dl-valid" [class.bad]="problems.length">{{ problems.length ? problems.join(' · ') : 'Catálogo válido: ' + shown().length + ' dados, ' + shown().length * 6 + ' caras' }}</span>
    <button (click)="play()" data-testid="dl-play">Jugar una partida con estas reglas</button>
    <small>Usa su propia ranura; no toca tu partida guardada.</small>
  </header>

  <section class="faces">
    <div class="sheet">
      <canvas #sheet data-testid="dl-sheet" aria-label="Todas las caras en 3D"></canvas>
      <p class="row">@for (l of looks; track l) { <button [class.on]="look() === l" (click)="setLook(l)" [attr.data-testid]="'dl-light-' + l">{{ lights[l].name }}</button> }
        <span data-testid="dl-models">{{ models() }}</span></p>
    </div>
    <table data-testid="dl-faces">
      <tr><th>Dado</th>@for (n of [1, 2, 3, 4, 5, 6]; track n) { <th>0{{ n }}</th> }<th>Media por tirada</th></tr>
      @for (d of shown(); track d) {
        <tr><th>{{ dieName(d) }}<small>{{ all[d].kind }}@if (all[d].pieces; as n) { · {{ n }} en la muestra }</small></th>
          @for (f of all[d].faces; track f.id) {
            <td><button class="face" (click)="force(d, $index)" [title]="f.id + ': ' + faceText(d, $index) + '. Forzar en la bandeja'" [attr.data-testid]="'dl-face-' + f.id"><aoth-die [die]="d" [face]="$index" [size]="44" /></button><small>{{ f.id }}</small></td>
          }
          <td class="mono">{{ means(d) }}</td></tr>
      }
    </table>
  </section>

  <section class="throw">
    <div class="stage"><canvas #trayCanvas aria-label="Bandeja de dados"></canvas></div>
    <div class="controls">
      <h2>Reserva</h2>
      @for (side of sides; track side.id) {
        <p class="row"><b>{{ side.name }}</b>@for (d of diceFor(side.id); track d) {
          <span class="count"><button (click)="add(side.id, d, -1)" [disabled]="!count(side.id, d)" [attr.aria-label]="'Quitar ' + dieName(d)">−</button>{{ d }} {{ count(side.id, d) }}<button (click)="add(side.id, d, 1)" [attr.data-testid]="'dl-add-' + d" [attr.aria-label]="'Añadir ' + dieName(d)">+</button></span> }</p>
      }
      <p class="row">
        <label>Semilla <input type="number" [value]="seed()" (change)="seed.set(+$any($event.target).value)" data-testid="dl-seed" /></label>
        <label>Alcance <input type="number" min="0" max="9" [value]="need()" (change)="need.set(+$any($event.target).value)" /></label>
        <label>Vida <input type="number" min="1" max="40" [value]="hp()" (change)="hp.set(+$any($event.target).value)" /></label>
        <label>Perforación <input type="number" min="0" max="5" [value]="pierce()" (change)="pierce.set(+$any($event.target).value)" /></label>
        <label>✦ da <select (change)="emberId.set($any($event.target).value)">@for (e of embers; track e.id) { <option [value]="e.id">{{ e.name }}</option> }</select></label>
      </p>
      <p class="row">
        <button (click)="roll()" data-testid="dl-roll">Tirar</button>
        <button (click)="roll(true)" [disabled]="!last()" data-testid="dl-reroll">Repetir el primer dado</button>
        <button (click)="tray?.clear(); tray?.render()">Cancelar</button>
        <label>Velocidad <select data-testid="dl-speed" (change)="speed.set(+$any($event.target).value)"><option value="1">Normal</option><option value="2.5">Rápida</option><option value="0">Sin animación</option></select></label>
        <button [class.on]="flat()" (click)="setFlat(!flat())" data-testid="dl-flat">Vista 2D</button>
        <button (click)="loseGl()" data-testid="dl-lose">{{ lost() ? 'Recuperar WebGL' : 'Perder WebGL' }}</button>
      </p>
      @if (last(); as r) {
        <div data-testid="dl-result" [attr.data-ids]="r.ids">
          <p class="row">@for (d of r.attack; track $index) { <aoth-die [die]="d.die" [face]="d.face" /> } <span>contra</span> @for (d of r.defense; track $index) { <aoth-die [die]="d.die" [face]="d.face" /> }</p>
          <p>{{ r.text }}</p>
        </div>
      }
      <h2>Probabilidad exacta</h2>
      <p class="mono" data-testid="dl-odds">{{ oddsText() }}</p>
      <p class="row"><button (click)="simulate()" data-testid="dl-sim">Simular {{ TRIES.toLocaleString('es') }} tiradas</button><button (click)="download()" [disabled]="!sim()" data-testid="dl-export">Exportar JSON</button></p>
      @if (sim(); as s) { <p class="mono" data-testid="dl-simulated">{{ s.text }}</p> }
      <h2>Ataque con el motor real</h2>
      <p class="row"><button (click)="engine()" data-testid="dl-engine">Kael ataca al guardián</button></p>
      <ol class="mono" data-testid="dl-events">@for (e of events(); track $index) { <li>{{ e }}</li> }</ol>
    </div>
  </section>`,
  styles: [`
  :host { position: fixed; inset: 0; overflow: auto; background: #0d0b0e; color: #e8dcc4; font: 14px/1.4 var(--sans); padding: 14px 18px; display: grid; gap: 14px; align-content: start; }
  header, .row { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; } h1 { font-size: 20px; margin: 0; } h2 { font-size: 14px; margin: 14px 0 4px; color: var(--gold); } p { margin: 6px 0; } small { color: #a99a82; display: block; font-size: 11px; font-weight: 400; }
  .faces { display: grid; grid-template-columns: minmax(420px, 1fr) minmax(560px, 1fr); gap: 16px; align-items: start; } .sheet canvas { width: 100%; aspect-ratio: 6.4 / 7.2; display: block; background: #17141a; border-radius: 6px; }
  table { border-collapse: collapse; } th, td { padding: 4px 6px; text-align: center; border-bottom: 1px solid #332a26; } th:first-child { text-align: left; } td.mono { text-align: left; }
  button, select, input { font: inherit; color: inherit; background: #241a15; border: 1px solid #57432c; border-radius: 3px; padding: 4px 8px; } button:disabled { opacity: .4; } button.on { background: #6e1f2a; } input { width: 74px; } label { display: inline-flex; gap: 6px; align-items: center; }
  .face { padding: 2px; line-height: 0; background: none; border-color: transparent; } .face:hover, .face:focus-visible { border-color: var(--gold); } .count { display: inline-flex; gap: 6px; align-items: center; } .count button { padding: 0 7px; }
  .throw { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; } .stage { position: relative; height: 460px; background: #17141a; border-radius: 6px; } .stage canvas { width: 100%; height: 100%; display: block; }
  .mono { font: 12px/1.5 ui-monospace, Consolas, monospace; white-space: pre-wrap; } .bad { color: #ff9a8a; }`],
})
export class DiceLab implements AfterViewInit, OnDestroy {
  private session = inject(SessionService);
  readonly go = input<(screen: 'game') => void>();
  readonly TRIES = 60_000;
  readonly all = ALL_DICE;
  readonly problems = validateDice();
  readonly profiles = (Object.keys(DICE_PROFILES) as DiceProfileId[]).map((id) => ({ id, name: DICE_PROFILES[id].name }));
  readonly profile = signal<DiceProfileId>('reference-2026-12-22');
  readonly shown = computed<DieId[]>(() => (this.profile() === 'ashes-1' ? DIE_TYPES : REFERENCE_DIE_TYPES));
  readonly sides = [{ id: 'attack', name: 'Ataque' }, { id: 'defense', name: 'Defensa' }] as const;
  readonly embers: { id: string; name: string; card: EmberCard }[] = [
    { id: 'damage', name: '+1 daño', card: { ember: { damage: 1 } } }, { id: 'both', name: '+1 daño y perforar 1', card: { ember: { damage: 1, pierce: 1 } } },
    { id: 'range', name: '+2 alcance', card: { ember: { range: 2 } } }, { id: 'none', name: 'nada', card: {} },
  ];
  readonly emberId = signal('damage');
  readonly pool = signal<Record<'attack' | 'defense', DieId[]>>({ attack: ['azul', 'rojo', 'amarillo'], defense: ['gris'] });
  readonly seed = signal(7);
  readonly need = signal(0);
  readonly hp = signal(4);
  readonly pierce = signal(0);
  readonly speed = signal(1);
  readonly flat = signal(false);
  readonly lost = signal(false);
  readonly look = signal<Look>('studio');
  readonly looks = Object.keys(LIGHTS) as Look[];
  readonly lights = LIGHTS;
  readonly models = signal('');
  readonly last = signal<{ attack: DieRoll[]; defense: DieRoll[]; ids: string; text: string } | null>(null);
  readonly sim = signal<{ text: string; data: unknown } | null>(null);
  readonly events = signal<string[]>([]);
  readonly dieName = dieName;
  readonly faceText = faceText;

  private sheet = viewChild.required<ElementRef<HTMLCanvasElement>>('sheet');
  private trayCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('trayCanvas');
  tray?: DiceTray;
  private view?: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera; dice: THREE.Group; key: THREE.DirectionalLight; fill: THREE.DirectionalLight };

  ngAfterViewInit() {
    this.tray = new DiceTray(this.trayCanvas().nativeElement, true);
    try { this.buildSheet(); } catch (e) { queueMicrotask(() => this.models.set('Sin WebGL: solo la tabla 2D')); console.warn(e); }
    void this.showSheet();
    (window as unknown as { __diceLab?: DiceLab }).__diceLab = this;
  }
  ngOnDestroy() { this.tray?.dispose(); this.view?.scene.environment?.dispose(); this.view?.renderer.dispose(); }

  // ------------------------------------------------------------------ catalogue
  means(d: DieId) { const m = expectedSymbols(d); return (Object.keys(m) as DieSymbol[]).filter((k) => m[k]).map((k) => `${{ damage: '♥', ember: '✦', range: '→', shield: '▲', miss: '✕' }[k]} ${m[k].toFixed(2)}`).join('  '); }
  setProfile(p: DiceProfileId) {
    this.profile.set(p);
    this.pool.set(p === 'ashes-1' ? { attack: ['ivory', 'crimson', 'amber'], defense: ['steel'] } : { attack: ['azul', 'rojo', 'amarillo'], defense: ['gris'] });
    this.last.set(null); this.sim.set(null);
    void this.showSheet();
  }
  setLook(l: Look) { this.look.set(l); this.drawSheet(); }

  private buildSheet() {
    const renderer = new THREE.WebGLRenderer({ canvas: this.sheet().nativeElement, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    pmrem.dispose();
    const key = new THREE.DirectionalLight(), fill = new THREE.DirectionalLight(), dice = new THREE.Group();
    key.position.set(-3, 5, 6); fill.position.set(5, -1, 4);
    scene.add(key, fill, dice);
    this.view = { renderer, scene, key, fill, dice, camera: new THREE.OrthographicCamera(-3.2, 3.2, 3.6, -3.6, .1, 20) };
    this.view.camera.position.z = 8;
    this.sheet().nativeElement.addEventListener('webglcontextrestored', () => this.drawSheet());
  }
  /** Every face of every die turned to the camera with its picture upright, through the same tables the game uses. */
  private async showSheet() {
    const v = this.view, dice = this.shown();
    if (!v) return;
    const models = new Map<DieId, DieModel | null>(await Promise.all(dice.map(async (d) => [d, await loadDieModel(d, v.renderer)] as const)));
    if (this.shown() !== dice) return;
    v.dice.clear();
    const geo = dieGeometry(), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(.13, -.2, 0));
    dice.forEach((d, row) => ALL_DICE[d].faces.forEach((_, i) => {
      const m = models.get(d), mesh = new THREE.Mesh(m?.geometry ?? geo, m?.materials ?? dieMaterials(d)), side = sideOf(d, i);
      const n = FACE_NORMALS[side]!, up = FACE_TOPS[side]!, right = new THREE.Vector3().crossVectors(up, n);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n).transpose()).premultiply(tilt); // that side looks at +Z, its top at +Y
      mesh.position.set((i - 2.5) * 1.02, ((dice.length - 1) / 2 - row) * 1.0, 0);
      mesh.scale.setScalar(1.28);
      v.dice.add(mesh);
    }));
    const with3d = [...models.values()].filter(Boolean).length;
    this.models.set(with3d ? `${with3d} de ${dice.length} dados modelados en Blender` : 'Dados pintados por el cliente (sin modelo)');
    this.drawSheet();
  }
  private drawSheet() {
    const v = this.view;
    if (!v) return;
    const l = LIGHTS[this.look()], r = this.sheet().nativeElement.getBoundingClientRect();
    v.key.color.setHex(l.key); v.key.intensity = l.keyPower; v.fill.color.setHex(l.fill); v.fill.intensity = l.fillPower; v.scene.environmentIntensity = l.env;
    v.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    v.renderer.setSize(r.width, r.height, false);
    v.renderer.render(v.scene, v.camera);
  }

  // ------------------------------------------------------------------ pool
  diceFor(side: 'attack' | 'defense') { return this.shown().filter((d) => (ALL_DICE[d].kind === 'defense') === (side === 'defense')); }
  count(side: 'attack' | 'defense', d: DieId) { return this.pool()[side].filter((x) => x === d).length; }
  add(side: 'attack' | 'defense', d: DieId, n: 1 | -1) {
    this.pool.update((p) => { const list = [...p[side]]; if (n > 0) list.push(d); else list.splice(list.lastIndexOf(d), 1); return { ...p, [side]: list }; });
    this.sim.set(null);
  }
  private card(): EmberCard { return { ...this.embers.find((e) => e.id === this.emberId())!.card, pierce: this.pierce() }; }
  /** The attack as REGLAMENTO §7.2 reads it, from faces already thrown. */
  private resolve(attack: DieRoll[], defense: DieRoll[]) {
    const c = countSymbols(attack), card = this.card(), far = stretch(card.ember, c, this.need()), short = !c.miss && c.range + far < this.need();
    const fx = spendEmbers(card, c.miss || short ? 0 : c.ember - (far ? 1 : 0)), guard = c.miss || short ? 0 : countSymbols(defense).shield;
    const harm = c.miss || short ? 0 : Math.max(0, c.damage + fx.damage - Math.max(0, guard - this.pierce() - fx.pierce));
    return { c, far, short, fx, guard, harm };
  }

  async roll(again = false) {
    const p = this.pool(), rng = { rngState: this.seed() };
    let attack: DieRoll[], defense: DieRoll[], rerolls: TrayRoll['rerolls'];
    const prev = this.last();
    if (again && prev?.attack.length) { // one die flies again, with the next number of the seed; the others stay
      const from = prev.attack[0]!, to = randomInt(rng, 6);
      attack = [{ ...from, face: to }, ...prev.attack.slice(1)]; defense = prev.defense;
      rerolls = [{ index: 0, from: from.face, to, by: 'second_reading' }];
    } else { attack = rollDice(rng, p.attack); defense = rollDice(rng, p.defense); }
    this.seed.set(rng.rngState);
    const { c, far, short, fx, guard, harm } = this.resolve(attack, defense);
    const text = c.miss ? '✕ Fallo: no hay daño.' : short ? `No alcanza: ${c.range} de ${this.need()}.`
      : `♥ ${c.damage}${fx.damage ? ` + ${fx.damage} por ✦` : ''}, ▲ ${guard}${this.pierce() + fx.pierce ? ` − ${this.pierce() + fx.pierce} perforados` : ''}, alcance ${c.range + far}${c.ember ? `, ✦ ${c.ember}` : ''}. Daño ${harm}${harm ? '' : guard ? ': la defensa lo para' : ': las caras no daban ♥'}.`;
    this.last.set({ attack, defense, ids: [...attack, ...defense].map((r) => faceOf(r).id).join(' '), text });
    await this.tray!.roll([{ rolls: attack, group: 'attack', rerolls }, { rolls: defense, group: 'defense' }], this.speed());
  }
  /** Draws one chosen face in the tray. */
  force(die: DieId, face: number) { void this.tray!.roll([{ rolls: [{ die, face }], group: ALL_DICE[die].kind === 'defense' ? 'defense' : 'attack' }], this.speed()); }
  setFlat(on: boolean) { this.flat.set(on); this.tray!.forceFlat = on; }
  loseGl() {
    const gl = this.tray?.renderer?.getContext(), ext = (this.ext ??= gl?.getExtension('WEBGL_lose_context') ?? null);
    if (this.lost()) ext?.restoreContext(); else ext?.loseContext();
    this.lost.update((v) => !v);
  }
  private ext: WEBGL_lose_context | null = null;

  // ------------------------------------------------------------------ odds
  private odds() { const p = this.pool(); return attackOdds(p.attack, p.defense, { need: this.need(), hp: this.hp(), card: this.card() }); }
  readonly oddsText = computed(() => { const o = this.odds(); return line(o); });
  simulate() {
    const p = this.pool(), rng = { rngState: this.seed() }, n = this.TRIES, sum = { miss: 0, short: 0, harm: 0, kill: 0 };
    for (let i = 0; i < n; i++) {
      const a = rollDice(rng, p.attack), r = this.resolve(a, rollDice(rng, p.defense));
      if (r.c.miss) sum.miss++; else if (r.short) sum.short++;
      sum.harm += r.harm; if (r.harm >= this.hp()) sum.kill++;
    }
    const got = { miss: sum.miss / n, short: sum.short / n, harm: sum.harm / n, kill: sum.kill / n };
    this.sim.set({ text: line(got), data: { profile: this.profile(), pool: p, seed: this.seed(), throws: n, need: this.need(), hp: this.hp(), card: this.card(), exact: this.odds(), simulated: got } });
  }
  download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(this.sim()!.data, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `dados-${this.profile()}-${this.seed()}.json` }).click();
    URL.revokeObjectURL(url);
  }

  // ------------------------------------------------------------------ the game itself
  private game() { return createEpicGame('basic', { seed: this.seed(), owners: localOwners(HERO_IDS), mapId: 'crypt_of_ashes', dice: this.profile() }); }
  play() { this.session.playLocal(this.game(), LAB_SLOT); this.go()?.('game'); }
  engine() {
    const s = this.game(), k = s.units['kael']!, foe = s.units['e1_hollow_guard']!;
    s.phase = 'heroes'; foe.x = k.x; foe.y = k.y - 1; foe.awake = true;
    const r = applyCommand(s, 'local', { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: foe.id } });
    if (!r.ok) { this.events.set([`rechazado: ${r.error}`]); return; }
    this.events.set(r.events.map((e: GameEvent) => (e.type === 'attack' ? `attack ${[...e.breakdown.attackDice, ...e.breakdown.defenseDice].map((d) => faceOf(d).id).join(' ')} → daño ${e.breakdown.damage}, reglas ${e.breakdown.profile}` : e.type)));
    const hit = r.events.find((e) => e.type === 'attack');
    if (hit?.type === 'attack') void this.tray!.roll([{ rolls: hit.breakdown.attackDice, group: 'attack', rerolls: hit.breakdown.rerolls }, { rolls: hit.breakdown.defenseDice, group: 'defense' }], this.speed());
    this.seed.update((n) => n + 1);
  }
}
const line = (o: { miss: number; short: number; harm: number; kill: number }) => `✕ ${(o.miss * 100).toFixed(2)} %   no llega ${(o.short * 100).toFixed(2)} %   daño medio ${o.harm.toFixed(3)}   remata ${(o.kill * 100).toFixed(2)} %`;
