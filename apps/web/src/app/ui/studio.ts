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
import { masonry, STONE_FAMILIES, tilePreview } from '../render/art/stone';
import { MOODS } from '../render/board';

const KINDS: MiniatureKind[] = ['kael', 'sylra', 'eldric', 'maelis', 'hollow_guard', 'grave_archer', 'ashen_cultist', 'crypt_brute', 'varkhul', 'brannoc', 'seradyn'];
const ANIMS: OneShotAnim[] = ['select', 'melee', 'heavy', 'critical', 'ranged', 'cast', 'heal', 'block', 'dodge', 'hit', 'stagger', 'knockback', 'interact', 'door', 'chest', 'lever', 'potion', 'victory', 'roar', 'phase', 'entrance', 'death', 'revive'];
const PROPS: PropKind[] = ['door', 'iron_gate', 'chest', 'trapped_chest', 'sarcophagus', 'statue', 'pillar', 'brazier', 'barrel', 'throne', 'shrine', 'seal', 'lever', 'rubble', 'candles', 'bones', 'stairs', 'wall_torch', 'rune_floor', 'broken_pillar', 'loot_bag'];
const PROP_STATES = ['closed', 'open', 'searched', 'broken', 'ready', 'used', 'inactive', 'active', 'idle', 'pulled', 'intact', 'present', 'taken'];
type Section = 'characters' | 'tiles' | 'props';
type Family = typeof STONE_FAMILIES[number];
const query = new URLSearchParams(location.search);

@Component({
  selector: 'aoth-art-studio',
  host: { class: 'studio' },
  template: `
    <canvas #view class="studio-view"></canvas>
    <aside class="studio-panel">
      <h1>Estudio de arte</h1>
      <nav>
        <button [class.on]="section() === 'characters'" (click)="show('characters')">Personajes</button>
        <button [class.on]="section() === 'tiles'" (click)="show('tiles')">Losetas y muros</button>
        <button [class.on]="section() === 'props'" (click)="show('props')">Props</button>
      </nav>
      <label>Ambiente
        <select (change)="setMood($any($event.target).value)">
          @for (m of moods; track m) { <option [value]="m">{{ m }}</option> }
        </select>
      </label>
      @if (section() === 'characters') {
        <label>Figura
          <select (change)="setKind($any($event.target).value)">
            @for (k of kinds; track k) { <option [value]="k" [selected]="k === kind()">{{ k }}</option> }
          </select>
        </label>
        <div class="row">
          @for (l of locos; track l) { <button [class.on]="loco() === l" (click)="setLoco(l)">{{ l }}</button> }
        </div>
        <label>Velocidad {{ speed() }}x
          <input type="range" min="0" max="2" step="0.1" [value]="speed()" (input)="speed.set(+$any($event.target).value)">
        </label>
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
          <button (click)="mini?.setDowned(false)">En pie</button>
        </div>
      } @else if (section() === 'props') {
        <label>Prop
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
      } @else {
        <label>Familia
          <select (change)="setFamily($any($event.target).value)">
            @for (f of families; track f) { <option [value]="f">{{ f }}</option> }
          </select>
        </label>
        <p>16 variantes del atlas y un tramo de muro con su cornisa.</p>
      }
      <button (click)="capture()">Capturar PNG</button>
      <pre class="stats">{{ stats() }}</pre>
    </aside>
  `,
  styles: [`
    :host { position: fixed; inset: 0; display: grid; grid-template-columns: 1fr 260px; background: #0c0908; color: #e8dcc0; font: 13px 'Alegreya Sans', sans-serif; }
    .studio-view { width: 100%; height: 100%; display: block; }
    .studio-panel { overflow: auto; padding: 12px; border-left: 1px solid #4a3a28; background: #15100d; display: flex; flex-direction: column; gap: 10px; }
    h1 { font: 600 16px Cinzel, serif; margin: 0; color: #e0ae61; }
    label { display: flex; flex-direction: column; gap: 4px; }
    select, button { background: #241a14; color: inherit; border: 1px solid #5a4630; padding: 4px 6px; font: inherit; cursor: pointer; }
    button.on { background: #6a3a22; border-color: #e0ae61; }
    .row { display: flex; gap: 4px; flex-wrap: wrap; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
    .stats { font: 11px monospace; white-space: pre-wrap; margin: 0; color: #b8a888; }
    p { margin: 0; color: #a89878; }
  `],
})
export class ArtStudio implements AfterViewInit, OnDestroy {
  readonly kinds = KINDS;
  readonly anims = ANIMS;
  readonly families = STONE_FAMILIES;
  readonly moods = Object.keys(MOODS);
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
  private clock = new THREE.Clock();
  private fps = 0;

