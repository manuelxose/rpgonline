/** Dice tray: its own small WebGL view where recorded Rapier throws are played back. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DICE, type DieRoll, type DieSymbol, type DieType } from '@aoth/game-core';
import { DIE_SIZE, TRAY, initPhysics, simulateThrow } from './dice-physics';
import { correctionFor } from './dice-orient';
import { getWoodMaterial } from './art/materials';

export const DIE_STYLE: Record<DieType, { body: string; edge: string; ink: string; name: string }> = {
  ivory: { body: '#e4d9bf', edge: '#a89c80', ink: '#6e1f2a', name: 'Marfil (ataque)' },
  crimson: { body: '#7a1420', edge: '#4a0a12', ink: '#e9c77a', name: 'Carmesí (fuerza)' },
  amber: { body: '#b5772a', edge: '#6e4512', ink: '#2a1606', name: 'Ámbar (agilidad)' },
  ash: { body: '#9b948a', edge: '#5d5850', ink: '#1d1a17', name: 'Ceniza (defensa ligera)' },
  steel: { body: '#70767d', edge: '#3d4146', ink: '#121416', name: 'Acero (defensa media)' },
  obsidian: { body: '#24202b', edge: '#0b0a0e', ink: '#c9b6ee', name: 'Obsidiana (defensa pesada)' },
};
/** Metal-looking defence dice; the rest are polished stone or bone. */
const METAL = new Set<DieType>(['steel']);

