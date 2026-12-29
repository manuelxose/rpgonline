/**
 * Procedural environment props.
 * Conventions:
 *  - root sits at the cell centre, floor top y = 0.
 *  - door / iron_gate: rotation 0 = passage along world Z (panel in the XY plane), 1 = passage along X.
 *  - wall_torch / lever live on a WALL cell; their geometry is mounted on the local +Z face
 *    (z = +0.5). rotation q turns local +Z to: 0 → +Z (south), 1 → +X (east), 2 → -Z (north), 3 → -X (west).
 */
import * as THREE from 'three';
import type { CreateProp, Prop, PropKind, PropOptions } from './contracts';
import {
  getBrassMaterial, getIronMaterial, getPlainStone, getStoneMaterial, getWoodMaterial,
} from './materials';
import { flameSprite, glyphTexture, paintGrain, softSprite, wardTexture } from './textures';
import { masonry, type Family } from './stone';
import { bake, live } from './bake';
import { DECOR, KIT, kitPiece, loadKit, type KitKind } from './kit-props';
import { buildMachine } from './machines';
import { flames, lampField } from './masonry';
import { stonesOf, tumble } from './rubble';
import { Tweener, ease } from './tween';

// ---------------------------------------------------------------- shared helpers
const geoCache = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key) as T;
}
function mesh(g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
const box = (w: number, h: number, d: number) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (rt: number, rb: number, h: number, s = 12) => geo(`cyl${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));

function rng(seed: number) {
  let s = seed | 0 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const emissiveMat = (color: number, intensity = 1.5) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });
const goldGlow = () => new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });

function flame(scale: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameSprite(), color: 0xffd9a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.set(scale * 0.6, scale, 1);
  return s;
}

function highlightRing(radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    geo(`hring${radius}`, () => new THREE.RingGeometry(radius * 0.86, radius, 40).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ color: 0xffcf7a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  m.position.y = 0.015;
  m.visible = false;
  return m;
}

interface Builder {
  root: THREE.Group;
  lights: THREE.PointLight[];
  tw: Tweener;
  onUpdate: ((dt: number, t: number) => void)[];
  setState: (s: string, animate: boolean) => Promise<void>;
  ring: THREE.Mesh;
  machine?: ReturnType<typeof buildMachine>;
}

function base(kind: PropKind, opts: PropOptions, ringRadius = 0.48): Builder {
  const root = new THREE.Group();
  root.name = `prop:${kind}`;
  root.rotation.y = ((opts.rotation ?? 0) * Math.PI) / 2;
  const ring = highlightRing(ringRadius);
  root.add(ring);
  return { root, lights: [], tw: new Tweener(), onUpdate: [], setState: async () => {}, ring };
}

function finish(kind: PropKind, b: Builder): Prop {
  let hl = false;
  return {
    kind,
    root: b.root,
    lights: b.lights,
    machine: b.machine,
    update(dt, t) {
      b.tw.update(dt);
      for (const f of b.onUpdate) f(dt, t);
      if (hl) (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.25 * Math.sin(t * 5);
    },
    setState: (s, a) => b.setState(s, a),
    setHighlight(on) { hl = on; b.ring.visible = on; },
    dispose() {
      b.tw.finish();
      b.machine?.dispose();
      b.root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (o instanceof THREE.Sprite) o.material.dispose();
        if (m && !Array.isArray(m) && (m as THREE.MeshBasicMaterial).transparent && o !== b.ring) m.dispose();
      });
      b.root.removeFromParent();
    },
  };
}

function addFlickerLight(b: Builder, color: number, intensity: number, distance: number, pos: THREE.Vector3, quality: PropOptions['quality']) {
  const l = new THREE.PointLight(color, quality === 'low' ? intensity * 0.7 : intensity, distance, 2);
  l.position.copy(pos);
  l.castShadow = false;
  b.root.add(l);
  b.lights.push(l);
  const phase = Math.random() * 10;
  const baseI = l.intensity;
  b.onUpdate.push((_dt, t) => {
    l.intensity = baseI * (0.85 + 0.1 * Math.sin(t * 11 + phase) + 0.06 * Math.sin(t * 23.7 + phase * 2));
  });
  return l;
}

function addFlames(b: Builder, parent: THREE.Object3D, y: number, scale: number, count = 3) {
  const flames: THREE.Sprite[] = [];
  for (let i = 0; i < count; i++) {
    const f = flame(scale * (1 - i * 0.18));
    f.position.set((i - 1) * 0.04 * scale, y + scale * 0.35, (i % 2) * 0.03);
    parent.add(f);
    flames.push(f);
  }
  const ph = Math.random() * 10;
  b.onUpdate.push((_dt, t) => {
    flames.forEach((f, i) => {
      const k = 1 + 0.18 * Math.sin(t * (9 + i * 3) + ph + i) + 0.08 * Math.sin(t * 27 + i);
      f.scale.set(scale * (1 - i * 0.18) * 0.6 * (2 - k), scale * (1 - i * 0.18) * k, 1);
      f.position.x = (i - 1) * 0.04 * scale + Math.sin(t * 7 + i) * 0.01;
    });
  });
}

// ---------------------------------------------------------------- carved stone & gothic portals
const V2 = THREE.Vector2;
/** Adds a mesh and returns it (Object3D.add returns the parent). */
const put = <T extends THREE.Object3D>(parent: THREE.Object3D, m: T): T => { parent.add(m); return m; };
/** Light / dark carving tones per dungeon, matched to its masonry atlas. */
const STONE: Record<Family, [number, number]> = {
  limestone: [0x7d7366, 0x4a423a], moss: [0x7d7366, 0x4a423a],
  basalt: [0x4c4952, 0x2b292f], marble: [0xb4b0ba, 0x767082],
};
const famOf = (o: PropOptions): Family => o.family ?? 'limestone';
const matCache = new Map<string, THREE.Material>();
const cachedMat = <T extends THREE.Material>(k: string, make: () => T): T => (matCache.get(k) ?? matCache.set(k, make()).get(k)!) as T;
/** Smooth carved stone for statues, reliefs and mouldings. */
const carved = (f: Family, dark = false) => cachedMat(`carved-${f}-${dark}`, () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: STONE[f][dark ? 1 : 0], roughness: f === 'marble' ? 0.45 : 0.9 }));
/** The dungeon's own ashlar, tiling so frames continue the walls. */
const ashlar = (f: Family) => cachedMat(`ashlar-${f}`, () => {
  const m = masonry(f);
  for (const t of [m.map, m.normalMap]) if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return m;
});
/** Weathered chest wood and blackened iron fittings (the shared ones read as toy-bright up close). */
const agedWood = () => cachedMat('agedwood', () => { const m = getWoodMaterial('warm').clone() as THREE.MeshStandardMaterial; m.color.setHex(0x8a6c52); m.roughness = 0.85; return m; });
const blackIron = () => cachedMat('blackiron', () => { const m = getIronMaterial().clone() as THREE.MeshStandardMaterial; m.color.setHex(0x55504c); m.metalness = 0.55; m.roughness = 0.7; return m; });
const redLacquer = () => cachedMat('redlacquer', () => { const m = getWoodMaterial('warm').clone() as THREE.MeshStandardMaterial; m.color.setHex(0xb3261c); m.roughness = 0.52; return m; });
const groove = () => cachedMat('groove', () => new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 1 }));

/** Two-centred pointed arch from (-a, y0) over the apex to (a, y0); r > a sets how sharp it is. */
function archPoints(a: number, y0: number, r: number, n = 8): THREE.Vector2[] {
  const ta = Math.acos((a - r) / r), pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const t = Math.PI + (ta - Math.PI) * i / n; pts.push(new V2(-a + r + r * Math.cos(t), y0 + r * Math.sin(t))); }
  for (let i = n - 1; i >= 0; i--) pts.push(new V2(-pts[i]!.x, pts[i]!.y));
  return pts;
}
/** Height of that arch above x. */
const archTop = (x: number, a: number, y0: number, r: number) => y0 + Math.sqrt(r * r - (Math.abs(x) - a + r) ** 2);
const slab = (key: string, pts: () => THREE.Vector2[], depth: number) =>
  geo(key, () => new THREE.ExtrudeGeometry(new THREE.Shape(pts()), { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth / 2));
/** Cylinder whose surface ripples into vertical folds, for carved robes and fluted shafts. */
function fluted(key: string, rt: number, rb: number, h: number, flutes: number, depth: number) {
  return geo(key, () => {
    const g = new THREE.CylinderGeometry(rt, rb, h, flutes * 4, 4, true);
    const p = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
      const k = (r + depth * (0.5 + 0.5 * Math.cos(a * flutes))) / r;
      p.setXYZ(i, x * k, p.getY(i), z * k);
    }
    g.computeVertexNormals();
    return g;
  });
}
/** Cylinder spanning two points (limbs, bars). */
function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = mesh(cyl(r, r, 1, 8), mat);
  m.scale.y = d.length();
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

const PORTAL = { a: 0.38, y0: 0.95, r: 0.52, h: 1.62 };
const portalApex = archTop(0, PORTAL.a, PORTAL.y0, PORTAL.r);
/** Ashlar doorway filling the cell, with a carved archivolt, imposts, keystone and threshold on both faces. */
function portal(b: Builder, f: Family, depth: number) {
  const { a, y0, r, h } = PORTAL;
  const frame = mesh(slab(`portal${depth}`, () => [new V2(-0.5, 0), new V2(-a, 0), ...archPoints(a, y0, r), new V2(a, 0), new V2(0.5, 0), new V2(0.5, h), new V2(-0.5, h)], depth), ashlar(f));
  // shape UVs are in world units; squeeze to the wall's 1 x 1.25 course rhythm
  const uv = frame.geometry.attributes['uv'] as THREE.BufferAttribute;
  if (!frame.geometry.userData['wallUv']) { for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 1.25); frame.geometry.userData['wallUv'] = true; }
  b.root.add(frame);
  const light = carved(f), dark = carved(f, true);
  const band = slab('archivolt', () => [...archPoints(a + 0.09, y0, r + 0.09), ...archPoints(a, y0, r).reverse()], 0.05);
  for (const s of [-1, 1]) {
    b.root.add(mesh(band, light, 0, 0, s * (depth / 2 + 0.02)));
    for (const x of [-1, 1]) b.root.add(mesh(box(0.15, 0.06, 0.06), light, x * (a + 0.05), y0 - 0.02, s * (depth / 2 + 0.025)));
    b.root.add(mesh(box(0.13, 0.18, 0.06), light, 0, portalApex + 0.06, s * (depth / 2 + 0.035)));
    const sun = mesh(geo('portalsun', () => new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16).rotateX(Math.PI / 2)), getBrassMaterial(), 0, portalApex + 0.07, s * (depth / 2 + 0.07));
    b.root.add(sun);
    for (const x of [-1, 1]) b.root.add(mesh(box(0.13, 0.1, 0.05), dark, x * (a + 0.05), 0.05, s * (depth / 2 + 0.02)));
  }
  b.root.add(mesh(box(2 * a + 0.04, 0.025, depth), dark, 0, 0.0125, 0));
}

// ---------------------------------------------------------------- builders
function door(opts: PropOptions): Prop {
  const b = base('door', opts);
  const wood = getWoodMaterial('dark'), iron = getIronMaterial(), brass = getBrassMaterial(), dark = groove();
  portal(b, famOf(opts), 0.6);
  const A = PORTAL.a - 0.015, R = PORTAL.r - 0.015, Y0 = PORTAL.y0;
  // hinged leaf: pointed planks with seams, strap hinges, studs, a barred grille and ring pulls on both faces
  const pivot = new THREE.Group();
  pivot.position.set(-A, 0, 0);
  b.root.add(pivot);
  const panel = new THREE.Group();
  panel.position.x = A;
  pivot.add(panel);
  panel.add(mesh(slab('doorleaf', () => [new V2(-A, 0.035), new V2(A, 0.035), ...archPoints(A, Y0, R).reverse()], 0.07), wood));
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.122, top = archTop(x, A, Y0, R) - 0.03;
    panel.add(mesh(box(0.008, top - 0.05, 0.074), dark, x, (top + 0.05) / 2, 0));
  }
  for (const y of [0.2, 0.8]) {
    panel.add(mesh(box(2 * A - 0.05, 0.055, 0.084), iron, 0.01, y, 0));
    panel.add(mesh(cyl(0.022, 0.022, 0.1, 8), iron, -A + 0.01, y, 0));
    for (const x of [-0.22, -0.07, 0.08, 0.23]) for (const z of [-1, 1]) panel.add(mesh(geo('stud', () => new THREE.SphereGeometry(0.014, 6, 4)), iron, x, y, z * 0.044));
  }
  for (const z of [-1, 1]) {
    panel.add(mesh(box(0.17, 0.13, 0.004), dark, 0, 1.12, z * 0.037));
    for (const x of [-0.045, 0, 0.045]) panel.add(mesh(cyl(0.008, 0.008, 0.14, 6), iron, x, 1.12, z * 0.041));
    panel.add(mesh(box(0.19, 0.02, 0.014), iron, 0, 1.195, z * 0.04));
    panel.add(mesh(box(0.19, 0.02, 0.014), iron, 0, 1.045, z * 0.04));
    panel.add(mesh(geo('pullplate', () => new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12).rotateX(Math.PI / 2)), brass, A * 0.62, 0.56, z * 0.038));
    panel.add(mesh(geo('ring', () => new THREE.TorusGeometry(0.05, 0.011, 6, 14)), brass, A * 0.62, 0.51, z * 0.05));
  }
  bake(b.root);
  b.setState = (s, animate) => {
    const target = s === 'open' ? -1.75 : 0;
    if (!animate) { pivot.rotation.y = target; return Promise.resolve(); }
    const from = pivot.rotation.y;
    return b.tw.run(0.85, (k) => { pivot.rotation.y = from + (target - from) * k; }, ease.outBack);
  };
  return finish('door', b);
}

function ironGate(opts: PropOptions): Prop {
  const b = base('iron_gate', opts);
  const iron = getIronMaterial();
  if (opts.barsOnly) {
    const bars = new THREE.Group(), tall = 2; // raised, they stay under the river's bed
    b.root.add(bars);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) / 6;
      bars.add(mesh(box(0.05, tall - 0.06, 0.05), iron, x, 0.06 + (tall - 0.06) / 2, 0));
      bars.add(mesh(geo('spike', () => new THREE.ConeGeometry(0.03, 0.09, 6).rotateX(Math.PI)), iron, x, 0.035, 0));
      for (let y = 0.3; y < tall; y += 0.42) for (const z of [-1, 1]) bars.add(mesh(geo('rivet', () => new THREE.SphereGeometry(0.016, 6, 4)), iron, x, y, z * 0.036));
    }
    for (let y = 0.3; y < tall; y += 0.42) bars.add(mesh(box(1, 0.06, 0.07), iron, 0, y, 0));
    if (opts.sealed) for (let i = 0; i < 5; i++) bars.add(mesh(box(0.192, tall - 0.1 - (i % 2) * 0.03, 0.04), redLacquer(), (i - 2) / 5, tall / 2, 0));
    return opts.barsOnly === 'arch' ? lifting(b, bars, 1.7, 0.2) : lifting(b, bars, 1.4); // the masonry's arches are open above: drawn up into the crown
  }
  const depth = 0.66;
  portal(b, famOf(opts), depth);
  const glyph = new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0xff7a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const s of [-1, 1]) {
    const key = new THREE.Mesh(geo('gateglyph', () => new THREE.PlaneGeometry(0.12, 0.12)), glyph);
    key.position.set(0, portalApex + 0.06, s * (depth / 2 + 0.08));
    key.rotation.y = s < 0 ? Math.PI : 0;
    b.root.add(key);
  }
  // portcullis: pointed bars following the arch, riveted cross-bars, spiked feet
  const bars = new THREE.Group();
  b.root.add(bars);
  const { a, y0, r } = PORTAL;
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.1, top = archTop(x, a, y0, r) - 0.02;
    bars.add(mesh(cyl(0.017, 0.017, top - 0.06, 6), iron, x, 0.06 + (top - 0.06) / 2, 0));
    bars.add(mesh(geo('spike', () => new THREE.ConeGeometry(0.03, 0.09, 6).rotateX(Math.PI)), iron, x, 0.035, 0));
  }
  for (const y of [0.28, 0.66, 1.04]) {
    const half = y > y0 ? a - r + Math.sqrt(r * r - (y - y0) ** 2) - 0.02 : a - 0.02;
    bars.add(mesh(box(2 * half, 0.045, 0.03), iron, 0, y, 0));
    for (let i = -3; i <= 3; i++) if (Math.abs(i * 0.1) < half) for (const z of [-1, 1]) bars.add(mesh(geo('rivet', () => new THREE.SphereGeometry(0.016, 6, 4)), iron, i * 0.1, y, z * 0.016));
  }
  b.onUpdate.push((_dt, t) => { glyph.opacity = 0.6 + 0.3 * Math.sin(t * 2.2); });
  return lifting(b, bars, 1.05, 0.3);
}

/** A portcullis that goes `up` this far to open; `slot`: how short it is drawn up there. */
function lifting(b: Builder, bars: THREE.Group, up: number, slot = 1): Prop {
  bake(b.root);
  b.setState = (s, animate) => {
    const target = s === 'open' ? up : 0;
    const rest = () => { bars.position.y = target; bars.scale.y = target ? slot : 1; }; // up in its slot, not out through whatever is over the arch
    if (!animate) { rest(); return Promise.resolve(); }
    const from = bars.position.y, tall = bars.scale.y, end = target ? slot : 1;
    return b.tw.run(1.3, (k) => { bars.position.y = from + (target - from) * k; bars.scale.y = tall + (end - tall) * k; bars.position.x = Math.sin(k * 40) * 0.006 * (1 - k); }, ease.inOutCubic).then(rest);
  };
  return finish('iron_gate', b);
}

function chest(kind: 'chest' | 'trapped_chest', opts: PropOptions): Prop {
  const b = base(kind, opts, 0.44);
  const wood = agedWood(), iron = blackIron(), brass = getBrassMaterial(), dark = groove();
  const W = 0.62, H = 0.32, D = 0.4, F = 0.03;
  const body = new THREE.Group(), lidPivot = new THREE.Group();
  body.rotation.y = 0.25;
  b.root.add(body);
  const glow = new THREE.Mesh(box(0.54, 0.02, 0.32), goldGlow());
  glow.position.y = F + H - 0.01;
  lidPivot.position.set(0, F + H, -D / 2);
  body.add(glow, lidPivot);
  const trap = (y: number, z: number, x: number) => {
    body.add(mesh(geo('needle', () => new THREE.SphereGeometry(0.012, 5, 4)), iron, 0.035, y + 0.035, z + 0.007));
    body.add(mesh(box(0.04, 0.04, 0.006), emissiveMat(0x7a1414, 0.6), x, y, z));
  };
  const swing = (target: number, animate: boolean, shine: (k: number) => number) => {
    const lit = glow.material as THREE.MeshBasicMaterial;
    if (!animate) { lidPivot.rotation.x = target; lit.opacity = shine(1); return Promise.resolve(); }
    return b.tw.run(0.8, (k) => { lidPivot.rotation.x = target * k; lit.opacity = shine(k); }, ease.outBack);
  };
  if (opts.kit) { // art/scripts/chest_kit.py: box and lid, the lid's origin on its hinge
    void opts.kit.then((kit) => {
      if (!kit.pieces.has('chest_box') || !kit.pieces.has('chest_lid')) return plain();
      for (const [name, parent] of [['chest_box', body], ['chest_lid', lidPivot]] as const) {
        const lod = new THREE.LOD(); parent.add(lod);
        kit.pieces.get(name)!.lods.forEach((prims, i) => {
          const g = new THREE.Group(); lod.addLevel(g, i * 8);
          for (const { mat, geo } of prims) { const m = new THREE.Mesh(geo, kit.materials.get(mat)); m.castShadow = m.receiveShadow = true; g.add(m); }
        });
      }
      lidPivot.position.set(0, 0.301, -0.21); glow.position.y = 0.2;
      if (kind === 'trapped_chest') trap(0.235, 0.203, 0.11);
    });
    b.setState = (s, animate) => swing(s === 'open' ? -1.95 : 0, animate, (k) => (s === 'open' ? 0.85 * Math.max(0, Math.sin(Math.PI * k)) : 0)); // light as it opens; open, it is empty
    return finish(kind, b);
  }
  plain();
  b.setState = (s, animate) => swing(s === 'open' ? -1.95 : 0, animate, (k) => (s === 'open' ? 0.85 * k : 0));
  return finish(kind, b);

  function plain() {
    // planked box on iron feet, L-brackets on every corner, wrapping bands, side handles and a lock plate
    body.add(mesh(box(W, H, D), wood, 0, F + H / 2, 0));
    for (const y of [F + H / 3, F + 2 * H / 3]) body.add(mesh(box(W + 0.004, 0.006, D + 0.004), dark, 0, y, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      body.add(mesh(box(0.07, 0.03, 0.07), iron, x * (W / 2 - 0.04), F / 2, z * (D / 2 - 0.04)));
      body.add(mesh(box(0.06, H + 0.01, 0.012), iron, x * (W / 2 - 0.028), F + H / 2, z * (D / 2 + 0.004)));
      body.add(mesh(box(0.012, H + 0.01, 0.06), iron, x * (W / 2 + 0.004), F + H / 2, z * (D / 2 - 0.028)));
    }
    for (const x of [-0.17, 0.17]) body.add(mesh(box(0.045, H + 0.012, D + 0.012), iron, x, F + H / 2, 0));
    for (const x of [-1, 1]) {
      const h = mesh(geo('chesthandle', () => new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI)), iron, x * (W / 2 + 0.014), F + H * 0.62, 0);
      h.rotation.set(Math.PI, x * Math.PI / 2, 0);
      body.add(h);
    }
    body.add(mesh(box(0.1, 0.11, 0.012), brass, 0, F + H - 0.06, D / 2 + 0.008));
    body.add(mesh(box(0.012, 0.03, 0.004), dark, 0, F + H - 0.07, D / 2 + 0.015));
    if (kind === 'trapped_chest') trap(F + H - 0.08, D / 2 + 0.009, -0.2);
    lidPivot.add(mesh(geo('lid', () => new THREE.CylinderGeometry(0.2, 0.2, 0.62, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2)), wood, 0, 0, D / 2));
    for (const x of [-0.17, 0.17]) lidPivot.add(mesh(geo('lidband', () => new THREE.CylinderGeometry(0.205, 0.205, 0.045, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2)), iron, x, 0, D / 2));
    for (const x of [-1, 1]) lidPivot.add(mesh(geo('lidcap', () => new THREE.CylinderGeometry(0.206, 0.206, 0.03, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2)), brass, x * (W / 2 - 0.012), 0, D / 2));
    lidPivot.add(mesh(box(W, 0.025, 0.014), brass, 0, 0.012, D + 0.004));
    lidPivot.add(mesh(box(0.04, 0.07, 0.012), brass, 0, -0.025, D + 0.012));
    bake(b.root);
  }
}

function barrel(opts: PropOptions): Prop {
  const b = base('barrel', opts, 0.4);
  const r = rng(opts.seed ?? 3);
  const iron = blackIron(), cut = groove();
  // flat-shaded lathe: each facet reads as a stave
  const staves = cachedMat('barrelstaves', () => { const m = agedWood().clone(); m.flatShading = true; return m; });
  const endGrain = cachedMat('barrelend', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x6a5240, roughness: 0.9 }));
  const whole = new THREE.Group();
  whole.rotation.y = r() * Math.PI;
  b.root.add(whole);
  const prof = [new V2(0, 0.02), new V2(0.2, 0.02), new V2(0.205, 0), new V2(0.25, 0.14), new V2(0.265, 0.27), new V2(0.25, 0.4), new V2(0.205, 0.54), new V2(0.2, 0.52), new V2(0, 0.52)];
  whole.add(mesh(geo('barrel2', () => new THREE.LatheGeometry(prof, 12)), staves));
  whole.add(mesh(cyl(0.2, 0.2, 0.01, 18), endGrain, 0, 0.517, 0));
  for (const x of [-0.07, 0.07]) whole.add(mesh(box(0.006, 0.004, 0.38), cut, x, 0.523, 0));
  put(whole, mesh(cyl(0.025, 0.03, 0.02, 8), endGrain, 0.262, 0.3, 0)).rotation.z = -Math.PI / 2;
  for (const [y, rr] of [[0.05, 0.226], [0.12, 0.248], [0.42, 0.248], [0.49, 0.226]]) {
    whole.add(mesh(geo(`hoop2${rr}`, () => new THREE.TorusGeometry(rr, 0.011, 4, 24).rotateX(Math.PI / 2).scale(1, 2.2, 1)), iron, 0, y, 0));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    for (const y of [0.12, 0.42]) whole.add(mesh(geo('brivet', () => new THREE.SphereGeometry(0.008, 5, 4)), iron, Math.cos(a) * 0.259, y, Math.sin(a) * 0.259));
  }
  // chalk tally on some barrels
  if (r() > 0.5) {
    const chalk = cachedMat('chalk', () => new THREE.MeshBasicMaterial({ color: 0xcfc6b0, transparent: true, opacity: 0.55 }));
    for (let i = 0; i < 3; i++) put(whole, mesh(box(0.006, 0.07, 0.002), chalk, -0.022 + i * 0.022, 0.27, 0.266)).rotation.z = 0.1;
    put(whole, mesh(box(0.08, 0.006, 0.002), chalk, 0, 0.27, 0.267)).rotation.z = 0.35;
  }
  // debris: curved staves, two loose hoops and the split lid
  const debris = new THREE.Group();
  debris.visible = false;
  b.root.add(debris);
  // plain tone: the grain map tiles like brick on these narrow arcs
  const staveMat = cachedMat('barrelstave2', () => new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.9, side: THREE.DoubleSide }));
  const staveGeo = geo('bstave', () => new THREE.CylinderGeometry(0.255, 0.255, 0.5, 3, 1, true, 0, Math.PI / 4));
  const parts: { m: THREE.Mesh; dir: THREE.Vector3; rot: number; out: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = put(debris, live(mesh(staveGeo, staveMat)));
    m.scale.y = 0.5 + r() * 0.5; // snapped staves
    parts.push({ m, dir: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), rot: (r() - 0.5) * 1.2, out: 0.36 + r() * 0.2 });
  }
  const hoopGeo = geo('bhooploose', () => new THREE.TorusGeometry(0.24, 0.011, 4, 20).rotateX(Math.PI / 2));
  for (const d of [new THREE.Vector3(0.4, 0, -0.2), new THREE.Vector3(-0.3, 0, 0.35)]) parts.push({ m: put(debris, live(mesh(hoopGeo, iron))), dir: d, rot: (r() - 0.5) * 0.6, out: 0.5 });
  const lidGeo = geo('blidhalf', () => new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12, 1, false, 0, Math.PI));
  for (const s of [1, -1]) parts.push({ m: put(debris, live(mesh(lidGeo, endGrain))), dir: new THREE.Vector3(s * 0.5, 0, s * 0.3), rot: s * 0.8, out: 0.5 });
  bake(b.root);
  const tip = new THREE.Vector3(), q = new THREE.Quaternion();
  b.setState = (s, animate) => {
    if (s !== 'broken') { whole.visible = true; debris.visible = false; return Promise.resolve(); }
    whole.visible = false;
    debris.visible = true;
    const apply = (k: number) => parts.forEach((p, i) => {
      const hop = Math.sin(k * Math.PI) * 0.15;
      if (i < 8) {
        // each stave keeps its place in the ring, then tips outward onto its back
        p.m.position.set(p.dir.x * k * p.out, 0.27 + hop, p.dir.z * k * p.out);
        p.m.rotation.set(0, Math.atan2(p.dir.x, p.dir.z) - Math.PI / 8 + k * p.rot, 0);
        p.m.quaternion.premultiply(q.setFromAxisAngle(tip.set(-p.dir.z, 0, p.dir.x), -k * Math.PI / 2));
      } else {
        const y0 = i === 8 ? 0.12 : i === 9 ? 0.42 : 0.52;
        p.m.position.set(p.dir.x * k * 0.5, y0 * (1 - k) + 0.012 + hop, p.dir.z * k * 0.5);
        p.m.rotation.set(k * p.rot * 0.3, (i === 11 ? Math.PI : 0) + k * p.rot * 2, 0);
      }
    });
    if (!animate) { apply(1); return Promise.resolve(); }
    return b.tw.run(0.55, apply, ease.outCubic);
  };
  return finish('barrel', b);
}

function sarcophagus(opts: PropOptions): Prop {
  const b = base('sarcophagus', opts, 0.5);
  const f = famOf(opts);
  const light = carved(f), dark = carved(f, true), brass = getBrassMaterial();
  const g = new THREE.Group();
  g.rotation.y = Math.PI / 2;
  b.root.add(g);
  // stepped plinth, chest with corner colonnettes and an arcade of carved mourners
  g.add(mesh(box(1.0, 0.06, 0.66), dark, 0, 0.03, 0));
  g.add(mesh(box(0.96, 0.04, 0.62), light, 0, 0.08, 0));
  g.add(mesh(box(0.88, 0.36, 0.54), light, 0, 0.28, 0));
  g.add(mesh(box(0.92, 0.03, 0.58), light, 0, 0.475, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(cyl(0.028, 0.028, 0.36, 8), light, x * 0.44, 0.28, z * 0.27));
  for (const z of [-1, 1]) for (const x of [-0.29, 0, 0.29]) {
    g.add(mesh(box(0.2, 0.25, 0.012), dark, x, 0.26, z * 0.272));
    const arch = mesh(geo('sarcarch', () => new THREE.TorusGeometry(0.09, 0.012, 5, 12, Math.PI)), light, x, 0.335, z * 0.276);
    g.add(arch);
    g.add(mesh(geo('weeper', () => new THREE.ConeGeometry(0.04, 0.15, 8)), light, x, 0.2, z * 0.276));
    g.add(mesh(geo('weeperhead', () => new THREE.SphereGeometry(0.022, 8, 6)), light, x, 0.295, z * 0.276));
  }
  // a heraldic shield on each end
  for (const x of [-1, 1]) {
    const shield = mesh(slab('sarcshield', () => [new V2(-0.08, 0.06), new V2(0.08, 0.06), new V2(0.08, -0.02), new V2(0, -0.1), new V2(-0.08, -0.02)], 0.015), dark, x * 0.447, 0.3, 0);
    shield.rotation.y = x * Math.PI / 2;
    g.add(shield);
  }
  const lid = new THREE.Group();
  lid.position.y = 0.49;
  g.add(lid);
  lid.add(mesh(geo('sarclid', () => new THREE.ExtrudeGeometry(new THREE.Shape([new V2(-0.3, 0), new V2(0.3, 0), new V2(0.26, 0.07), new V2(-0.26, 0.07)]), { depth: 0.96, bevelEnabled: false }).translate(0, 0, -0.48).rotateY(Math.PI / 2)), light));
  // effigy: a knight at rest on a cushion, hands on his sword, a lion at his feet
  lid.add(mesh(box(0.13, 0.04, 0.22), dark, 0.36, 0.09, 0));
  put(lid, mesh(geo('effhead', () => new THREE.SphereGeometry(0.06, 12, 10)), light, 0.33, 0.15, 0)).scale.set(1.1, 0.9, 0.95);
  put(lid, mesh(geo('effcoif', () => new THREE.SphereGeometry(0.064, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), dark, 0.335, 0.155, 0)).rotation.z = -Math.PI / 2;
  put(lid, mesh(geo('efftorso', () => new THREE.CapsuleGeometry(0.085, 0.2, 4, 10).rotateZ(Math.PI / 2)), light, 0.12, 0.13, 0)).scale.set(1, 0.75, 1.25);
  for (const z of [-1, 1]) {
    put(lid, mesh(geo('effleg', () => new THREE.CapsuleGeometry(0.042, 0.3, 4, 8).rotateZ(Math.PI / 2)), light, -0.19, 0.115, z * 0.05)).scale.y = 0.8;
    put(lid, mesh(geo('effarm', () => new THREE.CapsuleGeometry(0.03, 0.14, 3, 8).rotateZ(Math.PI / 2)), light, 0.17, 0.19, z * 0.085)).rotation.y = z * 0.5;
    lid.add(mesh(geo('effhand', () => new THREE.SphereGeometry(0.028, 8, 6)), light, 0.22, 0.205, z * 0.022));
  }
  lid.add(mesh(box(0.5, 0.012, 0.035), light, -0.04, 0.2, 0));
  lid.add(mesh(box(0.025, 0.014, 0.15), light, 0.21, 0.205, 0));
  put(lid, mesh(cyl(0.014, 0.014, 0.08, 6), light, 0.255, 0.205, 0)).rotation.z = Math.PI / 2;
  lid.add(mesh(geo('effpommel', () => new THREE.SphereGeometry(0.022, 8, 6)), brass, 0.3, 0.205, 0));
  lid.add(mesh(geo('lionbody', () => new THREE.CapsuleGeometry(0.05, 0.08, 3, 8).rotateZ(Math.PI / 2)), dark, -0.4, 0.12, 0));
  lid.add(mesh(geo('lionhead', () => new THREE.SphereGeometry(0.05, 10, 8)), dark, -0.38, 0.16, 0.08));
  bake(b.root);
  b.setState = (s, animate) => {
    const tx = s === 'searched' ? 0.22 : 0, tr = s === 'searched' ? 0.18 : 0;
    if (!animate) { lid.position.x = tx; lid.rotation.y = tr; return Promise.resolve(); }
    return b.tw.run(0.9, (k) => { lid.position.x = tx * k; lid.rotation.y = tr * k; }, ease.outCubic);
  };
  return finish('sarcophagus', b);
}

function pillar(kind: 'pillar' | 'broken_pillar', opts: PropOptions): Prop {
  const b = base(kind, opts);
  const r = rng(opts.seed ?? 7);
  const f = famOf(opts);
  const light = carved(f), dark = carved(f, true), cut = groove();
  // square plinth, a torus moulding and a chamfered step
  b.root.add(mesh(box(0.74, 0.12, 0.74), dark, 0, 0.06, 0));
  put(b.root, mesh(cyl(0.33, 0.37, 0.05, 4), dark, 0, 0.145, 0)).rotation.y = Math.PI / 4;
  b.root.add(mesh(geo('ptorus', () => new THREE.TorusGeometry(0.255, 0.035, 6, 24).rotateX(Math.PI / 2)), light, 0, 0.2, 0));
  b.root.add(mesh(cyl(0.245, 0.255, 0.05, 24), light, 0, 0.235, 0));
  const y0 = 0.26;
  const h = kind === 'pillar' ? 1.45 : 0.5 + r() * 0.3;
  // fluted shaft with a slight taper, the flutes worn shallower near the floor
  b.root.add(mesh(fluted(`pshaft${h.toFixed(2)}`, 0.205, 0.225, h, 10, 0.028), light, 0, y0 + h / 2, 0));
  b.root.add(mesh(cyl(0.2, 0.22, h, 12), light, 0, y0 + h / 2, 0));
  if (kind === 'pillar') {
    const top = y0 + h;
    // annulets, echinus, an abacus with corner volutes, and a brass band where the shaft meets the base
    for (const dy of [-0.06, -0.03]) b.root.add(mesh(geo('pannulet', () => new THREE.TorusGeometry(0.215, 0.012, 4, 24).rotateX(Math.PI / 2)), light, 0, top + dy, 0));
    b.root.add(mesh(cyl(0.33, 0.215, 0.14, 24), light, 0, top + 0.07, 0));
    b.root.add(mesh(box(0.78, 0.13, 0.78), dark, 0, top + 0.205, 0));
    b.root.add(mesh(box(0.8, 0.02, 0.8), cut, 0, top + 0.145, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const v = put(b.root, mesh(geo('pvolute', () => new THREE.TorusGeometry(0.04, 0.014, 5, 10, Math.PI * 1.6)), light, Math.cos(a) * 0.34, top + 0.11, Math.sin(a) * 0.34));
      v.rotation.y = -a + Math.PI / 2;
    }
  } else {
    // jagged break: the top edge of the shaft shattered unevenly, one drum lying beside it
    const brk = put(b.root, mesh(geo(`pbreak${h.toFixed(2)}`, () => {
      const g = new THREE.CylinderGeometry(0.21, 0.215, 0.14, 12, 2);
      const p = g.attributes['position'] as THREE.BufferAttribute;
      // the rim follows a smooth jagged profile by angle (shared by side and cap vertices, so no gaps); the centre sinks into a crater
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.06) {
        const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
        p.setY(i, Math.hypot(x, z) < 0.01 ? 0.0 : 0.07 + 0.05 * Math.sin(3 * a + h * 10) + 0.025 * Math.sin(7 * a) + 0.03 * Math.cos(a));
      }
      g.computeVertexNormals();
      return g;
    }), light, 0, y0 + h + 0.06, 0));
    brk.rotation.y = r() * 6;
    b.root.add(mesh(cyl(0.17, 0.17, 0.01, 12), cut, 0, y0 + h + 0.01, 0));
    const drum = new THREE.Group();
    drum.position.set(0.35, 0.17, 0.3);
    drum.rotation.set(Math.PI / 2, 0, 0.9 + r() * 0.5);
    b.root.add(drum);
    drum.add(mesh(fluted('pdrum', 0.205, 0.215, 0.32, 10, 0.028), light));
    drum.add(mesh(cyl(0.2, 0.21, 0.316, 12), dark));
    for (let i = 0; i < 6; i++) {
      const s = 0.03 + r() * 0.06, a = r() * Math.PI * 2, d = 0.3 + r() * 0.15;
      const rock = mesh(geo(`prock${i % 3}`, () => new THREE.DodecahedronGeometry(1, 0)), i % 2 ? light : dark, Math.cos(a) * d, s * 0.5, Math.sin(a) * d);
      rock.scale.set(s, s * 0.7, s * 0.9);
      rock.rotation.set(r() * 3, r() * 3, r() * 3);
      b.root.add(rock);
    }
  }
  bake(b.root);
  return finish(kind, b);
}

function statue(opts: PropOptions): Prop {
  const b = base('statue', opts);
  const f = famOf(opts);
  const light = carved(f), dark = carved(f, true), cut = groove();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // pedestal: base, die with an inscription plaque, cornice
  b.root.add(mesh(box(0.74, 0.08, 0.74), dark, 0, 0.04, 0));
  b.root.add(mesh(box(0.6, 0.32, 0.6), light, 0, 0.24, 0));
  b.root.add(mesh(box(0.68, 0.06, 0.68), dark, 0, 0.43, 0));
  b.root.add(mesh(box(0.34, 0.12, 0.012), dark, 0, 0.25, 0.302));
  for (const y of [0.27, 0.23]) b.root.add(mesh(box(0.26, 0.008, 0.004), cut, 0, y, 0.309));
  put(b.root, mesh(box(0.006, 0.16, 0.004), cut, 0.21, 0.2, 0.301)).rotation.z = 0.35;
  // hooded warden leaning on a greatsword: fluted robe, breastplate, pauldrons, cloak
  const fig = new THREE.Group();
  fig.position.y = 0.46;
  b.root.add(fig);
  fig.add(mesh(fluted('statrobe', 0.145, 0.215, 0.58, 9, 0.024), light, 0, 0.29, 0));
  fig.add(mesh(geo('statbelt', () => new THREE.TorusGeometry(0.15, 0.016, 6, 20).rotateX(Math.PI / 2)), dark, 0, 0.57, 0));
  put(fig, mesh(geo('statchest', () => new THREE.LatheGeometry([new V2(0, 0), new V2(0.15, 0), new V2(0.17, 0.1), new V2(0.18, 0.2), new V2(0.15, 0.28), new V2(0.08, 0.31), new V2(0, 0.31)], 14)), light, 0, 0.56, 0)).scale.z = 0.75;
  fig.add(mesh(geo('statcloak', () => new THREE.CylinderGeometry(0.17, 0.27, 0.74, 14, 1, true, Math.PI / 2, Math.PI)), dark, 0, 0.5, -0.03));
  for (const s of [-1, 1]) {
    put(fig, mesh(geo('statpaul', () => new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), light, s * 0.18, 0.81, 0)).scale.set(1.2, 0.9, 1.1);
    const sh = V(s * 0.19, 0.79, 0), el = V(s * 0.17, 0.61, 0.08), hand = V(s * 0.04, 0.73, 0.2);
    fig.add(strut(sh, el, 0.042, light));
    fig.add(strut(el, hand, 0.036, light));
    fig.add(mesh(geo('statelbow', () => new THREE.SphereGeometry(0.04, 8, 6)), light, el.x, el.y, el.z));
    fig.add(mesh(geo('stathand', () => new THREE.SphereGeometry(0.037, 8, 6)), light, hand.x, hand.y, hand.z));
  }
  // greatsword planted point-down
  fig.add(mesh(box(0.055, 0.64, 0.014), light, 0, 0.34, 0.22));
  fig.add(mesh(box(0.012, 0.5, 0.016), cut, 0, 0.36, 0.22));
  fig.add(mesh(box(0.26, 0.035, 0.045), dark, 0, 0.67, 0.22));
  fig.add(mesh(cyl(0.017, 0.017, 0.11, 8), dark, 0, 0.74, 0.22));
  fig.add(mesh(geo('statpommel', () => new THREE.SphereGeometry(0.035, 10, 8)), dark, 0, 0.81, 0.22));
  // head inside an open hood, face in shadow
  put(fig, mesh(geo('stathead', () => new THREE.SphereGeometry(0.07, 12, 10)), dark, 0, 0.97, 0.015)).scale.set(0.95, 1.1, 1);
  fig.add(mesh(box(0.016, 0.04, 0.025), dark, 0, 0.96, 0.08));
  put(fig, mesh(geo('stathoodc', () => new THREE.SphereGeometry(0.095, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.32)), light, 0, 0.98, -0.01)).scale.set(1, 1.2, 1.15);
  put(fig, mesh(geo('stathoods', () => new THREE.SphereGeometry(0.095, 14, 10, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.85)), light, 0, 0.98, -0.01)).scale.set(1, 1.2, 1.15);
  // weathering: crack, fallen chunk, moss in the limestone crypts
  b.root.add(mesh(geo('schunk', () => new THREE.DodecahedronGeometry(0.06, 0)), dark, 0.32, 0.05, 0.22));
  if (f === 'limestone' || f === 'moss') {
    const moss = cachedMat('statmoss', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x3f4a2a, roughness: 1 }));
    for (const [x, z, s] of [[-0.26, 0.24, 0.07], [0.22, -0.28, 0.05], [-0.1, 0.18, 0.04]] as const) put(b.root, mesh(geo('mosspad', () => new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2)), moss, x, 0.46, z)).scale.set(s, s * 0.3, s);
  }
  bake(b.root);
  return finish('statue', b);
}

function brazier(opts: PropOptions): Prop {
  const b = base('brazier', opts);
  const f = famOf(opts);
  const iron = blackIron(), brass = getBrassMaterial(), light = carved(f), dark = carved(f, true);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // octagonal stone plinth with spilled ash
  b.root.add(mesh(cyl(0.3, 0.32, 0.06, 8), dark, 0, 0.03, 0));
  b.root.add(mesh(cyl(0.2, 0.24, 0.05, 8), dark, 0, 0.085, 0));
  b.root.add(mesh(cyl(0.12, 0.14, 0.03, 8), light, 0, 0.125, 0));
  const ash = cachedMat('ash', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x3a3532, roughness: 1 }));
  for (const [x, z, s] of [[0.27, 0.1, 0.09], [-0.18, 0.26, 0.06], [0.05, -0.3, 0.05]] as const) put(b.root, mesh(geo('ashpile', () => new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), ash, x, 0, z)).scale.set(s, s * 0.25, s * 0.8);
  // central column with collars, splayed tripod with claw feet, a mid ring tying the legs
  b.root.add(mesh(cyl(0.03, 0.04, 0.6, 8), iron, 0, 0.41, 0));
  for (const y of [0.16, 0.42, 0.66]) b.root.add(mesh(geo('bcollar', () => new THREE.TorusGeometry(0.042, 0.012, 6, 12).rotateX(Math.PI / 2)), brass, 0, y, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5, c = Math.cos(a), s = Math.sin(a);
    const foot = V(c * 0.29, 0.09, s * 0.29), knee = V(c * 0.2, 0.42, s * 0.2), top = V(c * 0.2, 0.7, s * 0.2);
    b.root.add(strut(foot, knee, 0.016, iron), strut(knee, top, 0.014, iron), strut(V(c * 0.04, 0.42, s * 0.04), knee, 0.01, iron));
    b.root.add(mesh(geo('bclaw', () => new THREE.SphereGeometry(0.03, 8, 6)), iron, foot.x, foot.y, foot.z));
    for (const d of [-0.35, 0, 0.35]) {
      const t = mesh(geo('btalon', () => new THREE.ConeGeometry(0.01, 0.05, 5)), iron, foot.x + Math.cos(a + d) * 0.03, 0.075, foot.z + Math.sin(a + d) * 0.03);
      t.rotation.set(Math.sin(a + d) * 1.2, 0, -Math.cos(a + d) * 1.2);
      b.root.add(t);
    }
  }
  b.root.add(mesh(geo('bring', () => new THREE.TorusGeometry(0.2, 0.01, 5, 24).rotateX(Math.PI / 2)), iron, 0, 0.42, 0));
  // deep bowl with a rolled lip, rivets and a crown of spikes
  const bowl = [new V2(0.02, 0), new V2(0.14, 0.02), new V2(0.24, 0.09), new V2(0.29, 0.18), new V2(0.3, 0.2), new V2(0.28, 0.2), new V2(0.22, 0.11), new V2(0.02, 0.07)];
  b.root.add(mesh(geo('bowl2', () => new THREE.LatheGeometry(bowl, 20)), iron, 0, 0.7, 0));
  b.root.add(mesh(geo('blip', () => new THREE.TorusGeometry(0.295, 0.014, 6, 28).rotateX(Math.PI / 2)), brass, 0, 0.9, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sp = mesh(geo('bspike', () => new THREE.ConeGeometry(0.018, 0.09, 5)), iron, Math.cos(a) * 0.3, 0.94, Math.sin(a) * 0.3);
    sp.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    b.root.add(sp);
    b.root.add(mesh(geo('brivet', () => new THREE.SphereGeometry(0.012, 5, 4)), brass, Math.cos(a + 0.4) * 0.262, 0.83, Math.sin(a + 0.4) * 0.262));
  }
  // heaped coals: charred lumps over a glowing bed that breathes with the flames
  const k = opts.glow ?? 1, glow = emissiveMat(0xff6a1a, 2.2 * k);
  b.root.add(mesh(geo('coals', () => new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1)), glow, 0, 0.8, 0, false));
  const char = cachedMat('char', () => new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 1, emissive: 0x501a06, emissiveIntensity: 0.6 }));
  const r = rng(opts.seed ?? 5);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = 0.04 + r() * 0.15;
    const lump = mesh(geo('coal', () => new THREE.DodecahedronGeometry(0.035, 0)), i % 3 ? char : glow, Math.cos(a) * d, 0.84 + (0.17 - d) * 0.3, Math.sin(a) * d, false);
    lump.rotation.set(r() * 3, r() * 3, r() * 3);
    b.root.add(lump);
  }
  addFlames(b, b.root, 0.86, 0.74, 3);
  // A pool of warm light around the bowl, not a room flood: the chapter's cool key light must survive in boss halls.
  // In a lit vault (`glow` below 1) it hangs higher: right over the coals it would burn them white.
  if (k < 1) addFlickerLight(b, 0xff8f3c, 11, 6.5, new THREE.Vector3(0, 2.1, 0), opts.quality);
  else addFlickerLight(b, 0xff9a4a, 5.4, 4.5, new THREE.Vector3(0, 1.2, 0), opts.quality);
  if (k < 1) glow.color.set(0x30100a);
  const ph = r() * 10;
  b.onUpdate.push((_dt, t) => { glow.emissiveIntensity = k * (2 + 0.35 * Math.sin(t * 7 + ph) + 0.2 * Math.sin(t * 17.3)); });
  bake(b.root);
  return finish('brazier', b);
}

function wallTorch(opts: PropOptions): Prop {
  const b = base('wall_torch', opts, 0.01);
  const iron = blackIron();
  const wood = getWoodMaterial('dark');
  const cloth = cachedMat('torchcloth', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x3b2c20, roughness: 0.95 }));
  const pitch = cachedMat('torchpitch', () => new THREE.MeshStandardMaterial({ color: 0x1c120c, emissive: 0xff5a14, emissiveIntensity: 0.6, roughness: 0.8 }));
  const ember = cachedMat('torchember', () => emissiveMat(0xff6a20, 2.2));
  const g = new THREE.Group();
  g.position.set(0, 0.78, 0.52);
  b.root.add(g);
  // soot blackening the wall above the flame
  const soot = new THREE.Mesh(geo('soot', () => new THREE.PlaneGeometry(0.32, 0.6)), cachedMat('soot', () => new THREE.MeshBasicMaterial({ map: softSprite(), color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false })));
  soot.position.set(0, 0.42, -0.017);
  g.add(soot);
  // shield-shaped backplate with rivets and a curled finial
  g.add(mesh(slab('torchplate', () => [new V2(-0.065, 0.06), new V2(-0.065, -0.07), new V2(0, -0.13), new V2(0.065, -0.07), new V2(0.065, 0.06), new V2(0, 0.1)], 0.015), iron, 0, 0, -0.01));
  for (const [x, y] of [[-0.04, 0.03], [0.04, 0.03], [0, -0.09]]) g.add(mesh(geo('trivet', () => new THREE.SphereGeometry(0.009, 6, 4)), iron, x, y, 0.0));
  put(g, mesh(geo('tcurl', () => new THREE.TorusGeometry(0.025, 0.006, 4, 10, Math.PI * 1.5)), iron, 0, 0.12, -0.005)).rotation.z = -Math.PI / 4;
  // arm with a brace, holding a basket of iron struts
  g.add(strut(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, 0.06, 0.15), 0.012, iron));
  g.add(strut(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, 0.04, 0.12), 0.008, iron));
  g.add(mesh(geo('tring', () => new THREE.TorusGeometry(0.035, 0.007, 4, 14).rotateX(Math.PI / 2)), iron, 0, 0.06, 0.15));
  g.add(mesh(geo('tring2', () => new THREE.TorusGeometry(0.058, 0.006, 4, 16).rotateX(Math.PI / 2)), iron, 0, 0.19, 0.15));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(strut(new THREE.Vector3(Math.cos(a) * 0.035, 0.06, 0.15 + Math.sin(a) * 0.035), new THREE.Vector3(Math.cos(a) * 0.06, 0.2, 0.15 + Math.sin(a) * 0.06), 0.005, iron));
  }
  // the torch: shaft, cloth wrapping and a pitch-soaked head with embers
  g.add(mesh(cyl(0.02, 0.016, 0.3, 7), wood, 0, 0.08, 0.15));
  for (const y of [0.16, 0.19, 0.22]) g.add(mesh(geo('twrap', () => new THREE.TorusGeometry(0.024, 0.008, 4, 10).rotateX(Math.PI / 2)), cloth, 0, y, 0.15));
  g.add(mesh(cyl(0.03, 0.026, 0.07, 8), pitch, 0, 0.255, 0.15));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(geo('tember', () => new THREE.SphereGeometry(0.008, 5, 4)), ember, Math.cos(a) * 0.024, 0.292, 0.15 + Math.sin(a) * 0.024));
  }
  bake(b.root);
  const tip = new THREE.Group();
  tip.position.set(0, 0, 0.15);
  g.add(tip);
  addFlames(b, tip, 0.22, 0.42, 3);
  addFlickerLight(b, 0xffa050, 6, 5.5, new THREE.Vector3(0, 1.25, 0.85), opts.quality);
  b.onUpdate.push((_d, t) => { pitch.emissiveIntensity = 0.5 + 0.2 * Math.sin(t * 9); });
  return finish('wall_torch', b);
}

function throne(opts: PropOptions): Prop {
  const b = base('throne', opts);
  const f = famOf(opts);
  const stone = carved(f, true), trim = carved(f), gold = getBrassMaterial(), cut = groove();
  const ember = emissiveMat(0xff5a14, 1.8);
  // three-step dais
  b.root.add(mesh(box(1.0, 0.12, 0.9), stone, 0, 0.06, 0));
  b.root.add(mesh(box(0.9, 0.12, 0.8), trim, 0, 0.18, -0.02));
  b.root.add(mesh(box(0.8, 0.06, 0.7), stone, 0, 0.27, -0.03));
  // seat block with a blind arcade, worn cushion, armrests ending in carved skulls
  b.root.add(mesh(box(0.66, 0.26, 0.52), stone, 0, 0.43, 0));
  for (const x of [-0.2, 0, 0.2]) {
    b.root.add(mesh(box(0.14, 0.17, 0.01), cut, x, 0.42, 0.262));
    b.root.add(mesh(geo('tharch', () => new THREE.TorusGeometry(0.07, 0.01, 5, 10, Math.PI)), trim, x, 0.5, 0.265));
  }
  b.root.add(mesh(box(0.7, 0.03, 0.56), gold, 0, 0.575, 0));
  const cloth = cachedMat('altarcloth', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x6a1f2a, roughness: 0.95 }));
  put(b.root, mesh(geo('cushion', () => new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), cloth, 0, 0.59, 0.02)).scale.set(0.27, 0.05, 0.22);
  for (const x of [-1, 1]) {
    b.root.add(mesh(box(0.11, 0.3, 0.56), stone, x * 0.36, 0.72, 0));
    b.root.add(mesh(box(0.14, 0.04, 0.6), trim, x * 0.36, 0.89, 0.01));
    b.root.add(mesh(geo('thskull', () => new THREE.SphereGeometry(0.06, 10, 8)), trim, x * 0.36, 0.95, 0.28));
    b.root.add(mesh(box(0.06, 0.035, 0.04), trim, x * 0.36, 0.905, 0.32));
    for (const s of [-1, 1]) b.root.add(mesh(geo('thsocket', () => new THREE.SphereGeometry(0.014, 6, 4)), ember, x * 0.36 + s * 0.022, 0.96, 0.33));
  }
  // tall pointed back with an inset panel and a hollow sun that lost three rays
  const back = mesh(slab('thback', () => [new V2(-0.37, 0), new V2(0.37, 0), ...archPoints(0.37, 1.35, 0.6, 10).reverse()], 0.16), stone, 0, 0.58, -0.25);
  b.root.add(back);
  b.root.add(mesh(slab('thpanel', () => [new V2(-0.26, 0), new V2(0.26, 0), ...archPoints(0.26, 1.2, 0.44, 10).reverse()], 0.02), cut, 0, 0.66, -0.165));
  b.root.add(mesh(slab('thpanelrim', () => [...archPoints(0.3, 1.2, 0.48, 10), new V2(0.3, 0), new V2(0.26, 0), ...archPoints(0.26, 1.2, 0.44, 10).reverse(), new V2(-0.26, 0), new V2(-0.3, 0)], 0.03), gold, 0, 0.66, -0.16));
  b.root.add(mesh(geo('thsun', () => new THREE.TorusGeometry(0.11, 0.02, 6, 24)), gold, 0, 1.62, -0.15));
  for (let i = 0; i < 8; i++) {
    if (i === 1 || i === 2 || i === 6) continue;
    const a = (i / 8) * Math.PI * 2;
    const ray = mesh(box(0.024, 0.1, 0.02), gold, Math.sin(a) * 0.18, 1.62 + Math.cos(a) * 0.18, -0.15);
    ray.rotation.z = -a;
    b.root.add(ray);
  }
  // pinnacles with crockets flanking the back
  for (const x of [-1, 1]) {
    b.root.add(mesh(box(0.12, 1.5, 0.18), stone, x * 0.42, 1.33, -0.25));
    b.root.add(mesh(cyl(0.07, 0.08, 0.06, 8), trim, x * 0.42, 2.1, -0.25));
    b.root.add(mesh(geo('thspire', () => new THREE.ConeGeometry(0.07, 0.36, 8)), trim, x * 0.42, 2.31, -0.25));
    for (const y of [2.2, 2.32]) for (const z of [-1, 1]) {
      const c = mesh(geo('crocket', () => new THREE.ConeGeometry(0.018, 0.06, 5)), trim, x * 0.42, y, -0.25 + z * 0.06);
      c.rotation.x = z * 0.9;
      b.root.add(c);
    }
  }
  // the crack: a split running down the back, still smouldering, and the fallen apex
  for (const [y, x, r] of [[1.95, 0.05, 0.5], [1.78, 0.1, -0.3], [1.5, 0.06, 0.4], [1.25, 0.12, -0.2]] as const) put(b.root, mesh(box(0.012, 0.2, 0.215), ember, x, y, -0.25)).rotation.z = r;
  const glyph = new THREE.Mesh(geo('thglyph', () => new THREE.PlaneGeometry(0.26, 0.26)), new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0xff6a20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glyph.position.set(0, 1.18, -0.15);
  b.root.add(glyph);
  const frag = mesh(slab('thfrag', () => [new V2(-0.12, 0), new V2(0.14, 0), new V2(0.02, 0.24)], 0.14), stone, 0.47, 0.13, 0.36);
  frag.rotation.set(0.2, 0.6, 1.3);
  b.root.add(frag);
  bake(b.root);
  b.onUpdate.push((_d, t) => {
    (glyph.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.3 * Math.sin(t * 1.7);
    ember.emissiveIntensity = 1.5 + 0.5 * Math.sin(t * 1.7 + 1);
  });
  return finish('throne', b);
}

function seal(opts: PropOptions): Prop {
  const b = base('seal', opts);
  const f = famOf(opts);
  const stone = carved(f), dark = carved(f, true), brass = getBrassMaterial(), iron = blackIron();
  // octagonal plinth, fluted shaft bound by a chain, capital with a brass cradle
  b.root.add(mesh(cyl(0.3, 0.32, 0.07, 8), dark, 0, 0.035, 0));
  b.root.add(mesh(cyl(0.24, 0.27, 0.06, 8), stone, 0, 0.1, 0));
  b.root.add(mesh(fluted('sealshaft', 0.12, 0.15, 0.4, 8, 0.012), stone, 0, 0.33, 0));
  b.root.add(mesh(cyl(0.2, 0.13, 0.07, 8), stone, 0, 0.565, 0));
  b.root.add(mesh(cyl(0.22, 0.22, 0.04, 8), dark, 0, 0.62, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const link = mesh(geo('seallink', () => new THREE.TorusGeometry(0.022, 0.006, 5, 8)), iron, Math.cos(a) * 0.15, 0.34 + Math.sin(a * 2) * 0.012, Math.sin(a) * 0.15);
    link.rotation.set(0, -a + Math.PI / 2, i % 2 ? Math.PI / 2 : 0);
    b.root.add(link);
  }
  b.root.add(mesh(box(0.05, 0.07, 0.03), iron, 0.15, 0.3, 0.02));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.root.add(strut(new THREE.Vector3(Math.cos(a) * 0.12, 0.64, Math.sin(a) * 0.12), new THREE.Vector3(Math.cos(a) * 0.2, 0.8, Math.sin(a) * 0.2), 0.01, brass));
    b.root.add(mesh(geo('sealprong', () => new THREE.SphereGeometry(0.017, 6, 5)), brass, Math.cos(a) * 0.2, 0.8, Math.sin(a) * 0.2));
  }
  // floating rune disk: stone face with a brass rim, studs and the glyph on both sides
  const disk = new THREE.Group();
  disk.position.y = 0.95;
  b.root.add(disk);
  disk.add(mesh(cyl(0.24, 0.24, 0.05, 24), dark));
  disk.add(mesh(geo('sealrim', () => new THREE.TorusGeometry(0.24, 0.016, 6, 32).rotateX(Math.PI / 2)), brass));
  disk.add(mesh(geo('sealring', () => new THREE.TorusGeometry(0.15, 0.008, 5, 28).rotateX(Math.PI / 2)), stone, 0, 0.026, 0));
  disk.add(mesh(geo('sealring', () => new THREE.TorusGeometry(0.15, 0.008, 5, 28).rotateX(Math.PI / 2)), stone, 0, -0.026, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    disk.add(mesh(geo('sealstud', () => new THREE.SphereGeometry(0.016, 6, 5)), brass, Math.cos(a) * 0.255, 0, Math.sin(a) * 0.255));
  }
  const glyphMat = new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0x6fa8ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const g = new THREE.Mesh(geo('glyphc', () => new THREE.CircleGeometry(0.22, 24)), glyphMat);
    g.rotation.x = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.position.y = 0.03 * s;
    disk.add(g);
  }
  disk.rotation.x = 1.15;
  // three rune stones circling the disk
  const orbit = new THREE.Group();
  orbit.position.y = 0.95;
  b.root.add(orbit);
  const runeMat = new THREE.MeshStandardMaterial({ color: 0x3a3f58, emissive: 0x4f7fff, emissiveIntensity: 0.3, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    orbit.add(mesh(geo('runestone', () => new THREE.OctahedronGeometry(0.035, 0).scale(0.8, 1.6, 0.5)), runeMat, Math.cos(a) * 0.36, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.36));
  }
  const light = new THREE.PointLight(0x5f9bff, 0, 4, 2);
  light.position.y = 1.0;
  b.root.add(light);
  b.lights.push(light);
  bake(b.root);
  let active = false;
  b.onUpdate.push((dt, t) => {
    disk.position.y = 0.95 + Math.sin(t * 1.5) * 0.04;
    disk.rotation.z += dt * (active ? 1.4 : 0.25);
    orbit.rotation.y += dt * (active ? 1.1 : 0.2);
    glyphMat.opacity = active ? 0.85 + 0.15 * Math.sin(t * 4) : 0.22 + 0.06 * Math.sin(t * 2);
    runeMat.emissiveIntensity = active ? 1.6 + 0.3 * Math.sin(t * 4) : 0.3;
  });
  b.setState = (s, animate) => {
    active = s === 'active';
    const to = active ? (opts.quality === 'low' ? 0 : 3.5) : 0, tilt = active ? 0 : 1.15;
    if (!animate) { light.intensity = to; disk.rotation.x = tilt; return Promise.resolve(); }
    const fromI = light.intensity, fromX = disk.rotation.x;
    return b.tw.run(0.8, (k) => { light.intensity = fromI + (to - fromI) * k; disk.rotation.x = fromX + (tilt - fromX) * k; }, ease.outCubic);
  };
  return finish('seal', b);
}

function shrine(opts: PropOptions): Prop {
  const b = base('shrine', opts);
  const f = famOf(opts);
  const light = carved(f), dark = carved(f, true), brass = getBrassMaterial(), cut = groove();
  // stepped altar: two grades, a die with corner colonnettes and a brass sun, an overhanging mensa
  b.root.add(mesh(box(0.84, 0.06, 0.62), dark, 0, 0.03, 0));
  b.root.add(mesh(box(0.74, 0.06, 0.52), light, 0, 0.09, 0));
  b.root.add(mesh(box(0.58, 0.36, 0.38), light, 0, 0.3, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.root.add(mesh(cyl(0.026, 0.026, 0.36, 8), dark, x * 0.29, 0.3, z * 0.19));
  b.root.add(mesh(box(0.68, 0.05, 0.46), dark, 0, 0.505, 0));
  b.root.add(mesh(geo('altarsun', () => new THREE.CylinderGeometry(0.06, 0.06, 0.012, 20).rotateX(Math.PI / 2)), brass, 0, 0.3, 0.196));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ray = mesh(box(0.016, 0.07, 0.008), brass, Math.sin(a) * 0.095, 0.3 + Math.cos(a) * 0.095, 0.196);
    ray.rotation.z = -a;
    b.root.add(ray);
  }
  for (const y of [0.16, 0.13]) b.root.add(mesh(box(0.3, 0.007, 0.004), cut, 0, y, 0.192));
  // altar cloth hanging over the front edge
  const cloth = cachedMat('altarcloth', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x6a1f2a, roughness: 0.95 }));
  b.root.add(mesh(box(0.26, 0.008, 0.47), cloth, 0, 0.534, 0));
  b.root.add(mesh(box(0.26, 0.17, 0.008), cloth, 0, 0.45, 0.236));
  b.root.add(mesh(box(0.27, 0.014, 0.012), brass, 0, 0.37, 0.238));
  // candles at the corners, wax dripping down the stone
  const wax = cachedMat('wax', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6, emissive: 0x3a2a10, emissiveIntensity: 0.25 }));
  for (const [x, z, h] of [[-0.27, 0.15, 0.12], [-0.2, 0.17, 0.08], [0.26, 0.14, 0.1], [0.27, -0.12, 0.14]] as const) {
    b.root.add(mesh(cyl(0.018, 0.02, h, 8), wax, x, 0.53 + h / 2, z));
    b.root.add(mesh(cyl(0.022, 0.026, 0.012, 8), wax, x, 0.536, z));
    const fl = flame(0.07);
    fl.position.set(x, 0.53 + h + 0.03, z);
    b.root.add(fl);
  }
  // reliquary: a brass cradle of three claws holding the floating crystal
  b.root.add(mesh(cyl(0.05, 0.07, 0.05, 10), brass, 0, 0.555, 0));
  b.root.add(mesh(cyl(0.014, 0.014, 0.1, 6), brass, 0, 0.63, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.root.add(strut(new THREE.Vector3(0, 0.68, 0), new THREE.Vector3(Math.cos(a) * 0.08, 0.76, Math.sin(a) * 0.08), 0.008, brass));
  }
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x7fe0b0, emissive: 0x3fbf85, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 });
  const crystal = live(mesh(geo('crys', () => new THREE.OctahedronGeometry(0.14, 0).scale(1, 1.8, 1)), crystalMat, 0, 0.98, 0, false));
  crystal.scale.setScalar(0.75);
  b.root.add(crystal);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const s = mesh(geo('crys2', () => new THREE.OctahedronGeometry(0.05, 0).scale(1, 1.8, 1)), crystalMat, Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.08, false);
    s.rotation.z = Math.cos(a) * 0.4;
    b.root.add(s);
  }
  const glowLight = new THREE.PointLight(0x6fe0a8, opts.quality === 'low' ? 0 : 2.5, 3.5, 2);
  const lit = glowLight.intensity;
  glowLight.position.y = 1.0;
  b.root.add(glowLight);
  b.lights.push(glowLight);
  bake(b.root);
  let used = false;
  b.onUpdate.push((dt, t) => {
    crystal.rotation.y += dt * 0.6;
    crystal.position.y = 0.98 + Math.sin(t * 1.3) * 0.03;
    crystalMat.emissiveIntensity = used ? 0.15 : 1.4 + 0.4 * Math.sin(t * 2.3);
  });
  b.setState = (s, animate) => {
    used = s === 'used';
    const to = used ? 0 : lit;
    if (!animate) { glowLight.intensity = to; return Promise.resolve(); }
    const from = glowLight.intensity;
    return b.tw.run(1.0, (k) => { glowLight.intensity = from + (to - from) * k; });
  };
  return finish('shrine', b);
}

function lever(opts: PropOptions): Prop {
  const b = base('lever', opts, 0.01);
  const f = famOf(opts);
  const iron = blackIron(), brass = getBrassMaterial(), stone = carved(f, true), trim = carved(f), cut = groove();
  const leather = cachedMat('leather', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x3a2418, roughness: 0.9 }));
  const g = new THREE.Group();
  g.position.set(0, 0.55, 0.52);
  b.root.add(g);
  // carved mount, riveted iron plate, the slot and a brass sector marking both positions
  g.add(mesh(box(0.36, 0.5, 0.05), stone, 0, 0, -0.01));
  g.add(mesh(box(0.4, 0.04, 0.07), trim, 0, 0.27, 0));
  g.add(mesh(box(0.4, 0.04, 0.07), trim, 0, -0.27, 0));
  g.add(mesh(box(0.27, 0.4, 0.02), iron, 0, 0, 0.02));
  for (const x of [-1, 1]) for (const y of [-1, 1]) g.add(mesh(geo('lrivet', () => new THREE.SphereGeometry(0.012, 6, 4)), brass, x * 0.11, y * 0.17, 0.032));
  g.add(mesh(box(0.035, 0.3, 0.004), cut, 0, -0.02, 0.031));
  // quadrant guide in the handle's swing plane (handle angle a points along (0, cos a, sin a))
  g.add(mesh(geo('lsector', () => new THREE.TorusGeometry(0.15, 0.008, 5, 18, 1.8).rotateZ(0.6 + Math.PI / 2).rotateY(Math.PI / 2)), brass, -0.045, 0, 0.07));
  for (let i = 0; i <= 4; i++) {
    const a = 0.6 + (2.4 - 0.6) * i / 4;
    const t = mesh(box(0.008, 0.03, 0.006), brass, -0.045, Math.cos(a) * 0.165, 0.07 + Math.sin(a) * 0.165);
    t.rotation.x = a;
    g.add(t);
  }
  // state gems: amber while idle, teal once pulled
  const idleGem = emissiveMat(0xff9a3a, 1.4), pulledGem = emissiveMat(0x3fd6c0, 0.1);
  g.add(mesh(geo('lgem', () => new THREE.OctahedronGeometry(0.022, 0)), idleGem, 0, 0.2, 0.045));
  g.add(mesh(geo('lgem', () => new THREE.OctahedronGeometry(0.022, 0)), pulledGem, 0, -0.2, 0.045));
  // chain running from the mechanism into the wall
  for (let i = 0; i < 5; i++) put(g, mesh(geo('llink', () => new THREE.TorusGeometry(0.018, 0.005, 5, 8)), iron, 0.13, -0.08 - i * 0.032, 0.04)).rotation.y = i % 2 ? Math.PI / 2 : 0;
  g.add(mesh(geo('lhook', () => new THREE.TorusGeometry(0.025, 0.007, 5, 10, Math.PI * 1.4)), iron, 0.13, -0.25, 0.04));
  // forked bracket, axle and the handle with a leather grip
  for (const x of [-1, 1]) g.add(mesh(box(0.016, 0.07, 0.08), iron, x * 0.035, 0, 0.07));
  put(g, mesh(cyl(0.016, 0.016, 0.1, 8), brass, 0, 0, 0.07)).rotation.z = Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, 0.07);
  g.add(pivot);
  pivot.add(mesh(cyl(0.012, 0.02, 0.26, 8), iron, 0, 0.13, 0));
  pivot.add(mesh(cyl(0.024, 0.024, 0.02, 8), brass, 0, 0.25, 0));
  pivot.add(mesh(cyl(0.022, 0.02, 0.1, 8), leather, 0, 0.31, 0));
  for (const y of [0.28, 0.31, 0.34]) pivot.add(mesh(geo('lwrap', () => new THREE.TorusGeometry(0.022, 0.003, 4, 10).rotateX(Math.PI / 2)), leather, 0, y, 0));
  pivot.add(mesh(geo('knob', () => new THREE.SphereGeometry(0.035, 10, 8)), iron, 0, 0.375, 0));
  pivot.rotation.x = 0.6;
  bake(b.root);
  const setGems = (k: number) => { idleGem.emissiveIntensity = 1.4 * (1 - k) + 0.1 * k; pulledGem.emissiveIntensity = 0.1 * (1 - k) + 1.6 * k; };
  b.setState = (s, animate) => {
    const target = s === 'pulled' ? 2.4 : 0.6;
    const toward = (x: number) => (x - 0.6) / 1.8;
    if (!animate) { pivot.rotation.x = target; setGems(toward(target)); return Promise.resolve(); }
    const from = pivot.rotation.x;
    return b.tw.run(0.7, (k) => { pivot.rotation.x = from + (target - from) * k; setGems(toward(from + (target - from) * k)); }, ease.outBack);
  };
  return finish('lever', b);
}

function rubble(opts: PropOptions): Prop {
  const b = base('rubble', opts);
  const r = rng(opts.seed ?? 11);
  const f = famOf(opts);
  const light = carved(f), dark = carved(f, true);
  const dust = cachedMat(`dust-${f}`, () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: new THREE.Color(STONE[f][1]).lerp(new THREE.Color(0x3a332c), 0.4), roughness: 1 }));
  // a low mound of grit the pieces sit in
  put(b.root, mesh(geo('rubmound', () => new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2)), dust, 0, 0, 0)).scale.set(0.46, 0.07, 0.38);
  // fallen fluted drum with a sheared top, and a broken capital
  const drum = new THREE.Group();
  drum.position.set(0.1, 0.13, -0.05);
  drum.rotation.set(Math.PI / 2, 0, 0.5 + r() * 0.3);
  b.root.add(drum);
  drum.add(mesh(fluted('rubdrum', 0.11, 0.12, 0.3, 10, 0.02), dark));
  drum.add(mesh(cyl(0.112, 0.122, 0.296, 10), dark));
  const cap = put(b.root, mesh(cyl(0.17, 0.12, 0.09, 8), light, -0.24, 0.06, -0.2));
  cap.rotation.set(0.35, r() * 3, 0.2);
  // squared wall blocks, one tilted against the drum
  let i = 0;
  for (const [x, z, y, rx, ry, rz] of [[-0.18, 0.18, 0.07, 0, 0.4, 0], [0.32, 0.22, 0.1, 0.5, -0.3, 0.2], [-0.02, -0.32, 0.06, 0, 1.2, 0.1]]) {
    const s = 0.8 + r() * 0.3;
    put(b.root, mesh(box(0.26 * s, 0.14 * s, 0.17 * s), i++ % 2 ? light : dark, x, y, z)).rotation.set(rx, ry, rz);
  }
  // a voussoir from the vault above
  const vous = put(b.root, mesh(slab('rubvous', () => [new V2(-0.08, 0), new V2(0.08, 0), new V2(0.11, 0.17), new V2(-0.11, 0.17)], 0.14), dark, 0.36, 0.06, -0.18));
  vous.rotation.set(-Math.PI / 2 + 0.15, 0, 0.9);
  // chips and gravel
  for (i = 0; i < 14; i++) {
    const s = 0.025 + r() * (i < 5 ? 0.07 : 0.03);
    const a = r() * Math.PI * 2, d = 0.15 + r() * 0.35;
    const rock = mesh(geo(`rub${i % 3}`, () => new THREE.DodecahedronGeometry(1, 0)), i % 3 ? light : dark, Math.cos(a) * d, s * 0.5, Math.sin(a) * d);
    rock.scale.set(s, s * (0.5 + r() * 0.4), s * (0.8 + r() * 0.4));
    rock.rotation.set(r() * 3, r() * 3, r() * 3);
    b.root.add(rock);
  }
  bake(b.root);
  return finish('rubble', b);
}

/** A way up (`<`) indoors: a spiral stair winding round a newel out of the cell, its treads climbing past the walls' tops. */
function spiralStair(opts: PropOptions): Prop {
  const b = base('spiral_stair', opts);
  const f = famOf(opts);
  const tread = cachedMat(`tread-${f}`, () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: new THREE.Color(STONE[f][0]).multiplyScalar(0.74), roughness: 0.9 }));
  const riser = carved(f, true);
  b.root.add(mesh(cyl(0.08, 0.1, 3.1, 10), riser, 0, 1.55 - 0.1, 0)); // the newel
  for (let k = 0; k < 16; k++) {
    const a = k * (Math.PI * 2 / 11), y = 0.05 + k * 0.18;
    const step = put(b.root, mesh(box(0.4, 0.08, 0.2), tread, Math.cos(a) * 0.27, y, Math.sin(a) * 0.27));
    step.rotation.y = -a;
    const under = put(b.root, mesh(box(0.38, 0.1, 0.16), riser, Math.cos(a) * 0.27, y - 0.09, Math.sin(a) * 0.27));
    under.rotation.y = -a;
  }
  bake(b.root);
  return finish('spiral_stair', b);
}

function stairs(opts: PropOptions): Prop {
  const b = base('stairs', opts);
  const r = rng(opts.seed ?? 5);
  const f = famOf(opts);
  // Treads sit a value below the flagstones: a flight of pale planks used to outshine the miniatures beside it (art review).
  const tread = cachedMat(`tread-${f}`, () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: new THREE.Color(STONE[f][0]).multiplyScalar(0.74), roughness: 0.9 }));
  const riser = carved(f, true), cut = groove();
  const worn = cachedMat(`worn-${f}`, () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: new THREE.Color(STONE[f][0]).multiplyScalar(0.84), roughness: 0.6 }));
  // full-width steps so a row of stair cells reads as one broad flight going down toward +z
  for (let i = 0; i < 3; i++) {
    const top = -i * 0.09, z = -0.33 + i * 0.33;
    b.root.add(mesh(box(0.98, 0.09, 0.32), tread, 0, top - 0.045, z));
    b.root.add(mesh(box(0.98, 0.2, 0.3), riser, 0, top - 0.19, z - 0.005));
    put(b.root, mesh(cyl(0.02, 0.02, 0.98, 6), tread, 0, top - 0.02, z + 0.15)).rotation.z = Math.PI / 2;
    b.root.add(mesh(box(0.98, 0.006, 0.006), cut, 0, top + 0.001, z - 0.159));
    // a block joint somewhere along the tread, and a smoother, paler path worn down the middle
    b.root.add(mesh(box(0.006, 0.006, 0.32), cut, -0.3 + r() * 0.6, top + 0.001, z));
    b.root.add(mesh(box(0.4, 0.004, 0.2), worn, (r() - 0.5) * 0.1, top + 0.002, z + 0.02));
    r(); // the dropped dust mounds read as tokens from the table; keep the seed sequence so chips stay put
  }
  // one chipped nosing, the chip fallen on the step below
  if (r() > 0.4) {
    const x = (r() - 0.5) * 0.7;
    b.root.add(mesh(box(0.1, 0.05, 0.08), riser, x, -0.11, 0.13)); // stone, not the near-black joint: read as a chip, not a hole
    b.root.add(mesh(geo('stchip', () => new THREE.DodecahedronGeometry(0.045, 0)), tread, x + 0.06, -0.15, 0.3));
  }
  bake(b.root);
  return finish('stairs', b);
}

function runeFloor(opts: PropOptions): Prop {
  const b = base('rune_floor', opts);
  // brass inlay set into the flagstone, with the warding circle glowing inside it
  put(b.root, mesh(geo('runeinlay', () => new THREE.TorusGeometry(0.34, 0.01, 3, 48).rotateX(Math.PI / 2)), getBrassMaterial(), 0, 0.004, 0)).scale.y = 0.4;
  // sapphire is reserved for movement highlights: wards glow in the chapter's metal (bronze, rust, spectral violet)
  const ward = ({ basalt: 0xc0603a, marble: 0x9a74e0 } as Partial<Record<Family, number>>)[famOf(opts)] ?? 0xc89048;
  const mat = new THREE.MeshBasicMaterial({ map: wardTexture(), color: ward, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const p = new THREE.Mesh(geo('rplane2', () => new THREE.PlaneGeometry(0.66, 0.66).rotateX(-Math.PI / 2)), mat);
  p.position.y = 0.012;
  p.rotation.y = (opts.seed ?? 0) * 0.7;
  b.root.add(p);
  let active = false;
  const ph = Math.random() * 6;
  b.onUpdate.push((dt, t) => {
    mat.opacity = (active ? 0.75 : 0.26) + 0.12 * Math.sin(t * 2 + ph);
    if (active) p.rotation.y += dt * 0.3;
  });
  b.setState = async (s) => { active = s === 'active'; };
  return finish('rune_floor', b);
}

function candles(opts: PropOptions): Prop {
  const b = base('candles', opts);
  const r = rng(opts.seed ?? 13);
  const wax = cachedMat('wax', () => new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6, emissive: 0x3a2a10, emissiveIntensity: 0.25 }));
  const oldWax = cachedMat('oldwax', () => new THREE.MeshStandardMaterial({ color: 0xc9b896, roughness: 0.7 }));
  const wick = cachedMat('wick', () => new THREE.MeshBasicMaterial({ color: 0x1a120c }));
  const brass = getBrassMaterial();
  // pool of melted wax the cluster stands in
  put(b.root, mesh(geo('waxpool', () => new THREE.CylinderGeometry(1, 1, 1, 18)), oldWax, 0, 0.004, 0)).scale.set(0.3, 0.008, 0.26);
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = 0.05 + r() * 0.22;
    put(b.root, mesh(geo('waxblob', () => new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), oldWax, Math.cos(a) * d, 0.006, Math.sin(a) * d)).scale.set(0.05 + r() * 0.04, 0.012, 0.04 + r() * 0.04);
  }
  // the tallest candle stands on a brass dish
  put(b.root, mesh(cyl(0.07, 0.05, 0.015, 12), brass, 0, 0.012, 0));
  b.root.add(mesh(geo('dishrim', () => new THREE.TorusGeometry(0.07, 0.006, 4, 16).rotateX(Math.PI / 2)), brass, 0, 0.02, 0));
  b.root.add(mesh(cyl(0.012, 0.018, 0.05, 8), brass, 0, 0.045, 0));
  const spots: [number, number, number, number][] = [[0, 0, 0.07, 0.3]];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.6, d = 0.11 + r() * 0.12;
    spots.push([Math.cos(a) * d, Math.sin(a) * d, 0, 0.06 + r() * 0.17]);
  }
  const flames: { f: THREE.Sprite; ph: number; s: number }[] = [];
  spots.forEach(([x, z, y0, h], i) => {
    const rad = i === 0 ? 0.026 : 0.018 + r() * 0.012;
    b.root.add(mesh(cyl(rad * 0.95, rad, h, 9), wax, x, y0 + h / 2, z));
    // dished top, a lip of drips and a few runs down the side
    put(b.root, mesh(geo('waxlip', () => new THREE.TorusGeometry(1, 0.25, 4, 10).rotateX(Math.PI / 2)), wax, x, y0 + h - 0.004, z)).scale.setScalar(rad * 0.85);
    for (let k = 0; k < 2 + Math.floor(r() * 2); k++) {
      const a = r() * Math.PI * 2, len = 0.02 + r() * h * 0.5;
      put(b.root, mesh(geo('waxrun', () => new THREE.CapsuleGeometry(1, 1, 2, 5)), wax, x + Math.cos(a) * rad, y0 + h - len / 2 - 0.005, z + Math.sin(a) * rad)).scale.set(0.006, len / 2, 0.006);
    }
    b.root.add(mesh(cyl(0.0025, 0.0025, 0.018, 4), wick, x, y0 + h + 0.009, z));
    const s = 0.07 + rad * 1.2;
    const fl = flame(s);
    fl.position.set(x, y0 + h + 0.03, z);
    b.root.add(fl);
    flames.push({ f: fl, ph: r() * 10, s });
  });
  // one candle toppled and snuffed
  const fallen = put(b.root, mesh(cyl(0.017, 0.019, 0.12, 9), oldWax, -0.2, 0.019, 0.17));
  fallen.rotation.set(0, r() * 3, Math.PI / 2);
  // warm light pooled on the floor
  const glow = new THREE.Mesh(geo('candleglow', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: softSprite(), color: 0xffa040, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(0.9, 1, 0.9);
  glow.position.y = 0.012;
  b.root.add(glow);
  bake(b.root);
  b.onUpdate.push((_d, t) => {
    for (const { f, ph, s } of flames) {
      const k = 1 + 0.18 * Math.sin(t * 12 + ph) + 0.08 * Math.sin(t * 23 + ph * 2);
      f.scale.set(s * 0.6 * (2 - k) * 0.95, s * k, 1);
    }
    (glow.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.05 * Math.sin(t * 9);
  });
  return finish('candles', b);
}

function bones(opts: PropOptions): Prop {
  const b = base('bones', opts);
  const r = rng(opts.seed ?? 17);
  const bone = cachedMat('bone', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0xb0a284, roughness: 0.8 }));
  const old = cachedMat('oldbone', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x8f8268, roughness: 0.9 }));
  const hole = groove();
  // skull with sockets, nasal cavity and upper teeth; the jaw lies beside it
  const skull = new THREE.Group();
  skull.position.set(0.1, 0.055, 0.06);
  skull.rotation.set(-0.25, r() * 1.2 - 0.6, 0.35);
  b.root.add(skull);
  skull.add(mesh(geo('skullcap', () => new THREE.SphereGeometry(0.06, 12, 9).scale(0.95, 0.9, 1.1)), bone, 0, 0.01, -0.01));
  skull.add(mesh(geo('skullface', () => new THREE.SphereGeometry(0.042, 10, 7).scale(1, 0.85, 0.8)), bone, 0, -0.018, 0.035));
  for (const s of [-1, 1]) skull.add(mesh(geo('socket', () => new THREE.SphereGeometry(0.015, 8, 6)), hole, s * 0.021, -0.004, 0.058));
  skull.add(mesh(geo('nasal', () => new THREE.ConeGeometry(0.008, 0.02, 4).rotateX(Math.PI)), hole, 0, -0.026, 0.062));
  skull.add(mesh(box(0.042, 0.012, 0.012), bone, 0, -0.047, 0.05));
  for (let i = 0; i < 5; i++) skull.add(mesh(box(0.004, 0.006, 0.003), hole, -0.016 + i * 0.008, -0.047, 0.0565));
  const jaw = put(b.root, mesh(geo('jaw', () => new THREE.TorusGeometry(0.035, 0.007, 4, 10, Math.PI)), old, 0.21, 0.008, 0.13));
  jaw.rotation.set(-Math.PI / 2, 0, r() * 3);
  // long bones with knobbed ends
  const longBone = (len: number, mat: THREE.Material, x: number, z: number, yaw: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.016, z);
    g.rotation.set(0, yaw, Math.PI / 2);
    b.root.add(g);
    g.add(mesh(cyl(0.011, 0.013, len, 6), mat));
    for (const s of [-1, 1]) for (const o of [-1, 1]) g.add(mesh(geo('condyle', () => new THREE.SphereGeometry(0.014, 6, 5)), mat, o * 0.008, s * len / 2, 0));
  };
  longBone(0.26, bone, -0.12, -0.05, 0.6 + r() * 0.4);
  longBone(0.22, old, -0.02, 0.12, -0.9 + r() * 0.4);
  longBone(0.18, bone, -0.2, 0.14, 2.1 + r() * 0.4);
  // a few ribs and scattered vertebrae
  for (let i = 0; i < 4; i++) {
    const rib = put(b.root, mesh(geo('rib', () => new THREE.TorusGeometry(0.07, 0.005, 4, 10, Math.PI * 0.7)), i % 2 ? old : bone, -0.02 + i * 0.035, 0.006, -0.17 + (r() - 0.5) * 0.04));
    rib.rotation.set(-Math.PI / 2, 0, 0.4 + r() * 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2, d = 0.1 + r() * 0.2;
    const v = put(b.root, mesh(geo('vert', () => new THREE.CylinderGeometry(0.013, 0.013, 0.014, 7)), old, Math.cos(a) * d, 0.007, Math.sin(a) * d));
    v.rotation.set(r(), r() * 3, r());
    put(b.root, mesh(box(0.006, 0.006, 0.018), old, Math.cos(a) * d, 0.012, Math.sin(a) * d + 0.012)).rotation.y = r() * 3;
  }
  bake(b.root);
  return finish('bones', b);
}

function lootBag(opts: PropOptions): Prop {
  const b = base('loot_bag', opts, 0.36);
  const leather = cachedMat('bagleather', () => { const m = new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x6a4a2e, roughness: 0.85 }); m.flatShading = true; return m; });
  const patch = cachedMat('bagpatch', () => new THREE.MeshStandardMaterial({ map: paintGrain(), color: 0x4a3220, roughness: 0.9 }));
  const cord = cachedMat('bagcord', () => new THREE.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 0.9 }));
  const gold = cachedMat('coingold', () => new THREE.MeshStandardMaterial({ color: 0xffc64a, metalness: 0.9, roughness: 0.3, emissive: 0x6a4210, emissiveIntensity: 0.6 }));
  const g = new THREE.Group();
  b.root.add(g);
  // a squat pouch with lumpy, flat-shaded folds and a gathered neck
  g.add(mesh(geo('bag2', () => {
    const prof = [new V2(0, 0), new V2(0.12, 0.012), new V2(0.165, 0.07), new V2(0.165, 0.13), new V2(0.12, 0.2), new V2(0.055, 0.235), new V2(0.05, 0.25), new V2(0.085, 0.3), new V2(0.07, 0.31)];
    const lg = new THREE.LatheGeometry(prof, 10);
    const p = lg.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x);
      const k = 1 + 0.08 * Math.sin(a * 5 + y * 20) * Math.min(1, y * 8);
      p.setXYZ(i, x * k, y, z * k);
    }
    lg.computeVertexNormals();
    return lg;
  }), leather));
  // stitched patch on the side
  put(g, mesh(box(0.05, 0.04, 0.012), patch, 0.07, 0.1, 0.145)).rotation.y = 0.45;
  for (let i = 0; i < 3; i++) put(g, mesh(box(0.01, 0.003, 0.004), cord, 0.055 + i * 0.016, 0.12, 0.156 - i * 0.007)).rotation.y = 0.45;
  // drawstring cinched twice, its ends hanging loose
  for (const y of [0.24, 0.255]) g.add(mesh(geo('bagtie', () => new THREE.TorusGeometry(0.056, 0.008, 4, 12).rotateX(Math.PI / 2)), cord, 0, y, 0));
  g.add(strut(new THREE.Vector3(0.05, 0.25, 0.02), new THREE.Vector3(0.1, 0.16, 0.08), 0.005, cord));
  g.add(strut(new THREE.Vector3(0.05, 0.25, -0.01), new THREE.Vector3(0.09, 0.14, -0.03), 0.005, cord));
  // coins peeking from the mouth and one stuck to the side
  for (const [x, y, z, rx] of [[0.0, 0.31, 0.01, 0.3], [0.025, 0.305, -0.02, -0.5], [-0.02, 0.3, 0.02, 0.9]]) {
    put(g, mesh(geo('coin', () => new THREE.CylinderGeometry(0.022, 0.022, 0.005, 12)), gold, x, y, z)).rotation.set(rx, 0, 0.4);
  }
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), color: 0xffd27a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  glint.scale.set(0.35, 0.35, 1);
  glint.position.y = 0.32;
  g.add(glint);
  bake(b.root);
  b.onUpdate.push((dt, t) => { g.position.y = 0.04 + Math.sin(t * 2.2) * 0.03; g.rotation.y += dt * 0.6; glint.material.opacity = 0.5 + 0.4 * Math.sin(t * 3); });
  b.setState = async (s) => { g.visible = s !== 'taken'; };
  return finish('loot_bag', b);
}

export const createProp: CreateProp = (kind, opts = {}) => {
  switch (kind) {
    case 'door': return door(opts);
    case 'iron_gate': return ironGate(opts);
    case 'chest': case 'trapped_chest': return chest(kind, opts);
    case 'barrel': return barrel(opts);
    case 'sarcophagus': return sarcophagus(opts);
    case 'pillar': case 'broken_pillar': return pillar(kind, opts);
    case 'statue': return statue(opts);
    case 'brazier': return brazier(opts);
    case 'wall_torch': return wallTorch(opts);
    case 'throne': return throne(opts);
    case 'seal': return seal(opts);
    case 'shrine': return shrine(opts);
    case 'lever': return lever(opts);
    case 'rubble': return rubble(opts);
    case 'stairs': return stairs(opts);
    case 'spiral_stair': return spiralStair(opts);
    case 'rune_floor': return runeFloor(opts);
    case 'candles': return candles(opts);
    case 'bones': return bones(opts);
    case 'loot_bag': return lootBag(opts);
    default: return kitProp(kind, opts);
  }
};

const hazes = new Map<number, THREE.MeshBasicMaterial>();
/** A soft pool of coloured light on the floor, one material per colour. */
function haze(hue: number) {
  let m = hazes.get(hue);
  if (!m) {
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    for (const [at, v] of [[0, 110], [0.25, 70], [0.55, 24], [1, 0]] as const) r.addColorStop(at, `rgb(${v},${v},${v})`);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    hazes.set(hue, m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: hue, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -400 }));
  }
  return m;
}

/** A piece of the Blender kit with its states (kit-props.ts), one group each, made when first shown. */
function kitProp(kind: KitKind, opts: PropOptions): Prop {
  const spec = KIT[kind], b = base(kind, opts, spec.ring), made = new Map<string, THREE.Object3D>();
  const holder = put(b.root, new THREE.Group());
  const keyOf = (s: string) => (s in spec.states ? s : Object.keys(spec.states)[0]!);
  let now = '';
  const show = (s: string) => {
    const key = now = keyOf(s), piece = spec.states[key];
    if (piece && !made.has(key)) made.set(key, put(holder, kitPiece(piece)));
    for (const [k, o] of made) o.visible = k === key;
  };
  show('');
  const machine = spec.machine && buildMachine(spec.machine, holder);
  if (machine) { b.onUpdate.push((dt) => machine.update(dt)); b.machine = machine; }
  if (spec.fire) {
    const [x, y, z] = spec.fire, camp = kind === 'camp_fire' || kind === 'hearth' || kind === 'cache_brazier' || kind === 'burning', wick = put(holder, new THREE.Group());
    wick.position.set(x, 0, z);
    if (spec.tongues && lampField.lmOn.value) { wick.position.set(0, 0, 0); put(wick, flames(spec.tongues.map(([fx, fy, fz, size]) => ({ x: fx, y: fy, z: fz, size, tongue: 1 })))); }
    else addFlames(b, wick, y, camp ? 0.5 : 0.07, camp ? 3 : 1);
    const l = addFlickerLight(b, 0xffa25a, camp ? 7 : 2.2, camp ? 6 : 3.4, new THREE.Vector3(x, y + 0.25, z), opts.quality);
    if ('open' in spec.states) b.onUpdate.push(() => { if (!(wick.visible = now !== 'open')) l.intensity = 0; }); // put out
  }
  if (spec.rune) {
    const l = addFlickerLight(b, spec.hue ?? 0x4fdcff, spec.hue ? 7 : 2.6, spec.hue ? 5.5 : 4.2, new THREE.Vector3(...spec.rune), opts.quality);
    if (spec.hue && !(kind in DECOR)) { // under the halls the lamps are baked: what may go out lays its own light on the floor
      const pool = put(b.root, new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), haze(spec.hue)));
      pool.position.set(0, 0.03, 0); pool.raycast = () => {};
      b.onUpdate.push((_, t) => { if (now === 'open') l.intensity = 0; pool.visible = now !== 'open'; pool.scale.setScalar(1 + 0.04 * Math.sin(t * 1.7)); });
    }
  }
  if (spec.warm) addFlickerLight(b, 0xffab5e, 3, 4.2, new THREE.Vector3(...spec.warm), opts.quality);
  b.setState = async (s, animate) => {
    if (machine) return machine.set(s, animate);
    const key = keyOf(s), old = made.get(now), next = spec.states[key];
    if (!animate || !spec.motion || !(key !== now || s === 'falling' || spec.motion === 'float' || spec.motion === 'crank')) return show(s);
    await Promise.all([spec.states[now], next].map((p) => p && loadKit(p.model))).catch(() => {});
    switch (spec.motion) {
      case 'fall':
        if (key === 'fallen') await tumble(b.tw, holder, old!, 'topple', Math.random() * Math.PI * 2, () => { show(s); old!.visible = false; });
        else { show(s); await b.tw.run(0.4, (k) => { holder.position.set(Math.sin(k * 40) * 0.025 * (1 - k), 0, Math.cos(k * 33) * 0.025 * (1 - k)); }, ease.linear); }
        break;
      case 'heap':
        if (key) { await tumble(b.tw, holder, old!, 'scatter'); show(s); }
        else { show(s); await tumble(b.tw, holder, made.get('')!, 'drop'); made.get('')!.visible = true; }
        break;
      case 'lid': if (key === 'open') await lift(old!); show(s); break;
      case 'crank': await wind(old!); break;
      case 'float': // up to the hand that searches it, or under and up again when the water has moved everything
        await b.tw.run(0.35, (k) => { holder.position.y = (key === now ? -0.7 : 0.22) * k; }, ease.outCubic);
        show(s);
        await b.tw.run(0.8, (k) => { holder.position.y = (key === 'open' ? 0.22 : -0.7) * (1 - k) + Math.sin(k * 9) * 0.05 * (1 - k); }, ease.outCubic);
        break;
    }
  };
  /** The lid of a coffer about its hinge: whatever of it lies over the box (furniture.py: coffer). */
  const lift = async (piece: THREE.Object3D) => {
    const hinge = new THREE.Group(), rest = new THREE.Group();
    hinge.position.set(0, 0.42, -0.2);
    for (const m of piece.children) if (m instanceof THREE.Mesh) for (const s of stonesOf(m.geometry as THREE.BufferGeometry)) {
      const lid = s.middle.y > 0.42, part = new THREE.Mesh(s.geometry, m.material as THREE.Material);
      part.castShadow = part.receiveShadow = true; part.raycast = () => {};
      part.position.copy(s.middle); if (lid) part.position.sub(hinge.position);
      (lid ? hinge : rest).add(part);
    }
    const whole = new THREE.Group().add(rest, hinge);
    whole.position.copy(piece.position); whole.rotation.copy(piece.rotation); whole.scale.copy(piece.scale);
    holder.add(whole); piece.visible = false;
    await b.tw.run(0.75, (k) => { hinge.rotation.x = -1.15 * k; }, ease.outBack);
    whole.removeFromParent();
  };
  /** The handle of a winch about its drum: whatever of it lies past the post (rellegar_kit.py: winch). */
  const wind = async (piece: THREE.Object3D) => {
    const axle = new THREE.Group(), rest = new THREE.Group();
    axle.position.y = 0.5;
    for (const m of piece.children) if (m instanceof THREE.Mesh) for (const s of stonesOf(m.geometry as THREE.BufferGeometry)) {
      const arm = s.middle.x > 0.4 && Math.abs(s.middle.y - 0.5) < 0.3, part = new THREE.Mesh(s.geometry, m.material as THREE.Material);
      part.castShadow = part.receiveShadow = true; part.raycast = () => {};
      part.position.copy(s.middle); if (arm) part.position.sub(axle.position);
      (arm ? axle : rest).add(part);
    }
    const whole = new THREE.Group().add(rest, axle);
    whole.position.copy(piece.position); whole.rotation.copy(piece.rotation); whole.scale.copy(piece.scale);
    holder.add(whole); piece.visible = false;
    await b.tw.run(2.4, (k) => { axle.rotation.x = -Math.PI * 6 * k + Math.sin(k * Math.PI * 12) * 0.12; }, ease.inOutCubic);
    whole.removeFromParent(); piece.visible = true;
  };
  if (spec.motion === 'float') { // what lies in moving water is never still
    const lag = (opts.seed ?? 0) % 7;
    b.onUpdate.push((_, t) => { if (b.root.userData['afloat']) holder.rotation.set(Math.sin(t * 1.1 + lag) * 0.07, Math.sin(t * 0.37 + lag) * 0.2, Math.sin(t * 1.45 + lag * 2) * 0.09); });
  }
  return finish(kind, b);
}
