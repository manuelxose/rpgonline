/**
 * The Ember Crow: a burnt raven that never lands. Every feather is its own curved blade over a sculpted body, and the coals it
 * carries glow through the tips. Wings beat from the shoulder with the hand trailing; all of it is driven by the board (Miniature.play).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AnimHandle, Miniature, MiniatureKind, OneShotAnim } from './contracts';
import { V, rng } from './roots';

const { lerp, smoothstep } = THREE.MathUtils;
const ALTITUDE = 0.66, INK = new THREE.Color(0x17161d), SHEEN = new THREE.Color(0x2b3040), HORN = new THREE.Color(0x0b0a0b), CLAW = new THREE.Color(0x35302c);

/** A mesh from a grid of points, with the tint and the ember of each. */
function sheet(rows: { p: THREE.Vector3; c: THREE.Color; e: number }[][]) {
  const pos: number[] = [], col: number[] = [], emb: number[] = [], idx: number[] = [], w = rows[0]!.length;
  for (const row of rows) for (const { p, c, e } of row) { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); emb.push(e); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new THREE.BufferGeometry().setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aEmber', new THREE.Float32BufferAttribute(emb, 1));
  g.computeVertexNormals();
  return g;
}

/** One feather from `o`, pointing `a` radians back from the span: quill raised, vanes falling to both sides, tip frayed by fire. */
function feather(o: THREE.Vector3, a: number, len: number, width: number, ember: number, sag: number, r: () => number) {
  const d = V(Math.cos(a), 0, -Math.sin(a)), n = V(Math.sin(a), 0, Math.cos(a)), burn = 0.55 + r() * 0.3, S = 6;
  return sheet(Array.from({ length: S + 1 }, (_, i) => {
    const s = i / S, half = width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.86)), 0.6) * (s > 0.9 ? 0.75 : 1), e = ember * smoothstep(s, burn, 1) * (0.4 + r() * 0.6);
    const c = INK.clone().lerp(SHEEN, 0.25 + 0.6 * (1 - s) * r()).lerp(HORN, smoothstep(s, burn, 1));
    return [-1, 0, 1].map((k) => ({ p: o.clone().addScaledVector(d, s * len).addScaledVector(n, k * half * (k < 0 ? 1.15 : 0.7)).add(V(0, (k ? -0.12 * half : 0.1 * width) - sag * s * s + (r() - 0.5) * 0.004, 0)), c, e }));
  }));
}

/** A sculpted tube: `sections` give z, height, half-width, half-height. */
function loft(sections: [number, number, number, number][], colour: THREE.Color, around = 12, ember = 0) {
  return sheet(sections.map(([z, y, w, h], i) => Array.from({ length: around + 1 }, (_, j) => {
    const a = (j / around) * Math.PI * 2, ruffle = 1 + 0.05 * Math.sin(j * 5.1 + i * 2.7);
    return { p: V(Math.sin(a) * w * ruffle, y - Math.cos(a) * h * ruffle, z), c: colour.clone().lerp(SHEEN, 0.35 * Math.max(0, -Math.cos(a))), e: ember * Math.max(0, Math.cos(a)) * (0.5 + 0.5 * Math.sin(j * 3 + i * 4)) };
  })));
}

