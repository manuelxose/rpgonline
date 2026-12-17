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
import { flameSprite, glyphTexture, softSprite } from './textures';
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
    update(dt, t) {
      b.tw.update(dt);
      for (const f of b.onUpdate) f(dt, t);
      if (hl) (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.25 * Math.sin(t * 5);
    },
    setState: (s, a) => b.setState(s, a),
    setHighlight(on) { hl = on; b.ring.visible = on; },
    dispose() {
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

// ---------------------------------------------------------------- builders
function door(opts: PropOptions): Prop {
  const b = base('door', opts);
  const stone = getStoneMaterial(0xe3c8a9);
  const wood = getWoodMaterial('dark');
  const iron = getIronMaterial();
  // frame: jambs + lintel arch
  for (const x of [-0.44, 0.44]) b.root.add(mesh(box(0.14, 1.32, 0.5), stone, x, 0.66, 0));
  b.root.add(mesh(box(1.02, 0.2, 0.52), stone, 0, 1.34, 0));
  const arch = mesh(geo('arch', () => new THREE.TorusGeometry(0.37, 0.06, 6, 16, Math.PI)), stone, 0, 1.06, 0.22);
  b.root.add(arch);
  const keystone = mesh(box(0.14, 0.18, 0.08), stone, 0, 1.43, 0.25);
  b.root.add(keystone);
  b.root.add(mesh(box(0.86, 0.04, 0.5), stone, 0, 0.0, 0));
  for(const z of [-1,1]){
    for (const x of [-.435,.435]){
      for (const y of [.13,1.05]) b.root.add(mesh(box(.21,.09,.59),getBrassMaterial(),x,y,0));
      b.root.add(mesh(box(.047,.85,.047),getBrassMaterial(),x,.6,z*.248));
    }
    const boss = mesh(geo('lintel-gem',()=>new THREE.OctahedronGeometry(.088)),emissiveMat(0xff982f,.82),0,1.32,z*.275);
    boss.scale.y=1.45;b.root.add(boss);
  }
  // hinged panel
  const pivot = new THREE.Group();
  pivot.position.set(-0.37, 0, 0);
  b.root.add(pivot);
  const panel = new THREE.Group();
  panel.position.x = 0.37;
  pivot.add(panel);
  for (let i = 0; i < 5; i++) {
    const w = 0.148;
    const p = mesh(box(w - 0.008, 1.12 - (i % 2) * 0.02, 0.07), wood, -0.296 + i * w, 0.58, 0);
    panel.add(p);
  }
  // rounded top filler
  panel.add(mesh(geo('doortop', () => new THREE.CylinderGeometry(0.37, 0.37, 0.07, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2)), wood, 0, 1.12, 0));
  for (const y of [0.25, 0.85]) panel.add(mesh(box(0.76, 0.06, 0.09), iron, 0, y, 0));
  for (const y of [0.25, 0.85]) for (const x of [-0.3, -0.1, 0.1, 0.3]) panel.add(mesh(geo('stud', () => new THREE.SphereGeometry(0.018, 6, 4)), iron, x, y, 0.05));
  const handle = mesh(geo('ring', () => new THREE.TorusGeometry(0.05, 0.011, 6, 14)), iron, 0.24, 0.56, 0.07);
  handle.material=getBrassMaterial();
  panel.add(handle);
  const reverse=handle.clone();reverse.position.z*=-1;panel.add(reverse);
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
  const stone = getStoneMaterial(0x6e6862);
  const iron = getIronMaterial();
  for (const x of [-0.44, 0.44]) b.root.add(mesh(box(0.16, 1.5, 0.56), stone, x, 0.75, 0));
  b.root.add(mesh(box(1.04, 0.26, 0.58), stone, 0, 1.5, 0));
  const key = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0xff7a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  key.position.set(0, 1.5, 0.3);
  b.root.add(key);
  const key2 = key.clone(); key2.position.z = -0.3; key2.rotation.y = Math.PI; b.root.add(key2);
  const bars = new THREE.Group();
  b.root.add(bars);
  for (let i = 0; i < 6; i++) {
    const x = -0.31 + i * 0.124;
    bars.add(mesh(cyl(0.022, 0.022, 1.3, 6), iron, x, 0.68, 0));
    bars.add(mesh(geo('spike', () => new THREE.ConeGeometry(0.035, 0.1, 6).rotateX(Math.PI)), iron, x, 0.02, 0));
  }
  for (const y of [0.3, 0.75, 1.15]) bars.add(mesh(box(0.74, 0.05, 0.05), iron, 0, y, 0));
  let glowT = 0;
  b.onUpdate.push((dt, t) => { glowT += dt; (key.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.3 * Math.sin(t * 2.2); key2.material = key.material; });
  b.setState = (s, animate) => {
    const target = s === 'open' ? 1.05 : 0;
    if (!animate) { bars.position.y = target; return Promise.resolve(); }
    const from = bars.position.y;
    return b.tw.run(1.3, (k) => { bars.position.y = from + (target - from) * k; bars.position.x = Math.sin(k * 40) * 0.006 * (1 - k); }, ease.inOutCubic);
  };
  void glowT;
  return finish('iron_gate', b);
}

function chest(kind: 'chest' | 'trapped_chest', opts: PropOptions): Prop {
  const b = base(kind, opts, 0.44);
  const wood = getWoodMaterial('warm');
  const brass = getBrassMaterial();
  const body = new THREE.Group();
  body.rotation.y = 0.25;
  b.root.add(body);
  body.add(mesh(box(0.62, 0.34, 0.4), wood, 0, 0.17, 0));
  for (const x of [-0.24, 0.24]) body.add(mesh(box(0.05, 0.35, 0.42), brass, x, 0.175, 0));
  body.add(mesh(box(0.1, 0.12, 0.03), brass, 0, 0.29, 0.21));
  for (const [x, z] of [[-0.3, -0.19], [0.3, -0.19], [-0.3, 0.19], [0.3, 0.19]]) body.add(mesh(box(0.05, 0.36, 0.05), brass, x, 0.18, z));
  if (kind === 'trapped_chest') body.add(mesh(geo('needle', () => new THREE.SphereGeometry(0.012, 5, 4)), getIronMaterial(), 0.05, 0.3, 0.215));
  const glow = new THREE.Mesh(box(0.54, 0.02, 0.32), goldGlow());
  glow.position.y = 0.33;
  body.add(glow);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.34, -0.2);
  body.add(lidPivot);
  const lid = mesh(geo('lid', () => new THREE.CylinderGeometry(0.2, 0.2, 0.62, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2)), wood, 0, 0, 0.2);
  lidPivot.add(lid);
  for (const x of [-0.24, 0.24]) lidPivot.add(mesh(geo('lidband', () => new THREE.CylinderGeometry(0.205, 0.205, 0.05, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2)), brass, x, 0, 0.2));
  b.setState = (s, animate) => {
    const target = s === 'open' ? -1.95 : 0;
    const glowTo = s === 'open' ? 0.85 : 0;
    if (!animate) { lidPivot.rotation.x = target; (glow.material as THREE.MeshBasicMaterial).opacity = glowTo; return Promise.resolve(); }
    return b.tw.run(0.8, (k) => { lidPivot.rotation.x = target * k; (glow.material as THREE.MeshBasicMaterial).opacity = glowTo * k; }, ease.outBack);
  };
  return finish(kind, b);
}

function barrel(opts: PropOptions): Prop {
  const b = base('barrel', opts, 0.4);
  const r = rng(opts.seed ?? 3);
  const wood = getWoodMaterial('warm');
  const iron = getIronMaterial();
  const whole = new THREE.Group();
  whole.rotation.y = r() * Math.PI;
  b.root.add(whole);
  const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0.25, 0.14), new THREE.Vector2(0.265, 0.27), new THREE.Vector2(0.25, 0.4), new THREE.Vector2(0.2, 0.54), new THREE.Vector2(0, 0.54)];
  whole.add(mesh(geo('barrel', () => new THREE.LatheGeometry(prof, 16)), wood));
  for (const [y, rr] of [[0.06, 0.218], [0.27, 0.268], [0.48, 0.218]]) whole.add(mesh(geo(`hoop${rr}`, () => new THREE.TorusGeometry(rr, 0.014, 5, 20).rotateX(Math.PI / 2)), iron, 0, y, 0));
  const debris = new THREE.Group();
  debris.visible = false;
  b.root.add(debris);
  const staves: { m: THREE.Mesh; dir: THREE.Vector3; rot: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const m = mesh(box(0.08, 0.5, 0.025), wood, Math.cos(a) * 0.2, 0.25, Math.sin(a) * 0.2);
    m.rotation.y = -a;
    debris.add(m);
    staves.push({ m, dir: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), rot: (r() - 0.5) * 2 });
  }
  b.setState = (s, animate) => {
    if (s !== 'broken') { whole.visible = true; debris.visible = false; return Promise.resolve(); }
    whole.visible = false;
    debris.visible = true;
    const apply = (k: number) => staves.forEach((st, i) => {
      st.m.position.set(st.dir.x * (0.2 + k * 0.25), 0.25 * (1 - k) + 0.02 + Math.sin(k * Math.PI) * 0.15, st.dir.z * (0.2 + k * 0.25));
      st.m.rotation.set(k * (1.4 + i * 0.03), -Math.atan2(st.dir.z, st.dir.x), k * st.rot);
    });
    if (!animate) { apply(1); return Promise.resolve(); }
    return b.tw.run(0.55, apply, ease.outCubic);
  };
  return finish('barrel', b);
}

