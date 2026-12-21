/** One hero on a turntable: the figure, weapons and clips of the board, for the company screen. */
import * as THREE from 'three';
import { ABILITIES, HEROES, startingLoadout, type HeroId } from '@aoth/game-core';
import { CASTS } from './art/archetypes';
import type { Miniature, OneShotAnim } from './art/contracts';
import { createMiniature } from './art/miniatures';
import { Effects } from './effects';

export type Gesture = 'idle' | 'weapon' | 'attack' | 'special' | 'move' | 'guard';
const STYLE: Record<string, OneShotAnim> = { melee: 'melee', ranged: 'ranged', magic: 'cast', support: 'heal' };

export class HeroStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, .05, 30);
  /** Lights and plinth follow the figure, so walking on the spot is a real walk seen from alongside. */
  private set = new THREE.Group();
  private fx: Effects;
  private mini?: Miniature;
  private hero?: HeroId;
  private yaw = .35;
  private pitch = .12;
  private zoom = 1;
  private walking = false;
  private raf = 0;
  private last = 0;
  private time = 0;
  private resize: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement, private still = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    const key = new THREE.DirectionalLight(0xffd9a0, 3), rim = new THREE.DirectionalLight(0x8fb0ff, 1.8);
    key.position.set(1.5, 2.5, 2.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = .02;
    Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.4, bottom: -1.2, near: .5, far: 8 });
    rim.position.set(-2, 1.5, -2);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, .08, 48), new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: .85 }));
    plinth.position.y = -.045; plinth.receiveShadow = true;
    this.set.add(key, key.target, rim, rim.target, plinth, new THREE.HemisphereLight(0xffe8d0, 0x302020, 1.3));
    this.scene.add(this.set);
    this.fx = new Effects(this.scene, this.camera);
    if (still) this.fx.intensity = .4;
    this.resize = new ResizeObserver(() => this.fit()); this.resize.observe(canvas); this.fit();
    canvas.addEventListener('pointerdown', this.down); canvas.addEventListener('pointermove', this.drag); canvas.addEventListener('wheel', this.wheel, { passive: false });
    this.raf = requestAnimationFrame(this.frame);
  }

  show(hero: HeroId) {
    if (hero === this.hero) return;
    this.hero = hero; this.walking = false;
    this.mini?.dispose();
    const m = this.mini = createMiniature(hero, { quality: 'high' });
    m.setLoadout?.(startingLoadout(hero));
    m.onEvent = (e) => { if (e.type === 'swing' && !this.still) this.fx.trail(e.edge, e.seconds, 0xffe6c0); };
    this.scene.add(m.root);
  }

  play(g: Gesture) {
    const m = this.mini, hero = this.hero;
    if (!m || !hero) return;
    this.walking = g === 'move';
    m.setLocomotion(this.walking ? 'walk' : 'idle');
    if (g === 'weapon') void m.play('select', 1, { clip: 'show' });
    else if (g === 'guard') void m.play('block');
    else if (g === 'attack' || g === 'special') {
      const def = HEROES[hero]!, id = g === 'attack' ? def.basic : def.abilities.find((a) => ABILITIES[a]?.heroic) ?? def.abilities.at(-1)!, cast = CASTS[id];
      void m.play(STYLE[ABILITIES[id]!.style]!, 1, { ability: id }).impact.then(() => {
        if (this.mini === m && cast?.burst) this.fx.burst(m.root.position.clone().setY(m.height * .5), cast.burst);
      });
    }
  }

  private pointer = { x: 0, y: 0 };
  private down = (e: PointerEvent) => { this.pointer = { x: e.clientX, y: e.clientY }; this.canvas.setPointerCapture(e.pointerId); };
  private drag = (e: PointerEvent) => {
    if (!e.buttons) return;
    this.turn((this.pointer.x - e.clientX) * .012);
    this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - this.pointer.y) * .006, -.05, 1);
    this.pointer = { x: e.clientX, y: e.clientY };
  };
  private wheel = (e: WheelEvent) => { e.preventDefault(); this.zoom = THREE.MathUtils.clamp(this.zoom * (1 + Math.sign(e.deltaY) * .1), .5, 1.6); };
  turn(by: number) { this.yaw += by; }

  private fit() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(.05, (now - this.last) / 1000 || 0); this.last = now; this.time += dt;
    const m = this.mini;
    if (m) {
      if (this.walking) m.root.position.z += dt * .96;
      m.update(dt, this.time);
      this.set.position.copy(m.root.position);
      const at = m.root.position, h = m.height, d = 2.9 * h * this.zoom / Math.min(1, this.camera.aspect * 1.15);
      this.camera.position.set(at.x + Math.sin(this.yaw) * Math.cos(this.pitch) * d, h * .52 + Math.sin(this.pitch) * d, at.z + Math.cos(this.yaw) * Math.cos(this.pitch) * d);
      this.camera.lookAt(at.x, h * .5, at.z);
    }
    this.fx.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf); this.resize.disconnect();
    this.canvas.removeEventListener('pointerdown', this.down); this.canvas.removeEventListener('pointermove', this.drag); this.canvas.removeEventListener('wheel', this.wheel);
    // shared art outlives the stage: its 'dispose' listeners would keep this renderer alive (see BoardRenderer.dispose)
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material].flat()) if (mat) { mat.dispose(); for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose(); }
    });
    this.mini?.dispose(); this.fx.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}
