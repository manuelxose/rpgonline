/** Dice tray: its own small WebGL view where recorded Rapier throws are played back. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
  private readonly observer = new ResizeObserver(() => {
    if (this.disposed) return;
    this.resize();
    this.render();
  });

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera.position.set(0, 9.5, 6.2);
    this.camera.lookAt(0, 0, 0.3);
    this.buildTray();
    this.resize();
    this.render();
    this.observer.observe(canvas);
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
    this.camera.zoom = Math.min(1.09, this.camera.aspect / 1.45);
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
  }

  /**
   * Plays a throw ending on the given (server-decided) faces.
   * speed: 1 normal, 2.5 accelerated, 0 = skip (dice appear already settled).
   */
  async roll(roll: TrayRoll[], speed: number, onImpact?: () => void): Promise<void> {
    await this.ready;
    if (this.disposed) return;
    cancelAnimationFrame(this.raf);
    this.clear();
    const all = roll.flatMap(({rolls, group}) => rolls.map(r => ({...r, group}))).slice(0, 12);
    if (!all.length) { this.render(); return; }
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
    const place = (frame: number) => {
      this.dice.forEach((m, i) => {
        const tr = sim.tracks[i]!, o = frame * 7;
        m.position.set(tr[o]!, tr[o + 1]!, tr[o + 2]!);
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
    if (speed <= 0) { place(sim.frameCount - 1); illuminate(18); this.render(); onImpact?.(); return; }
    // Trigger felt impact on actual first contact, independently of throw length.
    let impact = 0;
    while (impact < sim.frameCount-1 && sim.tracks.every(track=>track[impact*7+1] > DIE_SIZE*.72)) impact++;
    return new Promise<void>((resolve) => {
      this.finish = resolve;
      const start = performance.now();
      let impacted = false;
      const tick = () => {
        if (this.disposed) return resolve();
        const f = Math.floor(((performance.now() - start) / 1000) * 60 * speed);
        place(Math.min(sim.frameCount - 1, f));
        if(f>=sim.frameCount-6) illuminate(f-sim.frameCount+6);
        this.render();
        if (!impacted && f >= impact) { impacted = true; onImpact?.(); }
        if (f >= sim.frameCount + 12) return resolve();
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
    this.renderer.dispose();
  }
}