function sarcophagus(opts: PropOptions): Prop {
  const b = base('sarcophagus', opts, 0.5);
  const stone = getPlainStone(0x8a8378);
  const dark = getPlainStone(0x5c5650);
  const g = new THREE.Group();
  g.rotation.y = Math.PI / 2;
  b.root.add(g);
  g.add(mesh(box(0.9, 0.42, 0.56), dark, 0, 0.21, 0));
  g.add(mesh(box(0.94, 0.06, 0.6), stone, 0, 0.03, 0));
  // carved side panels
  for (const z of [-0.285, 0.285]) for (const x of [-0.25, 0, 0.25]) g.add(mesh(box(0.18, 0.22, 0.01), stone, x, 0.22, z));
  const lid = new THREE.Group();
  lid.position.y = 0.42;
  g.add(lid);
  lid.add(mesh(box(0.96, 0.08, 0.6), stone, 0, 0.04, 0));
  // effigy of a resting knight on the lid
  lid.add(mesh(geo('effbody', () => new THREE.CapsuleGeometry(0.11, 0.42, 4, 8).rotateZ(Math.PI / 2)), stone, -0.02, 0.15, 0));
  lid.add(mesh(geo('effhead', () => new THREE.SphereGeometry(0.075, 10, 8)), stone, 0.33, 0.16, 0));
  lid.add(mesh(box(0.5, 0.03, 0.05), stone, -0.05, 0.27, 0));
  lid.add(mesh(box(0.06, 0.02, 0.14), stone, 0.12, 0.27, 0));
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
  const stone = getStoneMaterial(0x958c80);
  const plain = getPlainStone(0x8a8276);
  b.root.add(mesh(box(0.74, 0.14, 0.74), plain, 0, 0.07, 0));
  b.root.add(mesh(cyl(0.3, 0.34, 0.12, 16), plain, 0, 0.2, 0));
  const h = kind === 'pillar' ? 1.45 : 0.55 + r() * 0.3;
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) prof.push(new THREE.Vector2(0.23 - Math.sin((i / 8) * Math.PI) * 0.015, (i / 8) * h));
  const shaft = mesh(geo(`shaft${h.toFixed(2)}`, () => new THREE.LatheGeometry(prof, 12)), stone, 0, 0.26, 0);
  b.root.add(shaft);
  // flutes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.root.add(mesh(box(0.03, h * 0.92, 0.03), plain, Math.cos(a) * 0.225, 0.26 + h / 2, Math.sin(a) * 0.225));
  }
  if (kind === 'pillar') {
    b.root.add(mesh(cyl(0.34, 0.26, 0.16, 16), plain, 0, 0.26 + h + 0.08, 0));
    b.root.add(mesh(box(0.8, 0.14, 0.8), plain, 0, 0.26 + h + 0.23, 0));
  } else {
    const top = mesh(geo('ptop', () => new THREE.ConeGeometry(0.24, 0.3, 7)), stone, 0.03, 0.26 + h + 0.1, 0);
    top.rotation.z = 0.5;
    b.root.add(top);
    for (let i = 0; i < 5; i++) {
      const rock = mesh(geo(`rock${i}`, () => new THREE.DodecahedronGeometry(0.06 + i * 0.015, 0)), stone, (r() - 0.5) * 0.7, 0.05, (r() - 0.5) * 0.7);
      rock.rotation.set(r() * 3, r() * 3, r() * 3);
      b.root.add(rock);
    }
  }
  return finish(kind, b);
}