export function crowFigure(opts: { seed?: number; castShadow?: boolean }): Miniature {
  const seed = opts.seed ?? 1, r = rng(seed * 131 + 7), glow = { value: 1 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms['uGlow'] = glow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEmber; varying float vEmber;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmber = aEmber;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow; varying float vEmber;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(vec3(0.9, 0.09, 0.01), vec3(1.7, 0.5, 0.09), vEmber) * vEmber * uGlow;
        totalEmissiveRadiance += vec3(0.05, 0.07, 0.1) * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);`);
  };
  mat.customProgramCacheKey = () => 'ember-crow';
  const mesh = (g: THREE.BufferGeometry[]) => { const m = new THREE.Mesh(mergeGeometries(g), mat); g.forEach((x) => x.dispose()); m.castShadow = opts.castShadow ?? true; m.frustumCulled = false; return m; };

  const root = new THREE.Group(), air = new THREE.Group(), trunk = new THREE.Group();
  root.add(air); air.add(trunk);
  const BODY: [number, number, number, number][] = [[-0.25, 0.015, 0.012, 0.01], [-0.19, 0.012, 0.045, 0.036], [-0.1, 0, 0.082, 0.074], [0, -0.008, 0.1, 0.096], [0.09, 0.004, 0.088, 0.09], [0.15, 0.03, 0.064, 0.068], [0.2, 0.052, 0.056, 0.056], [0.25, 0.058, 0.05, 0.05], [0.285, 0.052, 0.03, 0.032]];
  const girth = (z: number) => { const i = Math.max(1, BODY.findIndex((b) => b[0] >= z)), a = BODY[i - 1]!, b = BODY[i]!, k = (z - a[0]) / (b[0] - a[0]); return a.map((v, n) => lerp(v, b[n]!, k)); };
  // plumage: rows laid from the tail to the brow, each over the root of the one behind it
  const plumage = Array.from({ length: 15 }, (_, row) => { const z = -0.17 + row * 0.03, [, y, w, h] = girth(z), n = row > 11 ? 9 : 13, size = row > 10 ? 0.6 : 1; return Array.from({ length: n }, (_, i) => { const a = ((i + (row % 2) / 2) / n) * Math.PI * 2, belly = Math.max(0, -Math.cos(a)); return feather(V(0, 0, 0), Math.PI / 2, (0.066 + r() * 0.022) * size, 0.021 * size, 0.3 * belly * (r() > 0.6 ? 1 : 0), 0, r).rotateX(0.16 + r() * 0.12).translate(0, 0.97, 0).rotateZ(a).translate(0, -0.97 * Math.cos(a), 0).translate(0.97 * Math.sin(a) - Math.sin(a) * w!, y! + Math.cos(a) * h!, z); }); }).flat();
  trunk.add(mesh([
    loft(BODY, INK, 14), ...plumage,
    loft([[0.268, 0.052, 0.026, 0.026], [0.31, 0.05, 0.019, 0.022], [0.355, 0.04, 0.011, 0.014], [0.392, 0.022, 0.002, 0.003]], HORN, 8),
    ...[-1, 1].map((s) => { const g = new THREE.SphereGeometry(0.0075, 8, 6).translate(s * 0.045, 0.07, 0.252); const n = g.getAttribute('position').count; g.deleteAttribute('uv'); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aEmber', new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.7), 1)); return g; }),
    // shaggy throat and the fan of the tail
    ...Array.from({ length: 12 }, (_, i) => feather(V((i % 4 - 1.5) * 0.026, -0.03 - Math.floor(i / 4) * 0.016, 0.17 - Math.floor(i / 4) * 0.05), Math.PI / 2 + (i % 4 - 1.5) * 0.16, 0.085, 0.017, 0.25, 0.05, r)),
    ...Array.from({ length: 9 }, (_, i) => feather(V((i - 4) * 0.007, 0.014 + Math.abs(i - 4) * -0.002, -0.19), Math.PI / 2 + (i - 4) * -0.105, 0.25 - Math.abs(i - 4) * 0.012, 0.026, 0.9, 0.015, r)),
  ]));
  const legs = new THREE.Group();
  legs.position.set(0, -0.08, -0.02);
  legs.add(mesh([-1, 1].flatMap((s) => [
    loft([[0, 0, 0.018, 0.02], [-0.05, -0.02, 0.009, 0.009], [-0.1, -0.03, 0.006, 0.006]], CLAW, 6).translate(s * 0.036, 0, 0),
    ...[-0.5, 0, 0.5, 2.9].map((a) => loft([[0, 0, 0.006, 0.006], [-0.028, -0.004, 0.005, 0.005], [-0.05, -0.02, 0.001, 0.001]], CLAW, 5).rotateY(a).translate(s * 0.036, -0.03, -0.1)),
  ])));
  trunk.add(legs);

  // wings: `arm` turns at the shoulder and carries the secondaries, `hand` turns at the wrist and carries the primaries
  const wings = [1, -1].map((s) => {
    const arm = new THREE.Group(), hand = new THREE.Group(), side = new THREE.Group();
    side.scale.x = s; side.position.set(s * 0.05, 0.045, 0.07);
    const bone = (len: number, w: number) => loft([[0, 0, w, w * 0.8], [-len * 0.5, 0.012, w * 0.8, w * 0.6], [-len, 0, w * 0.45, w * 0.4]], INK, 8).rotateY(-Math.PI / 2);
    arm.add(mesh([bone(0.25, 0.034),
      ...Array.from({ length: 9 }, (_, i) => feather(V(0.015 + i * 0.029, -0.004, -0.012), Math.PI / 2 - 0.02 - i * 0.022, 0.2 + i * 0.004, 0.026, 0.7, 0.03, r)),
      ...Array.from({ length: 10 }, (_, i) => feather(V(0.01 + i * 0.026, 0.01, 0.004), Math.PI / 2 - 0.05 - i * 0.02, 0.115, 0.022, 0.12, 0.012, r)),
      ...Array.from({ length: 11 }, (_, i) => feather(V(0.005 + i * 0.024, 0.019, 0.016), Math.PI / 2 - 0.1, 0.06, 0.018, 0, 0.008, r))]));
    hand.position.x = 0.25;
    hand.add(mesh([bone(0.13, 0.017),
      ...Array.from({ length: 10 }, (_, i) => feather(V(0.012 + i * 0.0135, -0.004, -0.006), 1.42 - i * 0.135, 0.23 + Math.sin(i * 0.36) * 0.09, 0.021, 1, 0.022, r)),
      ...Array.from({ length: 8 }, (_, i) => feather(V(0.008 + i * 0.015, 0.009, 0.004), 1.35 - i * 0.13, 0.1, 0.017, 0.15, 0.01, r))]));
    arm.add(hand); side.add(arm); trunk.add(side);
    return { arm, hand };
  });

  // cinders it sheds as it flies
  const N = 14, cinders = Array.from({ length: N }, () => ({ p: V(0, -9, 0), v: V(0, 0, 0), t: 9 })), cp = new Float32Array(N * 3).fill(-9), cg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(cp, 3));
  const cm = new THREE.PointsMaterial({ color: new THREE.Color(3, 1, 0.25), size: 0.026, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), cloud = new THREE.Points(cg, cm);
  cloud.frustumCulled = false; root.add(cloud);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.position.y = 0.02; ring.visible = false; root.add(ring);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.04, 0.39); trunk.add(muzzle);

  let phase = r() * 6, loco = 'idle', effort = 0, selected = false, highlight: number | null = null, hold = 0, dead = false, gone = 0, next = 0;
  let shot: { anim: OneShotAnim; t: number; dur: number; at: number; struck: boolean; hit: () => void; done: () => void } | null = null;
  const finish = () => { const s = shot; shot = null; if (s) { if (!s.struck) s.hit(); s.done(); } };
  const refresh = () => { ring.visible = selected || highlight !== null; if (highlight !== null) (ring.material as THREE.MeshBasicMaterial).color.setHex(highlight); };

  const figure: Miniature = {
    kind: 'ember_crow' as unknown as MiniatureKind, root, ring, height: 1.3, muzzle,
    update(dt, time) {
      if (hold > 0) { hold -= dt; dt *= 0.05; }
      effort += ((loco === 'idle' ? 0 : 1) - effort) * Math.min(1, dt * 5);
      let y = ALTITUDE + Math.sin(time * 1.3 + seed) * 0.05, z = 0, x = Math.sin(time * 0.8 + seed * 2) * 0.05, pitch = lerp(-0.42, 0.12, effort), roll = Math.sin(time * 0.8 + seed * 2 + 1.5) * 0.14, fold = 0, rate = lerp(15, 19, effort), amp = lerp(0.72, 0.62, effort), claws = 0;
      if (shot) {
        shot.t += dt;
        const p = Math.min(1, shot.t / shot.dur), k = shot.at / shot.dur, bell = Math.sin(p * Math.PI);
        if (!shot.struck && shot.t >= shot.at) { shot.struck = true; shot.hit(); }
        if (shot.anim === 'death') { // wings give way and it goes down turning, coals and all
          const f = p * p; y = lerp(ALTITUDE, 0.07, Math.min(1, f * 1.25)); roll = f * 7.4; pitch = lerp(-0.4, 0.9, Math.min(1, p * 2)) * (1 - smoothstep(p, 0.8, 1)); fold = smoothstep(p, 0.05, 0.4); amp *= 1 - p; glow.value = 1 + 2 * (1 - p);
        } else if (shot.anim === 'entrance' || shot.anim === 'phase') { y += (1 - p) * (1 - p) * 1.9; z = -(1 - p) * 1.1; pitch = lerp(0.7, -0.42, p); rate = 22; glow.value = 1 + 3 * (1 - p); }
        else if (/hit|stagger|knockback/.test(shot.anim)) { z = -0.3 * bell; roll += 1.1 * bell; pitch -= 0.6 * bell; y -= 0.16 * bell; amp = 1; rate = 26; }
        else if (/dodge|block/.test(shot.anim)) { x += 0.42 * bell; y += 0.2 * bell; roll -= 1.1 * bell; }
        else if (/roar|victory|heal|select/.test(shot.anim)) { pitch -= 0.35 * bell; y += 0.16 * bell; amp = 0.95; glow.value = 1 + 1.6 * bell; }
        else { // stoop: climbs back, folds, drops on the target talons first and beats away
          const up = smoothstep(p, 0, k * 0.55) * (1 - smoothstep(p, k * 0.55, k)), down = smoothstep(p, k * 0.55, k) * (1 - smoothstep(p, k, 1));
          y += up * 0.42 - down * 0.32; z = -up * 0.3 + down * 0.72; pitch = lerp(pitch, up > down ? -0.7 : 0.55, Math.max(up, down)); fold = down * (p < k ? 0.55 : 0); claws = down; rate = p < k ? 9 : 24; glow.value = 1 + 1.4 * down;
        }
        if (p >= 1) finish();
      } else glow.value += (1 - glow.value) * Math.min(1, dt * 3);
      if (dead && !shot) { gone += dt; y = 0.07; roll = 7.4; pitch = 0; fold = 1; amp = 0; glow.value = Math.max(0, 1 - gone); }
      phase += dt * rate;
      // the downstroke is quicker and wider than the recovery, and the hand trails the arm
      const beat = Math.sin(phase + 0.35 * Math.sin(phase)), late = Math.sin(phase - 1.05);
      for (const w of wings) {
        w.arm.rotation.set(0, lerp(0.08 * late, 1.25, fold), lerp(0.16 + beat * amp, -0.35, fold));
        w.hand.rotation.set(0, lerp(0.12 + 0.3 * Math.max(0, beat - late), 1.5, fold), lerp(late * amp * 0.75, 0, fold));
      }
      air.position.set(x, y - (dead ? 0 : beat * 0.035), z);
      trunk.rotation.set(pitch, 0, roll);
      legs.rotation.x = lerp(0.25, -1.35, claws);
      next -= dt;
      if (next <= 0 && !dead) { next = shot ? 0.03 : 0.16; const c = cinders.reduce((a, b) => (b.t > a.t ? b : a)); c.t = 0; c.p.copy(air.position).add(V((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.3)); c.v.set((r() - 0.5) * 0.3, -0.1 - r() * 0.2, (r() - 0.5) * 0.3); }
      cinders.forEach((c, i) => { c.t += dt; c.p.addScaledVector(c.v, dt); if (c.t > 1.3) c.p.y = -9; cp.set([c.p.x, c.p.y, c.p.z], i * 3); });
      cg.getAttribute('position').needsUpdate = true;
    },
    setLocomotion(m) { loco = m; },
    freeze(s) { hold = Math.max(hold, s); },
    leadTime: () => 0.42, // of its attack
    play(anim, speed = 1): AnimHandle {
      finish();
      const [dur, at] = anim === 'death' ? [1.05, 0.7] : anim === 'entrance' || anim === 'phase' ? [1.2, 0.8] : /hit|dodge|block|select/.test(anim) ? [0.45, 0.08] : /stagger|knockback/.test(anim) ? [0.65, 0.1] : [0.9, 0.42];
      if (anim === 'death') dead = true;
      if (anim === 'entrance' || anim === 'revive') { dead = false; gone = 0; }
      let hit!: () => void, done!: () => void;
      const h = { impact: new Promise<void>((ok) => (hit = ok)), done: new Promise<void>((ok) => (done = ok)) };
      shot = { anim, t: 0, dur: dur / speed, at: at / speed, struck: false, hit, done };
      return h;
    },
    setSelected(on, color = 0xffc860) { selected = on; if (on) (ring.material as THREE.MeshBasicMaterial).color.setHex(color); refresh(); },
    setHighlight(color) { highlight = color; refresh(); },
    setDowned: () => undefined,
    setDead() { dead = true; finish(); },
    dispose() {
      finish(); root.removeFromParent();
      root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mat.dispose(); cm.dispose(); (ring.material as THREE.Material).dispose();
    },
  };
  return figure;
}
