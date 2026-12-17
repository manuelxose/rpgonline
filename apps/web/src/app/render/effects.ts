/** Short-lived combat effects. Kept restrained: small particle counts, additive sprites, no bloom. */
import * as THREE from 'three';
import { flameSprite, softSprite } from './art/textures';

export type ProjectileKind = 'arrow' | 'bolt' | 'fire' | 'ember' | 'holy' | 'frost';
export type BurstKind = 'hit' | 'crit' | 'block' | 'magic' | 'fire' | 'frost' | 'heal' | 'holy' | 'dust' | 'poison' | 'shield' | 'summon' | 'death';

const BURST: Record<BurstKind, { color: number; count: number; speed: number; life: number; size: number; up: number; tex?: 'flame' }> = {
  hit: { color: 0xd8a070, count: 14, speed: 1.6, life: 0.45, size: 0.09, up: 0.6 },
  crit: { color: 0xffd27a, count: 26, speed: 2.4, life: 0.6, size: 0.12, up: 0.8 },
  block: { color: 0xbfd0e0, count: 12, speed: 1.4, life: 0.35, size: 0.08, up: 0.4 },
  magic: { color: 0x7fb0ff, count: 22, speed: 1.5, life: 0.7, size: 0.12, up: 0.6 },
  fire: { color: 0xff7a2a, count: 34, speed: 1.8, life: 0.8, size: 0.22, up: 1.4, tex: 'flame' },
  frost: { color: 0xbfe6ff, count: 30, speed: 2.0, life: 0.8, size: 0.12, up: 0.3 },
  heal: { color: 0x8fe8a0, count: 18, speed: 0.5, life: 1.1, size: 0.1, up: 1.2 },
  holy: { color: 0xffe2a0, count: 22, speed: 0.8, life: 1.0, size: 0.12, up: 1.4 },
  dust: { color: 0x8a7f70, count: 12, speed: 0.6, life: 0.7, size: 0.18, up: 0.3 },
  poison: { color: 0x8fd060, count: 14, speed: 0.5, life: 0.9, size: 0.12, up: 0.7 },
  shield: { color: 0x9fc8ff, count: 16, speed: 0.9, life: 0.6, size: 0.1, up: 0.5 },
  summon: { color: 0xff6a1a, count: 30, speed: 1.0, life: 1.2, size: 0.18, up: 1.6, tex: 'flame' },
  death: { color: 0x5a5048, count: 20, speed: 0.7, life: 1.2, size: 0.2, up: 0.6 },
};

interface Live { update(dt: number): boolean; dispose(): void }

export class Effects {
  private live: Live[] = [];
  readonly group = new THREE.Group();
  /** 0..1 multiplier from settings (reduced motion lowers particle counts). */
  intensity = 1;

  /** Fixed pool: adding/removing lights at runtime would force shader recompiles (hitches). */
  private lightPool: { light: THREE.PointLight; busy: boolean }[] = [];