function statue(opts: PropOptions): Prop {
  const b = base('statue', opts);
  const stone = getPlainStone(0x9c968c);
  const dark = getPlainStone(0x6f6a62);
  b.root.add(mesh(box(0.7, 0.26, 0.7), dark, 0, 0.13, 0));
  b.root.add(mesh(box(0.6, 0.08, 0.6), stone, 0, 0.3, 0));
  const fig = new THREE.Group();
  fig.position.y = 0.34;
  b.root.add(fig);
  // robed knight leaning on a greatsword
  const robe = [new THREE.Vector2(0, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.2, 0.3), new THREE.Vector2(0.16, 0.6), new THREE.Vector2(0.17, 0.72), new THREE.Vector2(0, 0.74)];
  fig.add(mesh(geo('srobe', () => new THREE.LatheGeometry(robe, 12)), stone));
  fig.add(mesh(geo('schest', () => new THREE.CapsuleGeometry(0.15, 0.16, 4, 10)), stone, 0, 0.82, 0));
  fig.add(mesh(geo('spaul', () => new THREE.SphereGeometry(0.09, 10, 8)), stone, -0.17, 0.92, 0));
  fig.add(mesh(geo('spaul', () => new THREE.SphereGeometry(0.09, 10, 8)), stone, 0.17, 0.92, 0));
  fig.add(mesh(geo('shead', () => new THREE.SphereGeometry(0.095, 12, 10)), stone, 0, 1.07, 0));
  fig.add(mesh(geo('shelm', () => new THREE.CylinderGeometry(0.1, 0.11, 0.1, 12)), dark, 0, 1.1, 0));
  // arms resting on the sword pommel
  for (const s of [-1, 1]) {
    const arm = mesh(geo('sarm', () => new THREE.CapsuleGeometry(0.045, 0.24, 3, 8)), stone, s * 0.12, 0.76, 0.1);
    arm.rotation.x = -0.7; arm.rotation.z = s * 0.4;
    fig.add(arm);
  }
  fig.add(mesh(box(0.05, 0.75, 0.018), stone, 0, 0.36, 0.22));
  fig.add(mesh(box(0.22, 0.04, 0.04), stone, 0, 0.72, 0.22));
  fig.add(mesh(geo('spom', () => new THREE.SphereGeometry(0.035, 8, 6)), stone, 0, 0.8, 0.22));
  // weathering: a broken chunk at the shoulder
  const chunk = mesh(geo('schunk', () => new THREE.DodecahedronGeometry(0.06, 0)), dark, 0.32, 0.05, 0.18);
  b.root.add(chunk);
  return finish('statue', b);
}

