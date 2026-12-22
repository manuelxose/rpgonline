/**
 * Figures that are plants: the root Morvane grows over the bridge and the hearts of sap. They have no skeleton; they grow, breathe,
 * flinch and burst in the shader of roots.ts, always driven by the board (Miniature.play), never on their own.
 */
import * as THREE from 'three';
import type { AnimHandle, Miniature, MiniatureKind, OneShotAnim, Quality } from './contracts';
import { V, barkMaterial, livingDepth, merged, rng, rootTube, rootUniforms } from './roots';
import { fbm } from './textures';

const GROW = 1.9, BREAK = 1.25, FADE = 1.6;

/** Wood torn apart: long splinters and bark plates that fly, bounce once on `floor` and sink. */
function splinters(count: number, mat: THREE.Material, seed: number) {
  const g = merged([rootTube([V(0, -0.13, 0), V(0.012, 0, 0.01), V(0, 0.15, 0)], { r0: 0.034, r1: 0.006, seed, sides: 5, density: 9, ridge: 0.3 }), rootTube([V(0.02, -0.09, 0.02), V(0.03, 0.09, 0.03)], { r0: 0.018, r1: 0.003, seed: seed + 1, sides: 4, density: 9 })]);
  const mesh = new THREE.InstancedMesh(g, mat, count), r = rng(seed);
  mesh.castShadow = true; mesh.frustumCulled = false; mesh.visible = false;
  const bits = Array.from({ length: count }, () => ({ p: V(0, 0, 0), v: V(0, 0, 0), a: V(r() * 6, r() * 6, r() * 6), w: V((r() - 0.5) * 17, (r() - 0.5) * 17, (r() - 0.5) * 17), s: 0.55 + r() * 1.5 }));
  const pose = new THREE.Object3D();
  let t = Infinity;
  return {
    mesh,
    burst(height: number, power: number) {
      t = 0; mesh.visible = true;
      for (const b of bits) { const a = r() * 6.283, d = r() * 0.24; b.p.set(Math.cos(a) * d, 0.1 + r() * height, Math.sin(a) * d); const s = power * (0.5 + r()); b.v.set(Math.cos(a) * s, 1.1 + r() * 2.6 * power * 0.6, Math.sin(a) * s); }
    },
    update(dt: number) {
      if (t > BREAK + FADE) { mesh.visible = false; return; }
      t += dt;
      const gone = Math.max(0, 1 - Math.max(0, t - BREAK) / FADE);
      bits.forEach((b, i) => {
        b.v.y -= 8.5 * dt; b.p.addScaledVector(b.v, dt); b.a.addScaledVector(b.w, dt);
        if (b.p.y < 0.05 && Math.hypot(b.p.x, b.p.z) < 0.62) { b.p.y = 0.05; b.v.y *= -0.3; b.v.x *= 0.5; b.v.z *= 0.5; b.w.multiplyScalar(0.45); } // past the tread it falls into the ravine
        pose.position.copy(b.p); pose.rotation.set(b.a.x, b.a.y, b.a.z); pose.scale.setScalar(b.s * gone); pose.updateMatrix(); mesh.setMatrixAt(i, pose.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { g.dispose(); mesh.dispose(); },
  };
}

export const isPlant = (defId: string): defId is 'bridge_root' | 'sap_heart' => defId === 'bridge_root' || defId === 'sap_heart';

export function plantFigure(kind: 'bridge_root' | 'sap_heart', opts: { quality?: Quality; seed?: number }): Miniature {
  const heart = kind === 'sap_heart', seed = opts.seed ?? 1, r = rng(seed * 97 + (heart ? 5 : 1)), low = opts.quality === 'low';
  const live = rootUniforms(heart ? 0x2fe0a4 : 0x8fc648), SAP = heart ? 0x46ffc2 : 0xb9e86a;
  const calm = heart ? 1.5 : 0.75;
  live.pulse.value = heart ? 0.8 : 0.45;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const parts: THREE.BufferGeometry[] = [], sides = low ? 6 : 9;
  const add = (pts: THREE.Vector3[], r0: number, r1: number, from: number, to: number) => parts.push(rootTube(pts, { r0, r1, from, to, seed: Math.floor(r() * 9999) + 1, sides, density: low ? 6 : 11, ridge: 0.24 }));
  const height = heart ? 1.35 : 1.42;
  if (heart) {
    // roots that rise from the floor, close round the organ like fingers and go on up
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + r() * 0.3, tw = 0.7 + r() * 0.5, p = (k: number, rad: number, h: number) => V(Math.cos(a + tw * k) * rad, h, Math.sin(a + tw * k) * rad);
      add([p(-0.5, 0.72 + r() * 0.12, -0.08), p(-0.2, 0.44, 0.06), p(0.15, 0.27, 0.27), p(0.5, 0.36, 0.55), p(0.9, 0.35, 0.86), p(1.2, 0.2, 1.1), p(1.7, 0.1 + r() * 0.1, 1.26 + r() * 0.2)], 0.085 + r() * 0.035, 0.018, r() * 0.12, 0.85 + r() * 0.15);
    }
  } else {
    // a braid as thick as a man that shuts the tread, and claws gripping the bridge round it
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + r() * 0.4, tw = 2.4 + r() * 0.7, lean = 0.1 + r() * 0.16, pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) { const t = k / 8, rad = 0.2 * (1 - t * 0.45) + 0.12 * Math.sin(t * 3.1) + (t > 0.75 ? (t - 0.75) * 1.3 : 0); pts.push(V(Math.cos(a + tw * t) * rad + lean * t * t * Math.cos(a), t * (0.98 + r() * 0.12) * height * (0.72 + 0.28 * ((i * 7) % 6) / 5) - 0.1, Math.sin(a + tw * t) * rad + lean * t * t * Math.sin(a))); }
      add(pts, 0.145 + r() * 0.05, 0.02, r() * 0.1, 0.8 + r() * 0.2);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + r() * 0.5, l = 0.4 + r() * 0.24, h = 0.16 + r() * 0.24, b = a + (r() - 0.5) * 1.1;
      add([V(Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12), V(Math.cos(a) * l * 0.55, h, Math.sin(a) * l * 0.55), V(Math.cos(b) * l, h * 0.55, Math.sin(b) * l), V(Math.cos(b) * l * 1.16, -0.12, Math.sin(b) * l * 1.16)], 0.07, 0.014, 0.1 + r() * 0.2, 0.7 + r() * 0.3);
    }
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, h = 0.35 + r() * 0.75, d = 0.2; add([V(Math.cos(a) * d * 0.4, h, Math.sin(a) * d * 0.4), V(Math.cos(a) * d * 1.3, h + 0.06, Math.sin(a) * d * 1.3), V(Math.cos(a) * d * 2, h + 0.2, Math.sin(a) * d * 2)], 0.034, 0.003, 0.65, 0.95); } // thorns
  }
  const mat = barkMaterial({ moss: heart ? 0.25 : 0.35, tint: heart ? 0xb8a898 : 0xe0d4c4, living: live });
  const mesh = new THREE.Mesh(merged(parts), mat);
  mesh.customDepthMaterial = livingDepth(live);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  body.add(mesh);

  // the organ: a wet, veined heart; light goes through it and swells with each beat
  let organ: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial> | null = null;
  const beat = { value: 0 }, alive = { value: 1 };
  if (heart) {
    const g = new THREE.IcosahedronGeometry(0.27, low ? 8 : 24), p = g.getAttribute('position') as THREE.BufferAttribute, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const lobe = 1 + 0.16 * Math.max(0, v.y) * Math.cos(Math.atan2(v.z, v.x) * 2) - 0.12 * Math.max(0, -v.y) + 0.28 * Math.pow(Math.max(0, -v.y), 2.5);
      const vein = Math.abs(fbm(v.x * 3.2 + 9, v.y * 3.2 + v.z * 2.3, 256, 7, 3) - 0.5), fold = fbm(v.x * 2 + 4, v.z * 2 + v.y, 256, 12, 3) - 0.5;
      v.multiplyScalar(0.27 * lobe * (1 + fold * 0.24 + Math.max(0, 0.07 - vein) * 1.1));
      p.setXYZ(i, v.x, v.y * 1.18, v.z);
    }
    g.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ color: 0x3f2a20, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: 0xffffff });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { hBeat: beat, hAlive: alive, hCol: { value: new THREE.Color(SAP) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float hBeat; varying vec3 vO;')
        .replace('#include <begin_vertex>', 'vO = position; vec3 transformed = position * (1.0 + hBeat * (0.1 + 0.06 * sin(position.y * 22.0)));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform float hBeat, hAlive; uniform vec3 hCol; varying vec3 vO;
        float hh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float hn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <emissivemap_fragment>', `
          float veins = 1.0 - smoothstep(0.0, 0.075, abs(hn(vO * 12.0) * 0.65 + hn(vO * 25.0) * 0.35 - 0.5));
          float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
          totalEmissiveRadiance = hCol * hAlive * (veins * (0.7 + 2.2 * hBeat) + 0.1 + 0.3 * hBeat + rim * 0.35);
          diffuseColor.rgb *= 0.35 + 0.65 * hAlive;`);
    };
    organ = new THREE.Mesh(g, m);
    organ.position.y = 0.62; organ.castShadow = true;
    body.add(organ);
  }

  const bits = splinters(low ? 14 : heart ? 26 : 38, barkMaterial({ tint: 0xffecd4 }), seed + 3);
  root.add(bits.mesh);
  // drops of sap
  const N = low ? 0 : 40, dropPos = new Float32Array(Math.max(1, N) * 3).fill(-99), dropV = Array.from({ length: N }, () => V(0, 0, 0)), dropG = new THREE.BufferGeometry();
  dropG.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const dropM = new THREE.PointsMaterial({ color: new THREE.Color(SAP).multiplyScalar(1.6), size: 0.04, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const drops = new THREE.Points(dropG, dropM); drops.frustumCulled = false; drops.visible = false;
  root.add(drops);
  let dropT = Infinity;
  const spill = (n: number, power: number, h: number) => {
    dropT = 0; drops.visible = N > 0;
    for (let i = 0; i < N; i++) { const a = r() * 6.283, s = power * (0.3 + r()); dropPos.set(i < n ? [Math.cos(a) * 0.15, h * (0.4 + r() * 0.7), Math.sin(a) * 0.15] : [0, -99, 0], i * 3); dropV[i]!.set(Math.cos(a) * s, 0.8 + r() * 2.2 * power, Math.sin(a) * s); }
  };

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2), ringMat);
  ring.position.y = 0.03; ring.visible = false; root.add(ring);
  const muzzle = new THREE.Object3D(); muzzle.position.y = height * 0.6; root.add(muzzle);

  let shot: { anim: OneShotAnim; t: number; dur: number; at: number; hit: () => void; end: () => void; struck: boolean } | null = null;
  let dead = false, selected = false, hold = 0, off = seed * 0.37, gone = 0;
  const glow = live.glow.value.clone();
  const finish = () => { const s = shot; shot = null; if (s) { if (!s.struck) s.hit(); s.end(); } };
  return {
    kind: kind as unknown as MiniatureKind, root, ring, height, muzzle,
    update(dt, time) {
      if (hold > 0) { hold -= dt; return; }
      live.time.value = time + off;
      live.hurt.value = Math.max(0, live.hurt.value - dt * 3.2);
      const k = ((time + off) * (dead ? 0 : 0.95)) % 1; // lub-dub
      beat.value = dead ? 0 : Math.exp(-k * 9) + 0.6 * Math.exp(-Math.abs(k - 0.26) * 14);
      let g = calm;
      if (shot) {
        shot.t += dt;
        const p = Math.min(1, shot.t / shot.dur);
        if (!shot.struck && shot.t >= shot.at) { shot.struck = true; shot.hit(); }
        if (shot.anim === 'entrance') { live.grow.value = 1 - Math.pow(1 - p, 2.2); g = calm + 1.8 * (1 - p); organ?.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(p, 0.45, 1))); }
        else if (shot.anim === 'death') { live.grow.value = Math.max(0, 1 - p * 1.25); alive.value = 1 - p; organ?.scale.set(1 - p * 0.65, Math.max(0.05, 1 - p * 0.8), 1 - p * 0.65); if (organ) organ.position.y = 0.62 * (1 - p * 0.8); g = calm * (1 - p) + (p < 0.12 ? 4 : 0); }
        else if (shot.anim === 'heal') g = calm + 2.4 * Math.sin(p * Math.PI);
        if (p >= 1) finish();
      }
      if (dead && !shot) { gone += dt; if (gone > FADE) root.visible = false; }
      live.glow.value.copy(glow).multiplyScalar(g * 0.5);
      bits.update(dt);
      if (dropT < 1.5) {
        dropT += dt;
        for (let i = 0; i < N; i++) { const v = dropV[i]!; v.y -= 5.5 * dt; dropPos[i * 3]! += v.x * dt; dropPos[i * 3 + 1]! += v.y * dt; dropPos[i * 3 + 2]! += v.z * dt; }
        dropG.getAttribute('position').needsUpdate = true; dropM.opacity = Math.max(0, 1 - dropT / 1.5);
      } else drops.visible = false;
    },
    setLocomotion: () => undefined,
    freeze(s) { hold = Math.max(hold, s); },
    leadTime: (anim) => (anim === 'cast' ? 0.8 : 0.35) * 0.3,
    play(anim, speed = 1): AnimHandle {
      finish();
      const dur = (anim === 'entrance' ? GROW : anim === 'death' ? BREAK : anim === 'heal' ? 0.9 : anim === 'cast' || anim === 'roar' ? 0.8 : 0.35) / speed;
      if (anim === 'entrance') { live.grow.value = 0; organ?.scale.setScalar(0.001); dead = false; gone = 0; alive.value = 1; root.visible = body.visible = true; if (organ) organ.position.y = 0.62; bits.burst(0.15, 0.55); }
      if (anim === 'hit' || anim === 'stagger' || anim === 'block' || anim === 'dodge') { live.hurt.value = anim === 'hit' || anim === 'stagger' ? 1 : 0.35; if (anim !== 'dodge' && anim !== 'block') spill(anim === 'stagger' ? 22 : 12, 0.8, height * 0.7); }
      if (anim === 'death') { bits.burst(height * 0.85, 1.35); spill(N, 1.4, height); live.hurt.value = 1; }
      return ((): AnimHandle => {
        let hit!: () => void, end!: () => void;
        const impact = new Promise<void>((ok) => (hit = ok)), done = new Promise<void>((ok) => (end = ok));
        shot = { anim, t: 0, dur, at: anim === 'entrance' ? dur * 0.55 : dur * 0.3, hit, end, struck: false };
        return { impact, done };
      })();
    },
    setDowned: () => undefined,
    // after a break the remains fade by themselves; a figure already dead when first seen was never there
    setDead: () => { if (!dead && live.grow.value > 0.99) root.visible = false; dead = true; },
    setSelected(on, color) { selected = on; ring.visible = on; if (color !== undefined) ringMat.color.setHex(color); },
    setHighlight(color) { ring.visible = selected || color !== null; if (color !== null) ringMat.color.setHex(color); },
    dispose() {
      finish();
      mesh.geometry.dispose(); mat.dispose(); (mesh.customDepthMaterial as THREE.Material).dispose(); (bits.mesh.material as THREE.Material).dispose(); bits.dispose();
      organ?.geometry.dispose(); organ?.material.dispose(); dropG.dispose(); dropM.dispose(); ring.geometry.dispose(); ringMat.dispose(); root.removeFromParent();
    },
  };
}