  ngAfterViewInit() {
    const canvas = this.canvas().nativeElement;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0.6, 0);
    this.controls.enableDamping = true;
    this.camera.position.set(1.8, 1.5, 3.2);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();
    this.scene.add(this.lights, this.stage);
    this.setMood(this.moods[0]!);
    this.show(query.get('prop') ? 'props' : 'characters');
    const view = new URLSearchParams(location.search).get('view');
    if (view) this.frame3(view as 'full');
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.1);
      this.fps = this.fps * 0.95 + (dt > 0 ? 1 / dt : 0) * 0.05;
      this.resize();
      const t = this.clock.elapsedTime;
      if (this.mini) {
        this.mini.update(dt * this.speed(), t);
        if (this.spin()) this.mini.root.rotation.y += dt * 0.6;
      }
      this.prop?.update(dt, t);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      if (Math.round(t * 60) % 30 === 0) this.updateStats();
    };
    loop();
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.frame);
    this.mini?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }

  show(s: Section) {
    this.section.set(s);
    this.clearStage();
    if (s === 'characters') this.setKind(this.kind());
    else if (s === 'props') this.setProp(this.propKind());
    else this.setFamily('limestone');
  }

  setMood(id: string) {
    const m = MOODS[id]!;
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

  setKind(k: MiniatureKind) {
    this.kind.set(k);
    this.clearStage();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.95 }));
    floor.receiveShadow = true;
    this.stage.add(floor);
    this.mini = createMiniature(k, { quality: 'ultra' });
    this.mini.setLocomotion(this.loco());
    this.stage.add(this.mini.root);
    this.frame3('full');
    if (this.wire()) this.applyWire(true);
  }

  /** Preset inspection cameras: full figure, face close-up, back view, in-game table distance. */
  frame3(v: 'full' | 'face' | 'back' | 'table') {
    const h = this.mini?.height ?? 1.3;
    const [x, y, z, ty] = { full: [h * .7, h * .7, h * 2, h * .5], face: [h * .19, h * .92, h * .77, h * .86], back: [-h * .46, h * .7, -h * 1.85, h * .5], table: [3.5, 5.2, 5.5, h * .3] }[v];
    this.mini && (this.mini.root.rotation.y = 0);
    this.spin.set(false);
    this.camera.position.set(x!, y!, z!);
    this.controls.target.set(0, ty!, 0);
  }

  setLoco(l: 'idle' | 'walk' | 'run') { this.loco.set(l); this.mini?.setLocomotion(l); }
  play(a: OneShotAnim) { this.mini?.play(a); }
  toggleWire() { this.wire.set(!this.wire()); this.applyWire(this.wire()); }

  setFamily(f: typeof STONE_FAMILIES[number]) {
    this.clearStage();
    for (let i = 0; i < 16; i++) {
      const tile = tilePreview(f, i);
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
    this.camera.position.set(c.x + size * 0.55, c.y + size * 0.45, c.z + size * 1.25);
    this.controls.target.copy(c);
  }

  capture() {
    this.renderer.render(this.scene, this.camera);
    const a = document.createElement('a');
    a.href = this.renderer.domElement.toDataURL('image/png');
    a.download = `studio-${this.section() === 'characters' ? this.kind() : 'tiles'}.png`;
    a.click();
  }

  private applyWire(on: boolean) {
    this.stage.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'wireframe' in m) m.wireframe = on;
    });
  }

  private clearStage() {
    this.mini?.dispose();
    this.mini = null;
    this.prop?.dispose();
    this.prop = null;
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

  private updateStats() {
    const i = this.renderer.info;
    let meshes = 0;
    this.stage.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes++; });
    this.stats.set(`FPS ${this.fps.toFixed(0)}\nDraw calls ${i.render.calls}\nTriángulos ${i.render.triangles.toLocaleString()}\nMallas ${meshes}\nGeometrías ${i.memory.geometries}\nTexturas ${i.memory.textures}`);
  }
}