function brazier(opts: PropOptions): Prop {
  const b = base('brazier', opts);
  const iron = getIronMaterial();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = mesh(cyl(0.025, 0.03, 0.78, 6), iron, Math.cos(a) * 0.17, 0.36, Math.sin(a) * 0.17);
    leg.rotation.z = Math.cos(a) * 0.28; leg.rotation.x = -Math.sin(a) * 0.28;
    b.root.add(leg);
    b.root.add(mesh(geo('foot', () => new THREE.SphereGeometry(0.04, 6, 5)), iron, Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28));
  }
  b.root.add(mesh(geo('ring2', () => new THREE.TorusGeometry(0.16, 0.015, 5, 16).rotateX(Math.PI / 2)), iron, 0, 0.35, 0));
  const bowl = [new THREE.Vector2(0.02, 0), new THREE.Vector2(0.18, 0.04), new THREE.Vector2(0.27, 0.14), new THREE.Vector2(0.3, 0.2), new THREE.Vector2(0.27, 0.2), new THREE.Vector2(0.2, 0.1), new THREE.Vector2(0.02, 0.07)];
  b.root.add(mesh(geo('bowl', () => new THREE.LatheGeometry(bowl, 18)), iron, 0, 0.7, 0));
  const coals = mesh(geo('coals', () => new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1)), emissiveMat(0xff6a1a, 2.2), 0, 0.8, 0, false);
  b.root.add(coals);
  addFlames(b, b.root, 0.82, 0.55, 3);
  addFlickerLight(b, 0xff9a4a, 9, 6.5, new THREE.Vector3(0, 1.2, 0), opts.quality);
  return finish('brazier', b);
}

