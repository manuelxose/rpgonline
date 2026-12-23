/**
 * Development-only art studio (/dev/art-studio). Uses the game's own renderers and assets:
 * createMiniature, the floor atlases and the per-dungeon light moods. Excluded from production
 * by the AOTH_DEV-guarded dynamic import in app.ts.
 */
import { AfterViewInit, Component, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Miniature, MiniatureKind, OneShotAnim, Prop, PropKind } from '../render/art/contracts';
import { createProp } from '../render/art/props';
import { createMiniature } from '../render/art/miniatures';
import { BESTIARY, beastOf, type Beast } from '../render/art/bestiary';
import { masonry, STONE_FAMILIES, tilePreview } from '../render/art/stone';
import { BoardRenderer, MOODS } from '../render/board';
import { graphicsPreset } from '../core/settings';
import { dieGeometry, dieMaterials, DiceTray } from '../render/dice-tray';
import { relabelRotation } from '../render/dice-orient';
import { Effects } from '../render/effects';
import { ABILITIES, ENEMIES, createGame, CRYPT_MAP, FORGES_MAP, SANCTUM_MAP, DICE, type DieType } from '@aoth/game-core';
import { inspectScene, saveFile } from './studio-report';

const KINDS: MiniatureKind[] = ['kael', 'sylra', 'eldric', 'maelis', 'silvia', 'grave_archer', 'goblin_archer', 'barghest', 'splig',
  ...Object.entries(BESTIARY as Record<string, Beast>).flatMap(([id, b]) => (b.captain ? [id, `${id}_captain`] : [id])) as MiniatureKind[]];
/** White key, soft fill: shows the figure as it is, with nothing to hide behind. */
const NEUTRAL: (typeof MOODS)[string] = { ...MOODS[CRYPT_MAP.id]!, void: 0x8a8c90, sky: 0xffffff, ground: 0xb0aca6, hemi: 1.5, moon: 0xffffff, moonI: 1.6, warm: 0xffffff, warmI: 1.4 };
const ANIMS: OneShotAnim[] = ['select', 'melee', 'heavy', 'critical', 'ranged', 'cast', 'heal', 'block', 'dodge', 'hit', 'stagger', 'knockback', 'interact', 'door', 'chest', 'lever', 'potion', 'victory', 'roar', 'phase', 'entrance', 'death', 'revive'];
const PROPS: PropKind[] = ['door', 'iron_gate', 'chest', 'trapped_chest', 'sarcophagus', 'statue', 'pillar', 'brazier', 'barrel', 'throne', 'shrine', 'seal', 'lever', 'rubble', 'candles', 'bones', 'stairs', 'wall_torch', 'rune_floor', 'broken_pillar', 'loot_bag'];
const PROP_STATES = ['closed', 'open', 'searched', 'broken', 'ready', 'used', 'inactive', 'active', 'idle', 'pulled', 'intact', 'present', 'taken'];
const SECTIONS = { characters:'Personajes', tiles:'Losetas', props:'Objetos', rooms:'Salas', dice:'Dados', effects:'Efectos' };
type Section = keyof typeof SECTIONS;
type Family = typeof STONE_FAMILIES[number];
type Frame = 'full' | 'face' | 'back' | 'table' | 'weapon';
const query = new URLSearchParams(location.search);