// ---------------------------------------------------------------- symbol painting (shared with the HUD)
export function drawSymbol(g: CanvasRenderingContext2D, sym: DieSymbol, cx: number, cy: number, r: number, ink: string, n = 1) {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineWidth = r * 0.16;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  switch (sym) {
    case 'damage': { // sword
      g.rotate(-Math.PI / 4);
      g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.16, -r * 0.75); g.lineTo(r * 0.16, r * 0.35); g.lineTo(-r * 0.16, r * 0.35); g.lineTo(-r * 0.16, -r * 0.75); g.closePath(); g.fill();
      g.fillRect(-r * 0.5, r * 0.32, r, r * 0.14);
      g.fillRect(-r * 0.08, r * 0.45, r * 0.16, r * 0.4);
      g.beginPath(); g.arc(0, r * 0.92, r * 0.12, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'ember': { // four-point spark ✦
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; const rr = i % 2 ? r * 0.26 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fill();
      break;
    }
    case 'shield': {
      g.beginPath(); g.moveTo(-r * 0.75, -r * 0.8); g.lineTo(r * 0.75, -r * 0.8); g.lineTo(r * 0.72, -r * 0.05);
      g.quadraticCurveTo(r * 0.6, r * 0.65, 0, r); g.quadraticCurveTo(-r * 0.6, r * 0.65, -r * 0.72, -r * 0.05); g.closePath(); g.fill();
      break;
    }
    case 'range': { // the range number over a short arrow
      g.font = `700 ${Math.round(r * 1.5)}px Georgia, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), -r * 0.1, -r * 0.12);
      g.beginPath(); g.moveTo(-r * 0.7, r * 0.78); g.lineTo(r * 0.55, r * 0.78); g.stroke();
      g.beginPath(); g.moveTo(r * 0.85, r * 0.78); g.lineTo(r * 0.45, r * 0.55); g.lineTo(r * 0.45, r * 1.01); g.closePath(); g.fill();
      break;
    }
    case 'miss': { // ✕
      g.lineWidth = r * 0.26;
      g.beginPath(); g.moveTo(-r * 0.6, -r * 0.6); g.lineTo(r * 0.6, r * 0.6); g.moveTo(r * 0.6, -r * 0.6); g.lineTo(-r * 0.6, r * 0.6); g.stroke();
      break;
    }
  }
  g.restore();
}

function faceTexture(type: DieType, face: number, relief = false): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  const st = DIE_STYLE[type];
  const grd = g.createRadialGradient(64, 54, 10, 64, 64, 90);
  grd.addColorStop(0, st.body);
  grd.addColorStop(1, st.edge);
  g.fillStyle = relief ? '#eee' : grd;
  g.fillRect(0, 0, 128, 128);
  if (!relief) {
    g.save();
    g.globalAlpha = .15;
    for (let i=0; i<128; i++) {
      g.fillStyle = i % 2 ? '#f5cb92' : '#1a080c';
      g.fillRect((i*73)%128,(i*i*23+i*11)%127,METAL.has(type)?16:1.5,.65);
    }
    g.restore();
    // Fine mineral strands under the polish, interrupted by the engraving.
    g.save();
    g.strokeStyle = type === 'ivory' ? '#965d37' : '#ffe5ae';
    g.lineWidth = .55;
    g.globalAlpha = .23;
    for (let i=0;i<8;i++){
      const start = (i*37 + face*13) % 128;
      g.beginPath();
      g.moveTo(0,start);
      if (METAL.has(type)) g.lineTo(128,start+2);
      else g.bezierCurveTo(57,start-37,62,start+25,128,start-25);
      g.stroke();
    }
    g.restore();
  }
  g.strokeStyle = relief ? '#555' : '#e3b46b';
  g.lineWidth = 1.6;
  g.beginPath(); g.roundRect(9,9,110,110,14); g.stroke();
  for(let i=0;i<4;i++){
    g.beginPath();g.moveTo(16,26);g.lineTo(16,16);g.lineTo(26,16);g.closePath();g.stroke();
    g.translate(128,0);g.rotate(Math.PI/2);
  }
  // one glyph per ♥, ▲ or ✦; range is a single numeral; a blank face stays blank
  const syms: { s: DieSymbol; n: number }[] = [];
  const f = DICE[type].faces[face]!;
  for (const [k, n] of Object.entries(f.symbols) as [DieSymbol, number][]) {
    if (k === 'range') syms.push({ s: k, n });
    else for (let i = 0; i < n; i++) syms.push({ s: k, n: 1 });
  }
  const slots = syms.length === 1 ? [[64, 64, 36]] : syms.length === 2 ? [[42, 44, 22], [86, 84, 22]] : syms.length === 3 ? [[40, 42, 18], [88, 42, 18], [64, 88, 18]] : [[40, 40, 16], [88, 40, 16], [40, 88, 16], [88, 88, 16]];
  syms.slice(0, 4).forEach(({ s, n }, i) => {
    const [x, y, r] = slots[i]!;
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 3;
    drawSymbol(g, s, x!, y! + 1.5, r!, relief ? '#000' : st.edge, n);
    drawSymbol(g, s, x!, y!, r!, relief ? '#080808' : st.ink, n);
  });
  const tex = new THREE.CanvasTexture(c);
  if (!relief) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const matCache = new Map<DieType, THREE.MeshStandardMaterial[]>();
export function dieMaterials(type: DieType): THREE.MeshStandardMaterial[] {
  let m = matCache.get(type);
  if (!m) {
    const gem = !METAL.has(type) && type !== 'ivory' && type !== 'ash';
    m = Array.from({ length: 6 }, (_, i) => new THREE.MeshPhysicalMaterial({
      map: faceTexture(type, i), bumpMap: faceTexture(type,i,true), bumpScale: .024,
      roughness: gem ? .24 : .42, metalness: METAL.has(type) ? .53 : .08,
      clearcoat: gem ? .68 : .17, clearcoatRoughness: .18,
      transmission: gem ? .12 : 0, thickness: .28, ior: 1.5,
    }));
    matCache.set(type, m);
  }
  return m;
}

export interface TrayRoll { rolls: DieRoll[]; group: 'attack' | 'defense' | 'support' }

export function dieGeometry() { return new RoundedBoxGeometry(DIE_SIZE,DIE_SIZE,DIE_SIZE,3,.066); }

/** Radial glow sprite, white so a material colour tints it. */
function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** Summoning circle the dice land on: rings, a rune band and an eight-point star, white for tinting. */
function runeTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  g.translate(512, 512);
  const pool = g.createRadialGradient(0, 0, 0, 0, 0, 500);
  pool.addColorStop(0, 'rgba(255,255,255,.22)');
  pool.addColorStop(0.7, 'rgba(255,255,255,.05)');
  pool.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = pool;
  g.fillRect(-512, -512, 1024, 1024);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  for (const [r, w] of [[492, 5], [474, 2], [392, 2], [378, 5], [250, 2]] as const) {
    g.lineWidth = w;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  }
  // deterministic angular glyphs in the band between the rings
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.lineWidth = 4;
  for (let i = 0; i < 36; i++) {
    g.save();
    g.rotate((i / 36) * Math.PI * 2);
    g.translate(0, -433);
    g.beginPath();
    g.moveTo(0, -22); g.lineTo(0, 22);
    for (let k = 0; k < 2; k++) { const y = (rnd() - 0.5) * 36, s = rnd() < 0.5 ? -1 : 1; g.moveTo(0, y); g.lineTo(s * (8 + rnd() * 9), y + (rnd() - 0.5) * 22); }
    g.stroke();
    g.restore();
  }
  g.lineWidth = 3;
  for (const off of [0, Math.PI / 4]) {
    g.beginPath();
    for (let i = 0; i <= 4; i++) { const a = off + (i / 4) * Math.PI * 2; g.lineTo(Math.cos(a) * 378, Math.sin(a) * 378); }
    g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath(); g.arc(Math.cos(a) * 378, Math.sin(a) * 378, 14, 0, Math.PI * 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

const GROUP_GLOW = { attack: 0xffb347, defense: 0x8fc8ff, support: 0x9ff0a8 } as const;
const SPARKS = 96;

export class DiceTray {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  private dice: THREE.Mesh[] = [];
  private geo = dieGeometry();
  private finish?: () => void;
  private raf = 0;
  private ready = initPhysics();
  private disposed = false;
  // stage-only dressing (centre-screen throw)
  private rune?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private flare?: THREE.PointLight;
  private glows: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private glowTex?: THREE.Texture;
  private sparks?: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private sparkVel = new Float32Array(SPARKS * 3);
  private sparkAge = new Float32Array(SPARKS).fill(9);
  private readonly observer = new ResizeObserver(() => {
    if (this.disposed) return;
    this.resize();
    this.render();
  });

  /** stage: transparent centre-screen arena (summoning circle, glows, sparks) instead of the wooden tray. */
  constructor(private canvas: HTMLCanvasElement, private stage = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = stage ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (stage) {
      this.camera.fov = 30;
      this.camera.position.set(0, 8.4, 6.6);
      this.camera.lookAt(0, 0, 0.15);
      this.buildStage();
    } else {
      this.camera.position.set(0, 9.5, 6.2);
      this.camera.lookAt(0, 0, 0.3);
      this.buildTray();
    }
    this.resize();
    this.render();
    this.observer.observe(canvas);
  }

  private buildStage() {
    const s = this.scene;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    s.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.6;
    pmrem.dispose();
    this.renderer.toneMappingExposure = 1.15;
    s.add(new THREE.HemisphereLight(0xffe6c4, 0x2a1520, 0.8));
    const key = new THREE.DirectionalLight(0xffd29a, 3.2);
    key.position.set(-3, 9, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 4;
    key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4 });
    s.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 2.6);
    rim.position.set(3, 3, -5);
    s.add(rim);
    this.flare = new THREE.PointLight(0xffb45e, 0, 9, 1.6);
    this.flare.position.set(0, 2.2, 0.4);
    s.add(this.flare);
    // invisible floor that only catches the dice shadows over the board behind
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(TRAY.w + 6, TRAY.d + 6).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.62 }));
    floor.receiveShadow = true;
    s.add(floor);
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.rune = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0xffa24a, opacity: 0, ...additive }));
    this.rune.position.y = 0.004;
    s.add(this.rune);
    this.glowTex = glowTexture();
    const pos = new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', pos);
    sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: this.glowTex, vertexColors: true, size: 0.16, ...additive }));
    this.sparks.frustumCulled = false;
    s.add(this.sparks);
  }

  /** Rune breathes in on the throw, flares on impact and when the faces show; sparks rise off settled dice. */
  private animateStage(t: number, impactT: number, settleT: number, dt: number) {
    if (!this.rune) return;
    const since = (x: number) => (x < 0 || t < x ? Infinity : t - x);
    this.rune.rotation.y = t * 0.12;
    this.rune.material.opacity = Math.min(1, t * 3) * 0.42 + 0.55 * Math.exp(-since(impactT) * 3) + 0.45 * Math.exp(-since(settleT) * 1.6);
    this.flare!.intensity = 14 * Math.exp(-since(settleT) * 1.8) + 5 * Math.exp(-since(impactT) * 4);
    const p = this.sparks!.geometry.attributes['position'] as THREE.BufferAttribute;
    const c = this.sparks!.geometry.attributes['color'] as THREE.BufferAttribute;
    for (let i = 0; i < SPARKS; i++) {
      const age = (this.sparkAge[i]! += dt);
      // additive blending: fading the vertex colour to black fades the spark out
      const k = age < 0 || age > 1.6 ? 0 : Math.min(1, age * 8) * (1 - age / 1.6);
      c.setXYZ(i, k, k * 0.8, k * 0.55);
      if (!k) continue;
      this.sparkVel[i * 3 + 1]! -= dt * 1.4;
      p.setXYZ(i, p.getX(i) + this.sparkVel[i * 3]! * dt, p.getY(i) + this.sparkVel[i * 3 + 1]! * dt, p.getZ(i) + this.sparkVel[i * 3 + 2]! * dt);
    }
    p.needsUpdate = c.needsUpdate = true;
  }

  private burst() {
    if (!this.sparks) return;
    const p = this.sparks.geometry.attributes['position'] as THREE.BufferAttribute;
    this.sparkAge.fill(9);
    for (let i = 0; i < SPARKS && this.dice.length; i++) {
      const d = this.dice[i % this.dice.length]!.position;
      p.setXYZ(i, d.x + (Math.random() - 0.5) * 0.5, d.y + 0.2, d.z + (Math.random() - 0.5) * 0.5);
      this.sparkVel.set([(Math.random() - 0.5) * 1.2, 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 1.2], i * 3);
      this.sparkAge[i] = -Math.random() * 0.35; // staggered, so they stream rather than pop
    }
  }

  /** Light pool on the floor under each die, tinted by who rolled it. */
  private showGlows(all: { group: TrayRoll['group'] }[], k: number) {
    if (!this.glowTex) return;
    all.forEach((r, i) => {
      let g = this.glows[i];
      if (!g) {
        g = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: this.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        this.scene.add((this.glows[i] = g));
      }
      const d = this.dice[i]!.position;
      g.position.set(d.x, 0.008, d.z);
      g.material.color.setHex(GROUP_GLOW[r.group]).multiplyScalar(k * 0.9);
      g.visible = k > 0;
    });
  }

  private buildTray() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xfff0df, 0x48322a, 1.65));
    const rim = new THREE.DirectionalLight(0xb9dbff,1.8);
    rim.position.set(3,4,-4);s.add(rim);
    const key = new THREE.DirectionalLight(0xffd9a0, 2.4);
    key.position.set(-3, 8, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4 });
    s.add(key);
    // felt
    const feltTex = (() => {
      const c = document.createElement('canvas');
      c.width = 768; c.height = 512;
      const g = c.getContext('2d')!;
      g.scale(3,2);
      const velvet = g.createRadialGradient(128,117,6,128,128,168);
      velvet.addColorStop(0,'#742b39');velvet.addColorStop(.68,'#491825');velvet.addColorStop(1,'#1c0814');
      g.fillStyle = velvet;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,200,180'},${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2); }
      g.strokeStyle = 'rgba(245,193,118,.57)'; g.lineWidth = 1;
      g.strokeRect(6,7,244,242); g.strokeRect(9,10,238,236);
      for (let i=0;i<4;i++) {
        g.beginPath();
        g.moveTo(9,48);g.quadraticCurveTo(9,10,47,10);
        g.moveTo(12,12);g.bezierCurveTo(43,14,30,39,20,28);
        g.bezierCurveTo(12,15,37,12,30,24);g.stroke();
        g.translate(256,0);g.rotate(Math.PI/2);
      }
      g.translate(128,128);g.scale(.64,1);
      for (const r of [66,70]) {g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();}
      for (let i=0;i<8;i++){
        g.beginPath();g.moveTo(0,-62);g.lineTo(16,-22);g.lineTo(0,-6);g.lineTo(-16,-22);g.closePath();g.stroke();
        g.rotate(Math.PI/4);
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(TRAY.w, TRAY.d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1 }));
    felt.receiveShadow = true;
    s.add(felt);
    const wood = getWoodMaterial('dark');
    const bronze = new THREE.MeshStandardMaterial({color:0xc79552,metalness:.59,roughness:.36});
    const t = 0.35;
    for (const [x, z, w, d] of [[0, -TRAY.d / 2 - t / 2, TRAY.w + 2 * t, t], [0, TRAY.d / 2 + t / 2, TRAY.w + 2 * t, t], [-TRAY.w / 2 - t / 2, 0, t, TRAY.d], [TRAY.w / 2 + t / 2, 0, t, TRAY.d]] as const) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w,.5,d,2,.07), wood);
      m.position.set(x, 0.25, z);
      m.castShadow = m.receiveShadow = true;
      s.add(m);
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(w>1?w:.045,.018,d>1?d:.045),bronze);
      inlay.position.set(x,.5,z);s.add(inlay);
    }
    for(const x of [-1,1]) for(const z of [-1,1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.13,.21,.08,8),bronze);
      cap.position.set(x*(TRAY.w+t)/2,.53,z*(TRAY.d+t)/2);s.add(cap);
    }
  }

  resize() {
    // on-screen size (includes CSS zoom on large screens), so the drawing buffer stays sharp
    const r = this.canvas.getBoundingClientRect();
    const w = Math.round(r.width) || 320, h = Math.round(r.height) || 200;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.zoom = this.stage ? Math.min(1.3, this.camera.aspect * 0.68) : Math.min(1.09, this.camera.aspect / 1.45);
    this.camera.updateProjectionMatrix();
  }

  render() { this.renderer.render(this.scene, this.camera); }

  private clear() {
    this.finish?.();
    this.finish = undefined;
    for (const d of this.dice) {
      this.scene.remove(d);
      for (const mat of d.material as THREE.Material[]) mat.dispose();
    }
    this.dice = [];
    for (const g of this.glows) g.visible = false;
  }

  /**
   * Plays a throw ending on the given (server-decided) faces.
   * speed: 1 normal, 2.5 accelerated, 0 = skip (dice appear already settled).
   */
  async roll(roll: TrayRoll[], speed: number, onImpact?: () => void, onTiming?: (ms: number) => void): Promise<void> {
    await this.ready;
    if (this.disposed) { onTiming?.(0); return; }
    cancelAnimationFrame(this.raf);
    this.clear();
    const all = roll.flatMap(({rolls, group}) => rolls.map(r => ({...r, group}))).slice(0, 12);
    if (!all.length) { onTiming?.(0); this.render(); return; }
    const sim = simulateThrow(all.length);
    const corrections = all.map((r, i) => correctionFor(sim.finalQ[i]!, r.face));
    this.dice = all.map((r) => {
      const m = new THREE.Mesh(this.geo, dieMaterials(r.die).map(mat=>{
        const copy=mat.clone(); copy.emissiveMap=copy.map; return copy;
      }));
      m.castShadow = true;
      this.scene.add(m);
      return m;
    });
    const q = new THREE.Quaternion();
    // on the stage the dice come to rest on the centre of the circle (the tray keeps its walls in view instead)
    let cx = 0, cz = 0;
    if (this.stage) for (const tr of sim.tracks) { cx += tr[(sim.frameCount - 1) * 7]! / all.length; cz += tr[(sim.frameCount - 1) * 7 + 2]! / all.length; }
    const place = (frame: number) => {
      this.dice.forEach((m, i) => {
        const tr = sim.tracks[i]!, o = frame * 7;
        m.position.set(tr[o]! - cx, tr[o + 1]!, tr[o + 2]! - cz);
        q.set(tr[o + 3]!, tr[o + 4]!, tr[o + 5]!, tr[o + 6]!);
        m.quaternion.copy(q).multiply(corrections[i]!);
      });
    };
    const illuminate = (frames: number) => all.forEach((r,i)=>{
      const top = (this.dice[i].material as THREE.MeshStandardMaterial[])[r.face];
      top.emissive.setHex(r.group==='defense'?0xbadfff:0xffc477);
      const elapsed = Math.max(0, frames - (r.group === 'defense' ? 7 : 0));
      top.emissiveIntensity = .33 * Math.min(elapsed/4, 1) + .36 * Math.sin(Math.PI * Math.min(1, elapsed / 11));
    });
    if (speed <= 0) {
      place(sim.frameCount - 1); illuminate(18);
      this.showGlows(all, 1);
      if (this.rune) { this.rune.material.opacity = 0.5; this.flare!.intensity = 4; }
      this.render(); onTiming?.(0); onImpact?.(); return;
    }
    this.showGlows(all, 0);
    // Trigger felt impact on actual first contact, independently of throw length.
    let impact = 0;
    while (impact < sim.frameCount-1 && sim.tracks.every(track=>track[impact*7+1] > DIE_SIZE*.72)) impact++;
    const settle = sim.frameCount - 6;
    onTiming?.((sim.frameCount + 12) / 60 / speed * 1000); // when the promise resolves: a blow can be timed to land then
    // the stage keeps its sparks and rune alive while the overlay fades out; the promise still resolves on settle
    const tail = this.stage ? 120 : 12;
    return new Promise<void>((resolve) => {
      this.finish = resolve;
      const start = performance.now();
      let impacted = false, burst = false, last = start;
      const tick = () => {
        if (this.disposed) return resolve();
        const now = performance.now();
        const f = Math.floor(((now - start) / 1000) * 60 * speed);
        place(Math.min(sim.frameCount - 1, f));
        if (f >= settle) {
          if (!burst) { burst = true; this.burst(); }
          illuminate(f - settle);
          this.showGlows(all, Math.min(1, (f - settle) / 8));
        }
        this.animateStage((now - start) / 1000, impact / 60 / speed, settle / 60 / speed, (now - last) / 1000);
        last = now;
        this.render();
        if (!impacted && f >= impact) { impacted = true; onImpact?.(); }
        if (f >= sim.frameCount + 12) resolve();
        if (f >= sim.frameCount + tail) return;
        this.raf = requestAnimationFrame(tick);
      };
      tick();
    });
  }

  dispose() {
    this.disposed = true;
    this.observer.disconnect();
    cancelAnimationFrame(this.raf);
    this.clear();
    this.geo.dispose();
    this.scene.traverse(o=>{
      if(o instanceof THREE.Mesh){
        o.geometry.dispose();
        if(o.material!==getWoodMaterial('dark')) {o.material.map?.dispose();o.material.dispose();}
      }
      if(o instanceof THREE.DirectionalLight) o.shadow.dispose();
    });
    this.sparks?.geometry.dispose();
    this.sparks?.material.dispose();
    this.glowTex?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