function wallTorch(opts: PropOptions): Prop {
  const b = base('wall_torch', opts, 0.01);
  const iron = getIronMaterial();
  const g = new THREE.Group();
  g.position.set(0, 0.78, 0.52);
  b.root.add(g);
  g.add(mesh(box(0.12, 0.2, 0.03), iron, 0, 0, -0.01));
  const arm = mesh(cyl(0.015, 0.015, 0.2, 5), iron, 0, 0.03, 0.08);
  arm.rotation.x = Math.PI / 2 - 0.5;
  g.add(arm);
  g.add(mesh(geo('cup', () => new THREE.CylinderGeometry(0.06, 0.035, 0.08, 8, 1, true)), iron, 0, 0.1, 0.15));
  const stick = mesh(cyl(0.025, 0.02, 0.3, 6), getWoodMaterial('dark'), 0, 0.16, 0.15);
  g.add(stick);
  addFlames(b, g, 0.3, 0.42, 3);
  addFlickerLight(b, 0xffa050, 6, 5.5, new THREE.Vector3(0, 1.25, 0.85), opts.quality);
  return finish('wall_torch', b);
}

function throne(opts: PropOptions): Prop {
  const b = base('throne', opts);
  const stone = getPlainStone(0x4a4540);
  const gold = getBrassMaterial();
  b.root.add(mesh(box(1.0, 0.18, 0.9), stone, 0, 0.09, 0));
  b.root.add(mesh(box(0.86, 0.18, 0.76), stone, 0, 0.27, 0));
  b.root.add(mesh(box(0.7, 0.24, 0.6), stone, 0, 0.48, 0.02));
  b.root.add(mesh(box(0.72, 0.04, 0.62), gold, 0, 0.61, 0.02));
  for (const x of [-0.36, 0.36]) {
    b.root.add(mesh(box(0.12, 0.42, 0.6), stone, x, 0.66, 0.02));
    b.root.add(mesh(geo('armknob', () => new THREE.SphereGeometry(0.07, 8, 6)), gold, x, 0.9, 0.3));
  }
  // tall back, cracked: two pieces with a missing chunk
  b.root.add(mesh(box(0.74, 1.2, 0.16), stone, 0, 1.2, -0.27));
  const top = mesh(box(0.5, 0.5, 0.16), stone, -0.12, 2.0, -0.27);
  top.rotation.z = 0.12;
  b.root.add(top);
  b.root.add(mesh(box(0.76, 0.06, 0.18), gold, 0, 1.8, -0.27));
  for (const x of [-0.25, 0, 0.25]) b.root.add(mesh(geo('spikeg', () => new THREE.ConeGeometry(0.05, 0.3, 6)), gold, x - 0.1, 2.35, -0.27));
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0xff6a20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  ember.position.set(0, 1.35, -0.18);
  b.root.add(ember);
  b.onUpdate.push((_d, t) => { (ember.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.3 * Math.sin(t * 1.7); });
  // fallen fragment
  const frag = mesh(box(0.3, 0.2, 0.14), stone, 0.45, 0.1, 0.35);
  frag.rotation.set(0.3, 0.6, 1.2);
  b.root.add(frag);
  return finish('throne', b);
}

function seal(opts: PropOptions): Prop {
  const b = base('seal', opts);
  const stone = getPlainStone(0x7d766c);
  const ped = [new THREE.Vector2(0, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0.3, 0.08), new THREE.Vector2(0.18, 0.14), new THREE.Vector2(0.14, 0.5), new THREE.Vector2(0.22, 0.6), new THREE.Vector2(0.22, 0.66), new THREE.Vector2(0, 0.66)];
  b.root.add(mesh(geo('ped', () => new THREE.LatheGeometry(ped, 14)), stone));
  const disk = new THREE.Group();
  disk.position.y = 0.95;
  b.root.add(disk);
  disk.add(mesh(cyl(0.24, 0.24, 0.05, 20), getPlainStone(0x5c5852)));
  const glyphMat = new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0x6fa8ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const g = new THREE.Mesh(geo('glyphc', () => new THREE.CircleGeometry(0.22, 24)), glyphMat);
    g.rotation.x = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.position.y = 0.03 * s;
    disk.add(g);
  }
  disk.rotation.x = 1.15;
  const light = new THREE.PointLight(0x5f9bff, 0, 4, 2);
  light.position.y = 1.0;
  b.root.add(light);
  b.lights.push(light);
  let active = false;
  b.onUpdate.push((dt, t) => {
    disk.position.y = 0.95 + Math.sin(t * 1.5) * 0.04;
    disk.rotation.z += dt * (active ? 1.4 : 0.25);
    glyphMat.opacity = active ? 0.85 + 0.15 * Math.sin(t * 4) : 0.22 + 0.06 * Math.sin(t * 2);
  });
  b.setState = (s, animate) => {
    active = s === 'active';
    const to = active ? (opts.quality === 'low' ? 0 : 3.5) : 0;
    if (!animate) { light.intensity = to; return Promise.resolve(); }
    return b.tw.run(0.8, (k) => { light.intensity = to * k; disk.rotation.x = 1.15 + (active ? -1.15 * k : 0); }, ease.outCubic);
  };
  return finish('seal', b);
}