@Component({
  selector: 'aoth-art-studio',
  host: { class: 'studio' },
  template: `
    <main>
      <canvas #view class="studio-view"></canvas>
      <div #viewport class="viewport" [hidden]="section() !== 'rooms' && !tray"></div>
      <div class="caption"><strong>{{ title() }}</strong><br>
        {{ section()==='rooms' ? 'Q y E para girar · rueda para zoom · botón central para desplazar' : tray ? 'Resultado de prueba local' : 'Arrastra para girar · rueda para zoom · botón derecho para desplazar' }}
      </div>
    </main>
    <aside class="studio-panel">
      <h1>Estudio de arte</h1>
      <nav class="tabs">
        @for (s of sections; track s) {
          <button [class.on]="section()===s" (click)="show(s)">{{ labels[s] }}</button>
        }
      </nav>
      @if (section()==='rooms') {
        <label>Mazmorra <select (change)="setDungeon(+$any($event.target).value)">
          @for(d of maps; track d.id){ <option [value]="$index" [selected]="d.id===dungeon.id">{{ d.name }}</option> }
        </select></label>
        <label>Sala <select (change)="room=+$any($event.target).value; focusRoom()">
          @for(r of dungeon.areas; track r.id){ <option [value]="$index" [selected]="room===$index">{{ r.name }}</option> }
        </select></label>
        <div class="row">
          @for (flag of flags; track flag) {
            <button [class.on]="settings[flag]" (click)="toggle(flag)">{{ options[flag] }}</button>
          }
        </div>
      }
      @if (section()!=='dice' || !tray) {
      <label>Iluminación
        <select (change)="setMood($any($event.target).value)">
          @for (m of maps; track m.id) { <option [value]="m.id" [selected]="mood===m.id">{{ m.name }}</option> }
          <option value="neutral" [selected]="mood==='neutral'">Luz neutra</option>
        </select>
      </label>
      }
      @if (section()==='characters' || section()==='effects') {
        <label>Velocidad {{ speed() }}×
          <input type="range" min="0" max="2" step="0.1" [value]="speed()" (input)="speed.set(+$any($event.target).value)">
        </label>
        <button [class.on]="paused()" (click)="paused.set(!paused())">{{ paused() ? 'Reanudar' : 'Pausa' }}</button>
      }
      @if (section() === 'characters') {
        <label>Figura
          <select (change)="setKind($any($event.target).value)">
            @for (k of kinds; track k) { <option [value]="k" [selected]="k === kind()">{{ nameOf(k) }}</option> }
          </select>
        </label>
        @if (beastSheet(); as b) { <p>{{ b }}</p> }
        <div class="row">
          @for (l of locos; track l) { <button [class.on]="loco() === l" (click)="setLoco(l)">{{ l }}</button> }
        </div>
        <div class="row">
          <button [class.on]="classic" (click)="classic=!classic; setKind(kind())">Clásica</button>
          <button [class.on]="bones" (click)="toggleSkeleton()">Esqueleto</button>
          <button (click)="frame3('weapon')">Arma</button>
          <button [class.on]="disarmed" (click)="toggleWeapons()">Desarmar</button>
        </div>
        <div class="grid">
          @for (a of anims; track a) { <button (click)="play(a)">{{ a }}</button> }
        </div>
        <div class="row">
          <button (click)="frame3('full')">Cuerpo</button>
          <button (click)="frame3('face')">Rostro</button>
          <button (click)="frame3('back')">Espalda</button>
          <button (click)="frame3('table')">Mesa</button>
        </div>
        <div class="row">
          <button [class.on]="wire()" (click)="toggleWire()">Malla</button>
          <button [class.on]="spin()" (click)="spin.set(!spin())">Girar</button>
          <button (click)="mini?.setDowned(true)">Caído</button>
          <button (click)="setKind(kind())">En pie</button>
        </div>
      } @else if (section() === 'props') {
        <label>Objeto
          <select (change)="setProp($any($event.target).value)">
            @for (p of propKinds; track p) { <option [value]="p" [selected]="p === propKind()">{{ p }}</option> }
          </select>
        </label>
        <label>Familia
          <select (change)="family.set($any($event.target).value); setProp(propKind())">
            @for (f of families; track f) { <option [value]="f" [selected]="f === family()">{{ f }}</option> }
          </select>
        </label>
        <div class="row">
          @for (s of propStates; track s) { <button (click)="prop?.setState(s, true)">{{ s }}</button> }
        </div>
        <p>Entre dos muros de su familia, como en el tablero.</p>
      } @else if (section()==='tiles') {
        <label>Familia
          <select (change)="setFamily($any($event.target).value)">
            @for (f of families; track f) { <option [value]="f" [selected]="family()===f">{{ f }}</option> }
          </select>
        </label>
        <label>Terreno contiguo <select (change)="adjacent=$any($event.target).value;setFamily(family())">
          <option value="">Mismo material</option>
          @for (f of families; track f) { <option [value]="f" [selected]="adjacent===f">{{ f }}</option> }
        </select></label>
        <label>Mapa del suelo <select (change)="channel=$any($event.target).value;setFamily(family())">
          @for (c of channels; track c) { <option [value]="c" [selected]="channel===c">{{ c }}</option> }
        </select></label>
        <button (click)="turn=turn+1;setFamily(family())">Girar losetas 90°</button>
        <p>16 variantes del atlas y un tramo de muro.</p>
      } @else if(section()==='dice') {
        <label>Dado <select (change)="die=$any($event.target).value; showDie()">
          @for (d of dice; track d) { <option [value]="d" [selected]="die===d">{{ diceDefs[d].name }}</option> }
        </select></label>
        <div class="row">
          @for (f of diceDefs[die].faces; track $index) {
            <button [class.on]="face===$index" (click)="face=$index; showDie()">{{ $index+1 }}</button>
          }
        </div>
        <button (click)="roll()" [disabled]="rolling">Lanzar en bandeja · cara {{ face+1 }}</button>
        <button (click)="showDie()">Examinar dado</button>
      } @else if(section()==='effects') {
        <label>Acción <select (change)="effectId=$any($event.target).value; trigger()">
          @for (e of effects; track e) { <option [value]="e" [selected]="effectId===e">{{ abilities[e]?.name || e }}</option> }
        </select></label>
        <button (click)="trigger()">Reproducir efecto</button>
      }
      <div class="row">
        <button (click)="capture()">Capturar PNG</button>
        <button (click)="report()">Informe JSON</button>
        @if (section()==='characters') {
          <button (click)="sheet('angles')">Ángulos</button>
          <button (click)="sheet('clips')">Animaciones</button>
          <button (click)="sheet('versions')">Comparar</button>
        }
      </div>
      <p role="status">{{ notice() }}</p>
      <pre class="stats">{{ stats() }}</pre>
    </aside>
  `,
  styles: [`
    :host { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0,1fr) clamp(280px,23vw,360px); background: #0c0908; color: #e8dcc0; font: 14px 'Alegreya Sans', sans-serif; }
    main {position:relative;overflow:hidden}
    .viewport {position:absolute;inset:0;background:#100e10}
    .caption {position:absolute;left:2%;bottom:3%;padding:12px 18px;pointer-events:none;background:#100c0ad9;border-left:2px solid #d5ab64;line-height:1.55}
    .caption strong {font:600 19px Cinzel,serif;color:#f8dfae}
    .studio-view { width: 100%; height: 100%; display: block; }
    .studio-panel { overflow: auto; padding: 12px; border-left: 1px solid #4a3a28; background: #15100d; display: flex; flex-direction: column; gap: 10px; }
    h1 { font: 600 16px Cinzel, serif; margin: 0; color: #e0ae61; }
    label { display: flex; flex-direction: column; gap: 4px; }
    select, button { background: #241a14; color: inherit; border: 1px solid #5a4630; padding: 4px 6px; font: inherit; cursor: pointer; }
    button.on { background: #6a3a22; border-color: #e0ae61; }
    .row { display: flex; gap: 4px; flex-wrap: wrap; }
    .tabs,.grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 4px; }
    button:hover,button:focus-visible {border-color:#f8dfae}
    button {min-height:30px}
    .grid button {font-size:12px;padding:2px}
    @media(max-width:720px){:host{grid-template-columns:1fr;grid-template-rows:55% 45%}.caption{font-size:11px}}
    .stats { font: 11px monospace; white-space: pre-wrap; margin: 0; color: #b8a888; }
    p { margin: 0; color: #a89878; }
  `],
})
export class ArtStudio implements AfterViewInit, OnDestroy {
  readonly kinds = KINDS;
  readonly anims = ANIMS;
  readonly families = STONE_FAMILIES;
  readonly sections = Object.keys(SECTIONS) as Section[];
  readonly labels = SECTIONS;
  readonly maps = [CRYPT_MAP, FORGES_MAP, SANCTUM_MAP];
  readonly options = {shadows:'Sombras',particles:'Partículas',fog:'Niebla',dressing:'Decorado',cutaway:'Recorte'};
  readonly flags = Object.keys(this.options) as (keyof typeof this.options)[];
  settings = {shadows:true,particles:true,fog:true,dressing:true,cutaway:true};
  readonly dice = Object.keys(DICE) as DieType[];
  readonly diceDefs = DICE;
  readonly abilities = ABILITIES;
  readonly effects = [...Object.keys(ABILITIES), 'varkhul','brannoc','seradyn','revive','poison','death'];
  effectId = this.effects[0];
  readonly channels = ['Material','Color','Normales','Rugosidad'];
  channel = this.channels[0];
  adjacent?: Family;
  turn = 0;
  classic = false;
  bones = false;
  disarmed = false;
  dungeon = this.maps[0];
  mood = this.dungeon.id;
  room = 0;
  die: DieType = 'crimson';
  face = 0;
  rolling = false;
  tray: DiceTray | null = null;
  private board: BoardRenderer | null = null;
  private fx?: Effects;
  private skeleton?: THREE.SkeletonHelper;
  readonly notice = signal('');
  readonly paused = signal(false);
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  readonly locos = ['idle', 'walk', 'run'] as const;
  readonly propKinds = PROPS;
  readonly propStates = PROP_STATES;
  readonly propKind = signal<PropKind>((query.get('prop') as PropKind) || 'door');
  readonly family = signal<Family>((query.get('family') as Family) || 'limestone');
  readonly section = signal<Section>('characters');
  readonly kind = signal<MiniatureKind>((new URLSearchParams(location.search).get('kind') as MiniatureKind) || 'kael');
  readonly loco = signal<'idle' | 'walk' | 'run'>('idle');
  readonly speed = signal(1);
  readonly wire = signal(false);
  readonly spin = signal(false);
  readonly stats = signal('');

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('view');
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  private controls!: OrbitControls;
  private lights = new THREE.Group();
  private stage = new THREE.Group();
  mini: Miniature | null = null;
  prop: Prop | null = null;
  private frame = 0;
  private clock = new THREE.Timer();
  private started = 0;
  private loaded = 0;
  private nextStats = 0;
  private time = 0;
  private framing: Frame = 'full';
  private fps = 0;