  constructor(private scene: THREE.Scene, private camera: THREE.Camera) {
    scene.add(this.group);
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 5, 2);
      this.group.add(light);
      this.lightPool.push({ light, busy: false });
    }
  }

  private acquireLight(color: number): { light: THREE.PointLight; release: () => void } | null {
    const slot = this.lightPool.find((s) => !s.busy);
    if (!slot) return null;
    slot.busy = true;
    slot.light.color.setHex(color);
    return { light: slot.light, release: () => { slot.busy = false; slot.light.intensity = 0; } };
  }

  update(dt: number) {
    this.live = this.live.filter((l) => { const alive = l.update(dt); if (!alive) l.dispose(); return alive; });
  }

  burst(at: THREE.Vector3, kind: BurstKind) {
    const c = BURST[kind];
    const n = Math.max(3, Math.round(c.count * this.intensity));
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const a = Math.random() * Math.PI * 2, s = c.speed * (0.4 + Math.random() * 0.6);
      vel.set([Math.cos(a) * s, c.up * (0.5 + Math.random()), Math.sin(a) * s], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: c.tex === 'flame' ? flameSprite() : softSprite(), color: c.color, size: c.size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.group.add(pts);
    let t = 0;
    this.live.push({
      update: (dt) => {
        t += dt;
        for (let i = 0; i < n; i++) {
          vel[i * 3 + 1] = vel[i * 3 + 1]! - (kind === 'heal' || kind === 'holy' || kind === 'summon' ? -0.2 : 2.5) * dt;
          for (let k = 0; k < 3; k++) pos[i * 3 + k] = pos[i * 3 + k]! + vel[i * 3 + k]! * dt;
        }
        (geo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
        mat.opacity = Math.max(0, 1 - t / c.life);
        return t < c.life;
      },
      dispose: () => { this.group.remove(pts); geo.dispose(); mat.dispose(); },
    });
  }

  /** Flies a projectile from a to b; resolves on arrival. */
  projectile(a: THREE.Vector3, b: THREE.Vector3, kind: ProjectileKind, speed = 1): Promise<void> {
    const obj = new THREE.Group();
    let lightSlot: ReturnType<Effects['acquireLight']> = null;
    const color = { arrow: 0xc9b89a, bolt: 0x7fb0ff, fire: 0xff7a2a, ember: 0xff8a3a, holy: 0xffe2a0, frost: 0xbfe6ff }[kind];
    if (kind === 'arrow') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a4a2e }));
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 }));
      head.position.z = 0.29;
      obj.add(shaft, head);
    } else {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: kind === 'fire' || kind === 'ember' ? flameSprite() : softSprite(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      const s = kind === 'fire' ? 0.7 : 0.4;
      spr.scale.set(s, s, 1);
      obj.add(spr);
      lightSlot = this.acquireLight(color);
      if (lightSlot) lightSlot.light.intensity = kind === 'fire' ? 4 : 2;
    }
    this.group.add(obj);
    const dist = a.distanceTo(b);
    const dur = Math.max(0.18, dist / (kind === 'arrow' ? 14 : 8)) / speed;
    const arc = kind === 'arrow' ? dist * 0.08 : kind === 'fire' ? dist * 0.18 : 0.1;
    let t = 0, trail = 0;
    const p = new THREE.Vector3(), prev = a.clone();
    return new Promise<void>((resolve) => {
      this.live.push({
        update: (dt) => {
          t += dt;
          const k = Math.min(1, t / dur);
          p.lerpVectors(a, b, k);
          p.y += Math.sin(k * Math.PI) * arc;
          obj.position.copy(p);
          lightSlot?.light.position.copy(p);
          if (kind === 'arrow') obj.lookAt(p.clone().add(p.clone().sub(prev)));
          prev.copy(p);
          trail += dt;
          if (kind !== 'arrow' && trail > 0.03 && this.intensity > 0.5) { trail = 0; this.spark(p, color); }
          if (k >= 1) { resolve(); return false; }
          return true;
        },
        dispose: () => { this.group.remove(obj); obj.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); lightSlot?.release(); },
      });
    });
  }

  private spark(at: THREE.Vector3, color: number) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    spr.position.copy(at);
    spr.scale.set(0.22, 0.22, 1);
    this.group.add(spr);
    let t = 0;
    this.live.push({
      update: (dt) => { t += dt; spr.material.opacity = 1 - t / 0.35; spr.scale.setScalar(0.22 * (1 - t / 0.5)); return t < 0.35; },
      dispose: () => { this.group.remove(spr); spr.material.dispose(); },
    });
  }

  /** Rising, fading text (damage numbers, "Fallo", "+3"). */
  floatText(at: THREE.Vector3, text: string, color: string, big = false) {
    const c = document.createElement('canvas');
    const font = `700 ${big ? 64 : 52}px Cinzel, Georgia, serif`;
    let g = c.getContext('2d')!;
    g.font = font;
    // canvas grows with the label so long words ("¡BLOQUEADO!") are not clipped
    c.width = Math.max(256, Math.ceil(g.measureText(text).width) + 24); c.height = 96;
    g = c.getContext('2d')!;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(10,8,8,0.9)';
    g.strokeText(text, c.width / 2, 50);
    g.fillStyle = color;
    g.fillText(text, c.width / 2, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.renderOrder = 20;
    const s = big ? 1.15 : 0.9;
    spr.scale.set(s * c.width / 256, s * 0.375, 1);
    spr.position.copy(at);
    this.group.add(spr);
    let t = 0;
    const y0 = at.y;
    this.live.push({
      update: (dt) => {
        t += dt;
        spr.position.y = y0 + Math.min(1, t * 1.6) * 0.55;
        spr.material.opacity = t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.5);
        return t < 1.6;
      },
      dispose: () => { this.group.remove(spr); tex.dispose(); spr.material.dispose(); },
    });
  }

  /** Expanding ground ring (area spells, boss slam, shields). */
  ring(at: THREE.Vector3, radius: number, color: number, dur = 0.6) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(at).setY(at.y + 0.03);
    this.group.add(m);
    let t = 0;
    this.live.push({
      update: (dt) => { t += dt; const k = t / dur; m.scale.setScalar(0.1 + k * radius); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; return k < 1; },
      dispose: () => { this.group.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); },
    });
  }

  /** Brief light flash (fireball, boss slam). */
  flash(at: THREE.Vector3, color: number, power = 8, dur = 0.4) {
    const slot = this.acquireLight(color);
    if (!slot) return;
    slot.light.position.copy(at).setY(at.y + 0.8);
    let t = 0;
    this.live.push({
      update: (dt) => { t += dt; slot.light.intensity = power * Math.max(0, 1 - t / dur); return t < dur; },
      dispose: () => slot.release(),
    });
  }

  dispose() { this.live.forEach((l) => l.dispose()); this.live = []; this.scene.remove(this.group); void this.camera; }
}