function shrine(opts: PropOptions): Prop {
  const b = base('shrine', opts);
  const stone = getPlainStone(0x8f897e);
  b.root.add(mesh(box(0.7, 0.12, 0.5), stone, 0, 0.06, 0));
  b.root.add(mesh(box(0.56, 0.4, 0.38), stone, 0, 0.32, 0));
  b.root.add(mesh(box(0.66, 0.06, 0.46), getBrassMaterial(), 0, 0.55, 0));
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x7fe0b0, emissive: 0x3fbf85, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 });
  const crystal = mesh(geo('crys', () => new THREE.OctahedronGeometry(0.14, 0).scale(1, 1.8, 1)), crystalMat, 0, 0.86, 0, false);
  b.root.add(crystal);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const s = mesh(geo('crys2', () => new THREE.OctahedronGeometry(0.06, 0).scale(1, 1.8, 1)), crystalMat, Math.cos(a) * 0.15, 0.64, Math.sin(a) * 0.1, false);
    s.rotation.z = Math.cos(a) * 0.4;
    b.root.add(s);
  }
  const light = new THREE.PointLight(0x6fe0a8, opts.quality === 'low' ? 0 : 2.5, 3.5, 2);
  light.position.y = 0.9;
  b.root.add(light);
  b.lights.push(light);
  let used = false;
  b.onUpdate.push((dt, t) => {
    crystal.rotation.y += dt * 0.6;
    crystal.position.y = 0.86 + Math.sin(t * 1.3) * 0.03;
    crystalMat.emissiveIntensity = used ? 0.15 : 1.4 + 0.4 * Math.sin(t * 2.3);
  });
  b.setState = (s, animate) => {
    used = s === 'used';
    const to = used ? 0 : light.intensity;
    if (!animate) { light.intensity = to; return Promise.resolve(); }
    const from = light.intensity;
    return b.tw.run(1.0, (k) => { light.intensity = from + (to - from) * k; });
  };
  return finish('shrine', b);
}