  ngAfterViewInit() {
    const canvas = this.canvas().nativeElement;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0.6, 0);
    this.controls.enableDamping = true;
    this.camera.position.set(1.8, 1.5, 3.2);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();
    this.scene.add(this.lights, this.stage);
    this.setMood(this.mood);
    const tab = query.get('section') as Section;
    this.show(this.sections.includes(tab) ? tab : query.get('prop') ? 'props' : 'characters');
    const view = query.get('view');
    if (this.mini && view && ['full','face','back','table','weapon'].includes(view)) this.frame3(view as Frame);
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.clock.update();
      const elapsed = this.clock.getDelta();
      this.fps = this.fps * 0.95 + (elapsed > 0 ? 1 / elapsed : 0) * 0.05;
      if (!this.board && !this.tray) {
        this.resize();
        const dt = Math.min(.1,elapsed) * (this.prop ? 1 : this.paused() ? 0 : this.speed());
        this.time += dt;
        if (this.mini) {
          this.mini.update(dt, this.time);
          if (this.spin()) this.mini.root.rotation.y += dt * 0.6;
        }
        this.prop?.update(dt, this.time);
        this.fx?.update(dt);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
      }
      const now = performance.now();
      if (!this.loaded) this.loaded = now-this.started;
      if (now > this.nextStats) { this.updateStats(); this.nextStats = now + 600; }
    };
    loop();
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.frame);
    this.clearStage();
    this.clock.dispose();
    this.scene.environment?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }

  show(s: Section) {
    this.section.set(s);
    if (s === 'characters') this.setKind(this.kinds.includes(this.kind()) ? this.kind() : 'kael');
    if (s === 'props') this.setProp(this.propKinds.includes(this.propKind()) ? this.propKind() : 'door');
    if (s === 'tiles') this.setFamily(this.families.includes(this.family()) ? this.family() : 'limestone');
    if (s === 'rooms') this.openRoom();
    if (s === 'dice') this.showDie();
    if (s === 'effects') {
      this.setFamily('basalt');
      this.fx = new Effects(this.scene,this.camera);
      this.camera.position.set(.5,3.8,5.5);
      this.controls.target.set(0,.35,0);
      this.trigger();
    }
  }

  setMood(id: string) {
    this.mood = id;
    const m = MOODS[id] ?? NEUTRAL;
    if (this.board) {
      const s = this.board.scene;
      s.background = new THREE.Color(m.void);
      const sky = s.children.find(o=>o instanceof THREE.HemisphereLight);
      if (sky) {sky.color.setHex(m.sky); sky.groundColor.setHex(m.ground); sky.intensity=m.hemi*m.amb;}
      const [moon,warm] = s.children.filter(o=>o instanceof THREE.DirectionalLight);
      if(moon){moon.color.setHex(m.moon); moon.intensity=m.moonI*m.amb;}
      if(warm){warm.color.setHex(m.warm); warm.intensity=m.warmI*m.amb;}
      return;
    }
    this.lights.children.forEach(o=>{ if(o instanceof THREE.DirectionalLight) o.shadow.dispose(); });
    this.lights.clear();
    this.scene.background = new THREE.Color(m.void);
    this.lights.add(new THREE.HemisphereLight(m.sky, m.ground, m.hemi));
    const moon = new THREE.DirectionalLight(m.moon, m.moonI);
    moon.position.set(-3, 7, -2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
    moon.shadow.bias = -0.0005;
    const warm = new THREE.DirectionalLight(m.warm, m.warmI);
    warm.position.set(4, 3, 4);
    const fill = new THREE.DirectionalLight(0xffeddb, 1.2);
    fill.position.set(1, 2, 5);
    this.lights.add(moon, warm, fill);
  }

  nameOf(k: string) { return (ENEMIES[k.replace(/_captain$/, '')]?.name ?? k) + (k.endsWith('_captain') ? ' (capitán)' : ''); }
  /** Reference, block and where its size comes from. */
  beastSheet() {
    const b = beastOf(this.kind());
    return b && `${b.ref} · ${b.cells.join('×')} casillas (${b.from})`;
  }

  setKind(k: MiniatureKind) {
    this.kind.set(k);
    this.clearStage();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.95 }));
    floor.receiveShadow = true;
    this.stage.add(floor);
    const [w, l] = beastOf(k)?.cells ?? [1, 1], cell = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), line = new THREE.LineBasicMaterial({ color: 0xc9a24a });
    for (let i = 0; i < w * l; i++) { // the block it covers
      const o = new THREE.LineSegments(cell, line);
      o.position.set((i % w) - (w - 1) / 2, .012, Math.floor(i / w) - (l - 1) / 2);
      this.stage.add(o);
    }
    this.mini = createMiniature(k, { quality: 'ultra', version: this.classic ? 'classic' : 'current' });
    const mini = this.mini;
    void Promise.resolve(mini.root.userData['characterReady']).then(ok=>{
      if(this.mini!==mini)return;
      this.loaded = performance.now()-this.started;
      this.frame3(this.framing);
      this.notice.set(this.classic?'Modelo clásico':ok?'Modelo GLB cargado':'Modelo de reserva');
      this.applyWire(this.wire());
    });
    this.mini.setLocomotion(this.loco());
    this.stage.add(this.mini.root);
    this.frame3('full');
    if (this.wire()) this.applyWire(true);
  }

  /** Preset inspection cameras: full figure, face close-up, back view, in-game table distance. */
  frame3(v: Frame) {
    this.framing=v;
    const h = this.mini?.height ?? 1.3;
    if(v==='weapon') {
      if (this.mini) {
        const anchor=this.mini.root.getObjectByName('WeaponR') ?? this.mini.muzzle;
        anchor.getWorldPosition(this.controls.target);
        this.camera.position.copy(this.controls.target).add(new THREE.Vector3(.5,.2,1.35));
      }
      return;
    }
    const [x, y, z, ty] = { full: [h * .7, h * .7, h * 2.3, h * .46], face: [h * .19, h * .92, h * .77, h * .86], back: [-h * .46, h * .7, -h * 2.3, h * .46], table: [3.5, 5.2, 5.5, h * .3] }[v];
    this.mini && (this.mini.root.rotation.y = 0);
    this.spin.set(false);
    // a beast is longer than it is tall: step back to fit its block, or look for its head where it is
    const long = Math.max(1, Math.max(...(beastOf(this.kind())?.cells ?? [1])) * .75 / h * (v === 'table' ? 0 : 1)), at = new THREE.Vector3();
    if (v === 'face' && long > 1) { this.mini!.root.updateMatrixWorld(true); this.mini!.root.getObjectByName('Head')?.getWorldPosition(at); this.camera.position.set(at.x + .3, at.y + .15, at.z + 1.1); this.controls.target.copy(at); return; }
    this.camera.position.set(x! * long, y!, z! * long);
    this.controls.target.set(0, ty!, 0);
  }

  setLoco(l: 'idle' | 'walk' | 'run') { this.loco.set(l); this.mini?.setLocomotion(l); }
  play(a: OneShotAnim) { this.mini?.play(a); }
  toggleWire() { this.wire.set(!this.wire()); this.applyWire(this.wire()); }

  setFamily(f: typeof STONE_FAMILIES[number]) {
    this.family.set(f);
    this.clearStage();
    for (let i = 0; i < 16; i++) {
      const tile = tilePreview(i%4>1 && this.adjacent ? this.adjacent : f, i);
      tile.rotation.y = this.turn*Math.PI/2;
      const m = tile.material;
      if(this.channel!=='Material' && this.section()==='tiles'){
        m.map = this.channel==='Normales' ? m.normalMap : this.channel==='Rugosidad' ? m.roughnessMap : m.map;
        m.roughnessMap=m.normalMap=null;
      }
      tile.position.set((i % 4) - 1.5, 0, (i >> 2) - 1.5);
      this.stage.add(tile);
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1.25, 1).translate(0, 0.625, 0), masonry(f));
    for (let i = 0; i < 4; i++) {
      const w = wall.clone();
      w.position.set(i - 1.5, 0, -2.5);
      w.castShadow = w.receiveShadow = true;
      this.stage.add(w);
    }
    this.controls.target.set(0, 0.2, -0.4);
    this.camera.position.set(1.2,6,8);
  }

  setProp(k: PropKind) {
    this.propKind.set(k);
    this.clearStage();
    const f = this.family();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3).translate(0, -0.05, 0), new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.95 }));
    floor.receiveShadow = true;
    this.stage.add(floor);
    for (const x of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1, 1.25, 1).translate(x, 0.625, 0), masonry(f));
      w.castShadow = w.receiveShadow = true;
      if (k === 'door' || k === 'iron_gate') this.stage.add(w);
    }
    // wall-mounted props hang on the face of the cell behind them (z < 0.5)
    if (k === 'wall_torch' || k === 'lever') {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1).translate(0, 0.8, 0), masonry(f));
      w.receiveShadow = true;
      this.stage.add(w);
    }
    this.prop = createProp(k, { seed: 7, quality: 'ultra', family: f });
    this.stage.add(this.prop.root);
    const bb = new THREE.Box3().setFromObject(this.prop.root), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3()).length();
    this.camera.position.set(c.x + size * 0.55, c.y + size * 0.45, c.z + size * 1.6);
    this.controls.target.copy(c);
  }

  toggleSkeleton() {
    if(!this.mini) return;
    if(!this.skeleton){
      this.skeleton = new THREE.SkeletonHelper(this.mini.root);
      if(!this.skeleton.bones.length) this.notice.set('La figura clásica usa articulaciones rígidas.');
      this.stage.add(this.skeleton);
    }
    this.bones=!this.bones;
    this.skeleton.visible=this.bones;
  }

  toggleWeapons(){
    this.disarmed=!this.disarmed;
    for (const name of ['WeaponR','WeaponL']){
      const joint=this.mini?.root.getObjectByName(name);
      if(joint) joint.scale.setScalar(this.disarmed ? .001 : 1);
      else this.notice.set('Selecciona el modelo GLB para cambiar el equipo.');
    }
  }

  setDungeon(index:number){
    this.dungeon=this.maps[index];
    this.room=0;
    this.mood=this.dungeon.id;
    this.openRoom();
  }

  toggle(flag:keyof typeof this.options){
    this.settings[flag]=!this.settings[flag];
    if(flag==='cutaway') this.board?.setCutaway(this.settings.cutaway);
    else if(flag==='dressing')this.focusRoom();
    else this.openRoom();
  }

  private openRoom(){
    this.clearStage();
    const {shadows,particles,cutaway,fog}=this.settings;
    this.board=new BoardRenderer(this.viewport().nativeElement,{
      graphics:{...graphicsPreset('medium'),shadows,particles},quality:'medium',reducedMotion:false,
      cameraShake:false,showGrid:false,colorblind:false,cutaway,onClick:()=>{},onHover:()=>{}
    },this.dungeon.id);
    if(!fog) this.board.scene.fog=null;
    this.focusRoom();
    this.setMood(this.mood);
  }

  focusRoom(){
    if(!this.board)return;
    const area=this.dungeon.areas[this.room];
    const {x0,y0,x1,y1}=area.rect;
    const x=(x0+x1)/2,y=(y0+y1)/2;
    const state=createGame({seed:135,mapId:this.dungeon.id,owners:{}});
    state.revealedAreas=this.dungeon.areas.map(a=>a.id);
    // Keep a reference miniature for scale on a walkable cell, away from props.
    if(area.id!==this.dungeon.startArea){
      const positions=[];
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        if(this.dungeon.rows[j][i]==='.' && !Object.values(state.units).some(u=>u.x===i && u.y===j))
          positions.push({x:i,y:j,d:Math.hypot(i-x,j-y)});
      }
      const spot=positions.sort((a,b)=>a.d-b.d)[0];
      if(spot){state.units['kael'].x=spot.x;state.units['kael'].y=spot.y;}
    }
    this.board.sync(state,true);
    this.board.setDressing(this.settings.dressing);
    void this.board.focusOn({x,y},true,Math.max(9,Math.max(x1-x0,y1-y0)*1.5));
  }

  showDie(){
    this.clearStage();
    const die=new THREE.Mesh(dieGeometry(),dieMaterials(this.die));
    die.quaternion.copy(relabelRotation(4,this.face));
    this.stage.add(die);
    this.camera.position.set(.32,.43,1.85);
    this.controls.target.set(0,0,0);
  }

  async roll(){
    this.clearStage();
    const canvas=document.createElement('canvas');
    canvas.style.cssText='width:100%;height:100%;display:block';
    const host=this.viewport().nativeElement;
    host.hidden=false;
    host.append(canvas);
    const tray=this.tray=new DiceTray(canvas);
    this.rolling=true;
    try { await tray.roll([{group:'attack',rolls:[{die:this.die,face:this.face}]}],1); }
    finally { if(this.tray===tray) this.rolling=false; }
  }

  trigger(){ this.fx?.signature(this.effectId,new THREE.Vector3(-1,.03,.4),new THREE.Vector3(.5,.03,0)); }

  title(){
    return {characters:this.kind(),tiles:this.family(),props:this.propKind(),rooms:this.dungeon.areas[this.room]?.name,
      dice:this.diceDefs[this.die].name,effects:this.abilities[this.effectId]?.name || this.effectId}[this.section()];
  }

  capture() {
    if(this.tray) this.tray.render();
    else if(this.board)this.board.renderer.render(this.board.scene,this.board.camera);
    else this.renderer.render(this.scene, this.camera);
    const renderer=this.tray?.renderer ?? this.board?.renderer ?? this.renderer;
    saveFile(renderer.domElement.toDataURL('image/png'),'studio-'+this.title()+'.png');
  }

  report(){
    const json=JSON.stringify({section:this.section(),asset:this.title(),lighting:this.mood,...this.metrics()},null,2);
    saveFile('data:application/json;charset=utf-8,'+encodeURIComponent(json),'studio-'+this.title()+'.json');
  }

  async sheet(mode:'angles'|'clips'|'versions'){
    const list=mode==='angles'?['full','face','back','table']:mode==='versions'?['classic','current']:[...this.locos,...ANIMS];
    const cols=Math.min(4,list.length), w=480, h=360;
    const sheet=document.createElement('canvas');
    sheet.width=w*cols;sheet.height=h*Math.ceil(list.length/cols);
    const ctx=sheet.getContext('2d')!;
    const original=this.classic;
    const kind=this.kind();
    const loco=this.loco();
    ctx.fillStyle='#100c0a'; ctx.fillRect(0,0,sheet.width,sheet.height);
    ctx.fillStyle='#ead4a6';ctx.font='20px serif';
    for(const [i,name] of list.entries()){
      if(mode==='versions')this.classic=name==='classic';
      this.setKind(kind);
      const mini=this.mini!;
      await mini.root.userData['characterReady'];
      if(this.mini!==mini)return;
      if(mode==='angles')this.frame3(name as Frame);
      if(mode==='clips'){
        if(i<3)this.setLoco(this.locos[i]);
        else { this.setLoco('idle');this.play(name as OneShotAnim); }
      }
      for(let j=0;j<20;j++)mini.update(.02,j*.02);
      this.controls.update();
      this.renderer.render(this.scene,this.camera);
      const canvas=this.renderer.domElement;
      const scale=Math.min(w/canvas.width,(h-32)/canvas.height);
      const x=i%cols*w,y=Math.floor(i/cols)*h;
      ctx.drawImage(canvas,x+(w-canvas.width*scale)/2,y,canvas.width*scale,canvas.height*scale);
      ctx.fillText(name,x+12,y+h-10);
    }
    this.classic=original;
    this.setLoco(loco);
    this.setKind(kind);
    saveFile(sheet.toDataURL('image/png'),'studio-'+kind+'-'+mode+'.png');
  }

  private applyWire(on: boolean) {
    this.stage.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'wireframe' in m) m.wireframe = on;
    });
  }

  private clearStage() {
    this.started=performance.now();
    this.loaded=0;
    this.notice.set('');
    this.applyWire(false);
    const hadBoard=!!this.board;
    this.board?.dispose();
    this.board?.renderer.forceContextLoss();
    this.board=null;
    if(hadBoard)this.setMood(this.mood);
    this.tray?.dispose();
    this.tray?.renderer.forceContextLoss();
    this.tray=null;
    this.rolling=false;
    this.viewport().nativeElement.replaceChildren();
    this.fx?.dispose();
    this.fx=undefined;
    this.skeleton?.dispose();
    this.skeleton=undefined;
    this.bones=this.disarmed=false;
    this.mini?.root.removeFromParent();
    this.mini?.dispose();
    this.mini = null;
    this.prop?.root.removeFromParent();
    this.prop?.dispose();
    this.prop = null;
    for (const o of this.stage.children) if(o instanceof THREE.Mesh){
      o.geometry.dispose();
      if(o instanceof THREE.InstancedMesh)o.dispose();
      if(!Array.isArray(o.material))o.material.dispose();
    }
    this.stage.clear();
  }

  private resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.floor(w * this.renderer.getPixelRatio()) || c.height !== Math.floor(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }
  }

  private metrics(){
    const active=this.board??this.tray;
    return inspectScene(active?.renderer??this.renderer,active?.scene??this.scene,this.board?.fps??this.fps,this.loaded);
  }

  private updateStats() {
    const s=this.metrics();
    this.stats.set([
      s.fps+' FPS · '+(s.frameMs??'—')+' ms · Carga '+s.loadMs+' ms',
      'Dibujos '+s.calls+' · Triángulos '+s.triangles.toLocaleString('es'),
      'Mallas '+s.meshes+' · Geometrías '+s.geometries+' · Texturas '+s.textures,
      'GPU estimada '+s.estimatedMiB+' MiB',s.resolutions.join(' · '),
      ...s.materials.slice(0,8),
    ].join('\n'));
  }
}