function lever(opts: PropOptions): Prop {
  const b = base('lever', opts, 0.01);
  const iron = getIronMaterial();
  const g = new THREE.Group();
  g.position.set(0, 0.55, 0.52);
  b.root.add(g);
  g.add(mesh(box(0.3, 0.42, 0.05), getPlainStone(0x6c665e), 0, 0, 0));
  g.add(mesh(box(0.06, 0.3, 0.04), iron, 0, 0, 0.04));
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, 0.07);
  g.add(pivot);
  const handle = mesh(cyl(0.018, 0.018, 0.34, 6), iron, 0, 0.17, 0);
  pivot.add(handle);
  pivot.add(mesh(geo('knob', () => new THREE.SphereGeometry(0.04, 8, 6)), getWoodMaterial('dark'), 0, 0.35, 0));
  pivot.rotation.x = 0.6;
  b.setState = (s, animate) => {
    const target = s === 'pulled' ? 2.4 : 0.6;
    if (!animate) { pivot.rotation.x = target; return Promise.resolve(); }
    const from = pivot.rotation.x;
    return b.tw.run(0.7, (k) => { pivot.rotation.x = from + (target - from) * k; }, ease.outBack);
  };
  return finish('lever', b);
}

function rubble(opts: PropOptions): Prop {
  const b = base('rubble', opts);
  const r = rng(opts.seed ?? 11);
  const stone = getStoneMaterial(0x7d756b);
  for (let i = 0; i < 9; i++) {
    const s = 0.08 + r() * 0.16;
    const rock = mesh(geo(`rub${i % 4}`, () => new THREE.DodecahedronGeometry(1, 0)), stone, (r() - 0.5) * 0.75, s * 0.6, (r() - 0.5) * 0.75);
    rock.scale.set(s, s * (0.6 + r() * 0.5), s * (0.8 + r() * 0.4));
    rock.rotation.set(r() * 3, r() * 3, r() * 3);
    b.root.add(rock);
  }
  const col = mesh(cyl(0.2, 0.22, 0.5, 10), getStoneMaterial(0x958c80), 0.1, 0.18, -0.05);
  col.rotation.set(Math.PI / 2, 0.4, 0);
  b.root.add(col);
  return finish('rubble', b);
}

function stairs(opts: PropOptions): Prop {
  const b = base('stairs', opts);
  const r = rng(opts.seed ?? 5);
  const stone = getPlainStone(0x8a8276);
  for (let i = 0; i < 3; i++) {
    const h = 0.12;
    const step = mesh(box(0.98, h, 0.32), stone, (r() - 0.5) * 0.03, -0.06 - i * 0.09, -0.33 + i * 0.33);
    step.rotation.y = (r() - 0.5) * 0.04;
    b.root.add(step);
  }
  const chip = mesh(geo('stchip', () => new THREE.DodecahedronGeometry(0.07, 0)), stone, 0.35 * (r() - 0.5), -0.15, 0.36);
  b.root.add(chip);
  return finish('stairs', b);
}

function runeFloor(opts: PropOptions): Prop {
  const b = base('rune_floor', opts);
  const mat = new THREE.MeshBasicMaterial({ map: glyphTexture(), color: 0x5f9bff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const p = new THREE.Mesh(geo('rplane', () => new THREE.PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2)), mat);
  p.position.y = 0.012;
  b.root.add(p);
  let active = false;
  const ph = Math.random() * 6;
  b.onUpdate.push((_d, t) => { mat.opacity = (active ? 0.7 : 0.28) + 0.12 * Math.sin(t * 2 + ph); });
  b.setState = async (s) => { active = s === 'active'; };
  return finish('rune_floor', b);
}

function candles(opts: PropOptions): Prop {
  const b = base('candles', opts);
  const r = rng(opts.seed ?? 13);
  const wax = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.6 });
  for (let i = 0; i < 5; i++) {
    const h = 0.08 + r() * 0.16;
    const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5;
    b.root.add(mesh(cyl(0.025, 0.03, h, 7), wax, x, h / 2, z));
    const f = flame(0.09);
    f.position.set(x, h + 0.04, z);
    b.root.add(f);
    const ph = r() * 10;
    b.onUpdate.push((_d, t) => { f.scale.y = 0.09 * (1 + 0.2 * Math.sin(t * 12 + ph)); });
  }
  return finish('candles', b);
}

function bones(opts: PropOptions): Prop {
  const b = base('bones', opts);
  const r = rng(opts.seed ?? 17);
  const bone = new THREE.MeshStandardMaterial({ color: 0xcdc3a8, roughness: 0.8 });
  for (let i = 0; i < 5; i++) {
    const m = mesh(geo('bone', () => new THREE.CapsuleGeometry(0.015, 0.16, 2, 5)), bone, (r() - 0.5) * 0.5, 0.02, (r() - 0.5) * 0.5);
    m.rotation.set(Math.PI / 2, 0, r() * Math.PI);
    b.root.add(m);
  }
  const skull = mesh(geo('skull', () => new THREE.SphereGeometry(0.06, 10, 8).scale(1, 0.9, 1.15)), bone, 0.1, 0.05, 0.08);
  b.root.add(skull);
  return finish('bones', b);
}

function lootBag(opts: PropOptions): Prop {
  const b = base('loot_bag', opts, 0.36);
  const leather = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 });
  const g = new THREE.Group();
  b.root.add(g);
  const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(0.13, 0.02), new THREE.Vector2(0.16, 0.1), new THREE.Vector2(0.11, 0.2), new THREE.Vector2(0.05, 0.24), new THREE.Vector2(0.08, 0.3), new THREE.Vector2(0, 0.3)];
  g.add(mesh(geo('bag', () => new THREE.LatheGeometry(prof, 12)), leather));
  g.add(mesh(geo('tie', () => new THREE.TorusGeometry(0.055, 0.012, 5, 10).rotateX(Math.PI / 2)), getBrassMaterial(), 0, 0.235, 0));
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), color: 0xffd27a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  glint.scale.set(0.35, 0.35, 1);
  glint.position.y = 0.3;
  g.add(glint);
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
    case 'rune_floor': return runeFloor(opts);
    case 'candles': return candles(opts);
    case 'bones': return bones(opts);
    case 'loot_bag': return lootBag(opts);
  }
};
