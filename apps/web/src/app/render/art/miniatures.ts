/**
 * Procedural painted miniatures with an articulated rig and procedural animation.
 * Character's right hand is at -X (figures face +Z). Arm/leg pivots hang along -Y:
 * negative X rotation swings a limb forward.
 */
import * as THREE from 'three';
import { bake, live } from './bake';
import { SPLIG_PORTRAIT } from './splig';
import { HEROES, isHeroId, type HeroId } from '@aoth/game-core';
import { clipFor, LOOKS, stanceOf } from './archetypes';
import { CAST } from './cast-figure';
import { foeClip } from './foe-moves';
import { beastOf } from './bestiary';
import { Character, loadCharacter } from './character';
import { CLIPS } from './clips';
import { HeroFigure, loadHero } from './hero-figure';
import { CarriedGear, type Loadout } from './loadout';
import { paintModel } from './character-paint';
import type { AnimHandle, CharacterFile, CreateMiniature, Deed, FigureEvent, Miniature, MiniatureKind, Mood, OneShotAnim, Quality } from './contracts';
import { baseGroundTexture, paintGrain } from './textures';

// ---------------------------------------------------------------- materials & geometry caches
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function paint(color: number, o: { metal?: number; rough?: number; emissive?: number; ei?: number; grain?: boolean } = {}): THREE.MeshStandardMaterial {
  const key = `${color}-${o.metal ?? 0}-${o.rough ?? 0.78}-${o.emissive ?? 0}-${o.ei ?? 0}-${o.grain !== false}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, metalness: o.metal ?? 0, roughness: o.rough ?? 0.78,
      map: o.grain === false ? null : paintGrain(),
      emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 0,
    });
    painted(m);
    matCache.set(key, m);
  }
  return m;
}

/**
 * Miniature paint job in the shader: zenithal highlight (upper surfaces lighter, undersides
 * shaded like a primed and washed figure) plus a thin drybrushed edge on upward-facing silhouettes.
 */
function painted<T extends THREE.MeshStandardMaterial>(m: T): T {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
        float zen = dot(normal, upV);
        float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
        diffuseColor.rgb *= mix(.56, 1.12, smoothstep(-.8, .85, zen));
        diffuseColor.rgb += diffuseColor.rgb * edge * .4 * smoothstep(-.1, .7, zen);
      }`);
  };
  m.customProgramCacheKey = () => 'mini-paint';
  return m;
}
const geoCache = new Map<string, THREE.BufferGeometry>();
function G<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key) as T;
}

let crackTex: THREE.Texture | null = null;
function emberCrackTexture(): THREE.Texture {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ff8a2a';
  g.lineCap = 'round';
  let s = 9;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 26; i++) {
    let x = r() * 256, y = r() * 256;
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  crackTex = new THREE.CanvasTexture(c);
  crackTex.colorSpace = THREE.SRGBColorSpace;
  crackTex.wrapS = crackTex.wrapT = THREE.RepeatWrapping;
  return crackTex;
}
let bossArmor: THREE.MeshStandardMaterial | null = null;
function obsidianEmber(): THREE.MeshStandardMaterial {
  if (!bossArmor) {
    bossArmor = painted(new THREE.MeshStandardMaterial({ color: 0x1b1819, metalness: 0.55, roughness: 0.45, emissive: 0xff6a1a, emissiveMap: emberCrackTexture(), emissiveIntensity: 1.6 }));
  }
  return bossArmor;
}

// ---------------------------------------------------------------- mesh helpers
function add(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const cap = (r: number, l: number, seg = 8) => G(`cap${r},${l},${seg}`, () => new THREE.CapsuleGeometry(r, l, 3, seg));
const sph = (r: number, w = 12, h = 10) => G(`sph${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
const bx = (w: number, h: number, d: number) => G(`bx${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cy = (rt: number, rb: number, h: number, s = 12, open = false) => G(`cy${rt},${rb},${h},${s},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, open));
const cone = (r: number, h: number, s = 10) => G(`cone${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
const tor = (r: number, t: number, arc = Math.PI * 2, s = 16) => G(`tor${r},${t},${arc},${s}`, () => new THREE.TorusGeometry(r, t, 6, s, arc));
function lathe(key: string, pts: [number, number][], seg = 16) {
  return G(`lathe-${key}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
}
function extrude(key: string, pts: [number, number][], depth: number, bevel = 0.004) {
  return G(`ext-${key}`, () => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}
/** Open cloak/cape: a partial cylinder hanging behind the shoulders, with optional jagged hem. */
function cloakGeo(key: string, rTop: number, rBot: number, h: number, arc: number, jag: number) {
  return G(`cloak-${key}`, () => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 14, 4, true, Math.PI - arc / 2, arc);
    const pos = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const fall = .5-y/h;
      const a = Math.atan2(pos.getX(i),-pos.getZ(i));
      const fold = .012*Math.sin(13*a)*(.55+fall);
      pos.setX(i,pos.getX(i)+Math.sin(a)*fold);
      pos.setZ(i,pos.getZ(i)-.12*fall*fall-Math.cos(a)*fold);
      if (y < -h / 2 + 0.001 && jag > 0) pos.setY(i, y + (i % 2 ? jag : 0) + (i % 3 ? jag * 0.4 : 0));
    }
    g.translate(0, -h / 2, 0);
    g.computeVertexNormals();
    return g;
  });
}
/**
 * Hanging cloth (robe, skirt, tabard ring): a lathe profile whose radius ripples into
 * vertical folds that deepen toward the hem, with an uneven hemline, like sculpted drapery.
 * pts run from the hem up ([radius, y]); `front` flattens the front a little (z > 0).
 */
function drape(key: string, pts: [number, number][], folds: number, depth: number, front = 1, seg = 40) {
  return G(`drape-${key}`, () => {
    const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
    const p = g.attributes['position'] as THREE.BufferAttribute;
    const y0 = pts[0]![1], y1 = pts[pts.length - 1]![1];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i), r = Math.hypot(x, z);
      if (r < 1e-5) continue;
      const a = Math.atan2(x, z), fall = (y1 - y) / (y1 - y0);
      const k = 1 + (depth * fall * fall * (Math.sin(folds * a) + .35 * Math.sin(folds * 2.3 * a + 1.3))) / r;
      p.setX(i, x * k);
      p.setZ(i, z * k * (z > 0 ? front : 1));
      if (fall > .98) p.setY(i, y + depth * .5 * Math.sin(folds * .5 * a + .7));
    }
    g.computeVertexNormals();
    return g;
  });
}
/**
 * Hair lock or braid: a tube along the given points whose radius tapers from r0 to r1;
 * braids swell into interlocking lobes. Points are in the parent's space.
 */
function lock(key: string, pts: [number, number, number][], r0: number, r1: number, braid = false) {
  return G(`lock-${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const n = braid ? 48 : 16, rad = 7;
    const g = new THREE.TubeGeometry(curve, n, 1, rad);
    const p = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i <= n; i++) {
      const t = i / n, c = curve.getPointAt(t);
      let r = r0 + (r1 - r0) * t * t;
      if (braid) r *= .78 + .3 * Math.abs(Math.sin(t * 9 * Math.PI));
      for (let j = 0; j <= rad; j++) {
        const v = i * (rad + 1) + j;
        p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r);
      }
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Sculpted body segment: rings from the joint (t = 0) to the far end (t = 1) along -Y
 * (along +Y when len < 0). Row = [t, half width, front depth (+Z), back depth (-Z), z offset].
 * Separate front/back depths give biceps, calves, pectorals and shoulder blades.
 */
type Row = [number, number, number, number, number?];
function sculpt(key: string, len: number, rows: Row[], seg = 12) {
  return G(`sculpt-${key}`, () => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const first = rows[0]!, last = rows[rows.length - 1]!;
    const dir = Math.sign(len);
    pos.push(0, -first[0] * len + dir * first[1] * .55, first[4] ?? 0); uv.push(.5, 0);
    rows.forEach(([t, w, f, b, oz = 0]) => {
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2, c = Math.cos(a);
        pos.push(Math.sin(a) * w, -t * len, oz + c * (c > 0 ? f : b));
        uv.push(i / seg, t);
      }
    });
    pos.push(0, -last[0] * len - dir * last[1] * .55, last[4] ?? 0); uv.push(.5, 1);
    const bottom = 1 + rows.length * seg;
    const tri = (a: number, b: number, c: number) => dir > 0 ? idx.push(a, b, c) : idx.push(a, c, b);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      tri(0, 1 + i, 1 + j);
      for (let k = 0; k < rows.length - 1; k++) {
        const A = 1 + k * seg + i, B = 1 + k * seg + j, Cc = A + seg, D = B + seg;
        tri(A, Cc, B); tri(B, Cc, D);
      }
      tri(bottom, 1 + (rows.length - 1) * seg + j, 1 + (rows.length - 1) * seg + i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}
const scaleRows = (rows: Row[], s: number, d = s): Row[] => rows.map(([t, w, f, b, oz = 0]) => [t, w * s, f * d, b * d, oz * d]);

// Anatomical profiles in units of limb radius (multiplied by limbR per figure).
const UPPER_ARM: Row[] = [[0, 1.3, 1.2, 1.25], [.16, 1.28, 1.28, 1.15], [.42, 1.02, 1.16, 1.06], [.72, .9, .94, .92], [1, .8, .8, .82]];
const FOREARM: Row[] = [[0, .82, .8, .86], [.22, .98, .96, .92], [.55, .8, .74, .74], [.9, .62, .5, .52], [1, .6, .48, .5]];
const THIGH: Row[] = [[0, 1.5, 1.32, 1.5], [.22, 1.42, 1.45, 1.3], [.58, 1.15, 1.2, 1.02], [.88, .92, .95, .88], [1, .88, .9, .86]];
const SHIN: Row[] = [[0, .9, .92, .88], [.22, .98, .82, 1.28], [.52, .86, .76, 1.0], [.84, .64, .62, .64], [1, .6, .6, .6]];
const BOOT_SHAFT: Row[] = [[.5, .98, .98, 1.1], [.62, 1.0, .95, 1.12], [.9, .84, .84, .86], [1, .82, .82, .84]];
// Torso in units of half width / half depth, rising from the waist.
const TORSO: Row[] = [[0, .84, .96, .92], [.2, .78, .9, .88], [.46, .96, 1.06, .96], [.68, 1.08, 1.2, 1.02], [.84, 1.1, 1.08, 1.08], [.96, .74, .74, .84], [1.04, .38, .42, .48]];

/** Fist (weapon grip) or relaxed open hand: palm, four fingers, opposed thumb. */
function hand(parent: THREE.Object3D, r: number, m: THREE.Material, side: 1 | -1, open = false) {
  const h = joint(parent, 0, -r * .35, 0);
  add(h, sph(r, 10, 8), m, 0, -r * .55, 0).scale.set(.62, 1.05, 1);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * r * .42;
    const f = add(h, cap(r * .2, r * (open ? .75 : .55), 5), m, -side * r * (open ? .12 : .3), -r * (open ? 1.45 : 1.2), z * (open ? 1.15 : 1));
    f.rotation.z = side * (open ? .18 : 1.25);
    f.rotation.x = (i - 1.5) * (open ? .12 : 0);
  }
  add(h, cap(r * .22, r * .5, 5), m, -side * r * .25, -r * .75, r * .55, .9, 0, side * .5);
  return h;
}

/** Boot: sole, heel, rounded toe and instep, extruded across the foot width. */
function boot(r: number) {
  return G(`boot${r}`, () => {
    const p: [number, number][] = [[-1.05, 0], [2.45, 0], [2.75, .34], [2.45, .82], [1.2, 1.08], [.72, 1.7], [-.92, 1.8], [-1.15, .9]];
    const s = new THREE.Shape(p.map(([z, y]) => new THREE.Vector2(z * r, y * r)));
    const g = new THREE.ExtrudeGeometry(s, { depth: r * 1.7, bevelEnabled: true, bevelThickness: r * .28, bevelSize: r * .26, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -r * .85).rotateY(-Math.PI / 2);
    return g;
  });
}

// ---------------------------------------------------------------- rig
interface Joints {
  body: THREE.Group; hips: THREE.Group; spine: THREE.Group; neck: THREE.Group;
  shL: THREE.Group; shR: THREE.Group; elL: THREE.Group; elR: THREE.Group; handL: THREE.Group; handR: THREE.Group;
  thL: THREE.Group; thR: THREE.Group; knL: THREE.Group; knR: THREE.Group;
}
interface Spec {
  scale: number;
  leg: number; torso: number; shoulder: number; hip: number; arm: number;
  limbR: number; torsoW: number; torsoD: number; headR: number;
  skin: THREE.Material; legMat: THREE.Material; armMat: THREE.Material; torsoMat: THREE.Material; footMat: THREE.Material; handMat: THREE.Material;
  bony?: boolean;
}

function joint(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Tabletop reads better with figures a bit taller than true scale against 1-cell tiles.
const FIGURE_SCALE = 1.3;

/** A bone: shaft with knobbed epiphyses, hanging along -Y from its joint. */
function longBone(parent: THREE.Object3D, len: number, r: number, m: THREE.Material, twin = false) {
  for (const dx of twin ? [-r * .7, r * .7] : [0]) add(parent, cy(r * (twin ? .38 : .5), r * (twin ? .34 : .44), len * .86, 6), m, dx, -len / 2, 0);
  add(parent, sph(r * 1.05, 8, 6), m, 0, -r * .4, 0).scale.set(1.25, .85, 1);
  add(parent, sph(r * .95, 8, 6), m, 0, -len + r * .3, 0).scale.set(1.3, .8, 1.05);
}

/** Skeleton anatomy: pelvis, vertebrae, ribcage with sternum, clavicles, scapulae, paired forearm and shin bones, bony hands and feet. */
function buildSkeleton(s: Spec, j: Omit<Joints, 'body'>, upper: number, fore: number, thigh: number, shin: number) {
  const r = s.limbR, b = s.skin, T = s.torso;
  for (const side of [-1, 1]) add(j.hips, sph(.042, 10, 8), b, side * .035, .005, -.004, 0, side * .5, side * .25).scale.set(1, .72, .32); // iliac wings
  add(j.hips, tor(.024, .006, Math.PI, 10), b, 0, -.02, .02, 0, 0, Math.PI);                                 // pubic arch
  add(j.hips, sph(.022, 8, 6), b, 0, .0, -.03).scale.set(.8, 1.1, .6);                                       // sacrum
  for (let i = 0; i < 9; i++) add(j.spine, cy(.012, .013, .016, 6), b, 0, .02 + i * T * .1, -.022 - Math.sin(i / 8 * Math.PI) * .012);
  const rib = G('rib', () => new THREE.TorusGeometry(1, .09, 5, 22, Math.PI * 1.7).rotateZ(Math.PI * .65).rotateX(Math.PI / 2));
  for (let i = 0; i < 6; i++) {
    const rw = (.044 + Math.sin((i + 1) / 7 * Math.PI) * .018) * (s.torsoW / .12);
    add(j.spine, rib, b, 0, T * (.42 + i * .085), -.004, .3).scale.set(rw, rw * .6, rw * .78);
  }
  add(j.spine, bx(.012, T * .36, .008), b, 0, T * .68, .048, -.12);                                           // sternum
  for (const side of [-1, 1]) {
    add(j.spine, cap(.0055, s.shoulder * .75, 4), b, side * s.shoulder * .5, T * .93, .025, 0, side * .25, Math.PI / 2 + side * .12); // clavicle
    add(j.spine, sph(.03, 6, 5), b, side * .045, T * .76, -.045, 0, side * .3, 0).scale.set(1, 1.3, .25);  // scapula
  }
  add(j.neck, cy(r * .7, r * .8, .05, 6), b, 0, .02, -.004);
  for (const [sh, el, hd, side] of [[j.shL, j.elL, j.handL, 1], [j.shR, j.elR, j.handR, -1]] as const) {
    longBone(sh, upper, r, s.armMat);
    longBone(el, fore, r * .9, s.armMat, true);
    add(hd, bx(r * 1.1, r * 1.3, r * 1.8), s.handMat, 0, -r * .7, 0);
    for (let i = 0; i < 4; i++) add(hd, cap(r * .2, r * 1.2, 3), s.handMat, -side * r * .15, -r * 1.8, (i - 1.5) * r * .45, 0, 0, side * .5);
    add(hd, cap(r * .22, r * .9, 3), s.handMat, -side * r * .35, -r * 1.1, r * .9, .8);
  }
  for (const [th, kn] of [[j.thL, j.knL], [j.thR, j.knR]] as const) {
    longBone(th, thigh, r * 1.15, s.legMat);
    add(kn, sph(r * .7, 6, 5), s.legMat, 0, 0, r * .9);                                                       // kneecap
    longBone(kn, shin, r, s.legMat, true);
    add(kn, bx(r * 1.8, r * .8, r * 2.6), s.footMat, 0, -shin - r * .05, r * .7);
    for (let i = 0; i < 4; i++) add(kn, cap(r * .22, r * 1.1, 3), s.footMat, (i - 1.5) * r * .45, -shin - r * .2, r * 2.3, Math.PI / 2);
  }
}

function joints(spec: Pick<Spec, 'scale' | 'leg' | 'torso' | 'shoulder' | 'hip' | 'arm'>, baseTop: number): Joints {
  const s = spec;
  const body = new THREE.Group();
  body.position.y = baseTop;
  body.scale.setScalar(s.scale * FIGURE_SCALE);
  const hips = joint(body, 0, s.leg, 0);
  const spine = joint(hips, 0, 0.02, 0);
  const neck = joint(spine, 0, s.torso, 0);
  const shL = joint(spine, s.shoulder, s.torso * 0.88, 0);
  const shR = joint(spine, -s.shoulder, s.torso * 0.88, 0);
  const upper = s.arm * 0.5, fore = s.arm * 0.48;
  const elL = joint(shL, 0, -upper, 0), elR = joint(shR, 0, -upper, 0);
  const handL = joint(elL, 0, -fore, 0), handR = joint(elR, 0, -fore, 0);
  const thL = joint(hips, s.hip, 0, 0), thR = joint(hips, -s.hip, 0, 0);
  const thigh = s.leg * 0.5;
  const knL = joint(thL, 0, -thigh, 0), knR = joint(thR, 0, -thigh, 0);
  return { body, hips, spine, neck, shL, shR, elL, elR, handL, handR, thL, thR, knL, knR };
}

function buildRig(s: Spec, baseTop: number): Joints {
  const { body, hips, spine, neck, shL, shR, elL, elR, handL, handR, thL, thR, knL, knR } = joints(s, baseTop);
  const upper = s.arm * 0.5, fore = s.arm * 0.48, thigh = s.leg * 0.5, shin = thigh;
  const r = s.limbR;
  // pelvis & torso core
  if (s.bony) {
    buildSkeleton(s, { hips, spine, neck, shL, shR, elL, elR, handL, handR, thL, thR, knL, knR }, upper, fore, thigh, shin);
    return { body, hips, spine, neck, shL, shR, elL, elR, handL, handR, thL, thR, knL, knR };
  }
  add(hips, sph(s.torsoW * 0.55, 12, 8), s.torsoMat).scale.set(1, 0.7, 0.8);
  const W = s.torsoW / 2, D = s.torsoD / 2;
  add(spine, sculpt(`torso${W},${D},${s.torso}`, -s.torso, TORSO.map(([t, w, f, b]) => [t, w * W, f * D, b * D] as Row), 14), s.torsoMat);
  // neck with trapezius flare into the shoulders
  add(neck, sculpt(`neck${r}`, -.07, scaleRows([[0, 1.5, 1.05, 1.5], [.35, .95, .9, 1.0], [1, .82, .82, .86]], r), 10), s.skin, 0, -.012, -r * .1);
  // sculpted limbs: deltoid, biceps/triceps, forearm, wrist; glutes, quadriceps, calves, ankles
  for (const [sh, el, hd, side] of [[shL, elL, handL, 1], [shR, elR, handR, -1]] as const) {
    add(sh, sph(r * 1.32, 12, 10), s.armMat, side * r * .1, r * .1, 0).scale.set(1.05, .95, 1.05);
    add(sh, sculpt(`uarm${r},${upper}`, upper, scaleRows(UPPER_ARM, r), 10), s.armMat);
    add(el, sph(r * .84, 8, 6), s.armMat);
    add(el, sculpt(`farm${r},${fore}`, fore, scaleRows(FOREARM, r), 10), s.armMat);
    hand(hd, r * 1.02, s.handMat, side as 1 | -1);
  }
  for (const [th, kn] of [[thL, knL], [thR, knR]] as const) {
    add(th, sculpt(`thigh${r},${thigh}`, thigh, scaleRows(THIGH, r), 10), s.legMat);
    add(kn, sph(r * .92, 8, 6), s.legMat, 0, 0, r * .12);
    add(kn, sculpt(`shin${r},${shin}`, shin, scaleRows(SHIN, r), 10), s.legMat);
    add(kn, sculpt(`bshaft${r},${shin}`, shin, scaleRows(BOOT_SHAFT, r * 1.08), 10), s.footMat);
    add(kn, boot(r), s.footMat, 0, -shin - r * .2, 0);
  }
  return { body, hips, spine, neck, shL, shR, elL, elR, handL, handR, thL, thR, knL, knR };
}

// ---------------------------------------------------------------- base
function buildBase(radius: number, rim: number): { group: THREE.Group; ring: THREE.Mesh; top: number } {
  const group = new THREE.Group();
  const h = 0.05;
  add(group, cy(radius, radius * 1.04, h, 40), paint(0x23201d, { rough: 0.9, grain: false }), 0, h / 2, 0);
  const top = new THREE.Mesh(G(`basetop${radius}`, () => new THREE.CircleGeometry(radius * 0.97, 40).rotateX(-Math.PI / 2)), new THREE.MeshStandardMaterial({ map: baseGroundTexture(), roughness: 0.95 }));
  top.position.y = h + 0.001;
  top.receiveShadow = true;
  group.add(top);
  add(group, tor(radius * 1.02, 0.008, Math.PI * 2, 48), paint(rim, { metal: 0.7, rough: 0.4, grain: false }), 0, h * 0.55, 0, Math.PI / 2);
  add(group, tor(radius*.92,.012,Math.PI*2,48),C.brass,0,.052,0,Math.PI/2);
  // scattered pebbles
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = radius * (0.45 + (i % 3) * 0.15);
    add(group, G('peb', () => new THREE.DodecahedronGeometry(0.022, 0)), paint(0x6c655c), Math.cos(a) * d, h + 0.01, Math.sin(a) * d, i, i * 2, 0);
  }
  const ring = new THREE.Mesh(
    G(`selring${radius}`, () => new THREE.RingGeometry(radius * 1.08, radius * 1.22, 48).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  ring.position.y = 0.012;
  ring.visible = false;
  group.add(ring);
  return { group, ring, top: h };
}

// ---------------------------------------------------------------- weapons & accessories
/** Blade with ricasso, fuller and point; curved quillons; wrapped grip; disc pommel. */
function sword(len: number, width: number, metal: THREE.Material, grip: THREE.Material, guard: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const w = width / 2;
  add(g, extrude(`blade${len},${width}`, [[-w * .8, 0], [w * .8, 0], [w, len * .08], [w * .9, len * .82], [0, len], [-w * .9, len * .82], [-w, len * .08]], width * .16, width * .05), metal, 0, 0.06, 0);
  for (const s of [-1, 1]) add(g, bx(width * .22, len * .62, .002), C.fuller, 0, .06 + len * .4, s * width * .13); // fuller groove
  add(g, bx(width * 1.1, .016, width * .5), guard, 0, .06, 0);
  for (const s of [-1, 1]) add(g, cap(.008, width * .9, 4), guard, s * width * .95, .07, 0, 0, 0, s * -1.25);
  add(g, cy(0.012, 0.014, 0.085, 7), grip, 0, 0.015, 0);
  for (let i = 0; i < 4; i++) add(g, tor(.0135, .003, Math.PI * 2, 8), grip, 0, -.018 + i * .022, 0, Math.PI / 2);
  add(g, cy(.02, .02, .012, 10), guard, 0, -0.035, 0, Math.PI / 2);
  add(g, sph(.008, 6, 4), C.gold, 0, -.035, .007);
  return g;
}
/** Recurve longbow: tapered limbs that flip forward at the tips, leather grip, horn nocks, taut string. */
function bow(len: number, wood: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const L = len / 2;
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([[0, .035], [.3, .062], [.62, .05], [.86, .012], [1, .03]].map(([t, z]) => new THREE.Vector3(0, s * t! * L, z!)));
    add(g, G(`bowlimb${len},${s}`, () => {
      const tube = new THREE.TubeGeometry(curve, 18, 0.011, 6);
      const p = tube.attributes['position'] as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { // taper toward the tips around the limb's centreline
        const y = p.getY(i), t = Math.abs(y) / L, k = 1 - .55 * t, c = curve.getPoint(Math.min(1, t));
        p.setX(i, p.getX(i) * k); p.setZ(i, c.z + (p.getZ(i) - c.z) * k);
      }
      tube.computeVertexNormals();
      return tube;
    }), wood);
    add(g, cone(.007, .02, 5), C.bone, 0, s * L * 1.01, .03, s > 0 ? 0 : Math.PI);
  }
  add(g, cy(0.0022, 0.0022, len * 0.99, 3), paint(0xd8d0b8, { grain: false }), 0, 0, 0.03);
  add(g, cy(0.017, 0.017, 0.075, 8), C.darkLeather, 0, 0, 0.037);
  for (const y of [-.04, .04]) add(g, tor(.017, .003, Math.PI * 2, 8), C.brass, 0, y, .037, Math.PI / 2);
  return g;
}
function quiver(len: number, leather: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  add(g, cy(0.035, 0.03, len, 8), leather);
  for (let i = 0; i < 4; i++) {
    add(g, cy(0.004, 0.004, 0.08, 3), paint(0x8a6a44), (i - 1.5) * 0.012, len / 2 + 0.03, (i % 2) * 0.01);
    add(g, bx(0.002, 0.035, 0.02), paint(0xc9c1aa, { grain: false }), (i - 1.5) * 0.012, len / 2 + 0.06, (i % 2) * 0.01);
  }
  return g;
}

// ---------------------------------------------------------------- figure definitions
interface Built {
  dispose?: () => void;
  j: Joints;
  muzzle: THREE.Object3D;
  height: number;
  baseRadius: number;
  extras: ((dt: number, t: number, anim: AnimState) => void)[];
  gait: number; // stride frequency multiplier
  weaponArm: 'R' | 'L';
  hunch?: number;
  /** Resting stance (contrapposto) added while standing still; fades out when walking or downed. */
  stance?: Partial<Pose>;
}
interface AnimState { moving: number; t: number; cast: number }

const C = {
  steel: paint(0xb6c1ca, { metal: 0.54, rough: 0.42 }),
  darkSteel: paint(0x5a5f66, { metal: 0.7, rough: 0.5 }),
  brass: paint(0xe0ae61, { metal: 0.52, rough: 0.38 }),
  gold: paint(0xffce70, { metal: 0.45, rough: 0.32 }),
  burgundy: paint(0xb21730, { rough: 0.85 }),
  leather: paint(0x5a3d28, { rough: 0.85 }),
  darkLeather: paint(0x3a2a1e, { rough: 0.85 }),
  skin: paint(0xc89a7c, { rough: 0.7 }),
  skinDark: paint(0x9a6e54, { rough: 0.7 }),
  green: paint(0x15845e, { rough: 0.88 }),
  darkGreen: paint(0x2a3f31, { rough: 0.9 }),
  blue: paint(0x215ed0, { rough: 0.85 }),
  deepBlue: paint(0x172b73, { rough: 0.88 }),
  ivory: paint(0xe8dcc0, { metal: 0.15, rough: 0.55 }),
  cloth: paint(0xefe6d2, { rough: 0.85 }),
  bone: paint(0xd3c8aa, { rough: 0.8 }),
  rust: paint(0x6e4a32, { metal: 0.45, rough: 0.75 }),
  ash: paint(0x4a4644, { rough: 0.92 }),
  charcoal: paint(0x2b2928, { rough: 0.92 }),
  wood: paint(0x5a3c24, { rough: 0.8 }),
  trews: paint(0x4a4a34, { rough: 0.9 }),
  eyeWhite: paint(0xe6ddd0, { rough: 0.35, grain: false }),
  iris: paint(0x3a5a3a, { rough: 0.25, grain: false }),
  lips: paint(0xa86a5c, { rough: 0.6 }),
  hairAuburn: paint(0x8a3a1e),
  hairBrown: paint(0x6a4a2a),
  fuller: paint(0x6e7880, { metal: .7, rough: .3, grain: false }),
  slit: paint(0xffb060, { emissive: 0xff9a40, ei: 1.3, grain: false }),
  hairGrey: paint(0xf3e9d8),
  emberGlow: paint(0xff7a2a, { emissive: 0xff6a1a, ei: 2.2, grain: false }),
  arcane: paint(0x8fc0ff, { emissive: 0x4f8fff, ei: 2.4, grain: false, rough: 0.2 }),
  holy: paint(0xffe6a0, { emissive: 0xffc860, ei: 1.4, grain: false, metal: 0.6, rough: 0.3 }),
  dark: paint(0x141214, { rough: 0.6, grain: false }),
  brute: paint(0x7d8478, { rough: 0.85 }),
  obsidian: paint(0x1d1a1c, { metal: 0.5, rough: 0.45 }),
};

function humanSpec(o: Partial<Spec> & Pick<Spec, 'torsoMat' | 'legMat' | 'armMat'>): Spec {
  return {
    scale: 1, leg: 0.34, torso: 0.25, shoulder: 0.1, hip: 0.045, arm: 0.3, limbR: 0.026, torsoW: 0.16, torsoD: 0.11, headR: 0.07,
    skin: C.skin, footMat: C.darkLeather, handMat: C.skin, ...o,
  };
}

interface Face { brow?: THREE.Material; iris?: THREE.Material; lips?: THREE.Material; jaw?: number; aged?: boolean }
/**
 * Sculpted head: cranium, cheekbones, jaw and chin, brow ridge, nose, lidded eyes with irises,
 * eyebrows, lips and ears. Painted at miniature scale so it still reads from the table.
 */
function head(j: Joints, r: number, skin: THREE.Material, faceDetail: boolean | Face = true): THREE.Group {
  const h = joint(j.neck, 0, 0.05 + r, 0);
  if (!faceDetail) { add(h, sph(r, 18, 14), skin, 0, r * .06, -r * .04).scale.set(.9, 1.0, 1.0); return h; }
  const f: Face = faceDetail === true ? {} : faceDetail;
  const jaw = f.jaw ?? 1;
  const shade = f.aged ? C.skinDark : skin;
  add(h, sph(r, 18, 14), skin, 0, r * .1, -r * .14).scale.set(.84, .98, .98);                // cranium, set back from the face
  add(h, sph(r * .62, 16, 12), skin, 0, -r * .3, r * .24).scale.set(1.02 * jaw, 1.1, .95);  // cheeks & jaw, tapering
  add(h, sph(r * .22, 10, 8), skin, 0, -r * .72, r * .52).scale.set(1.05 * jaw, .8, .9);      // chin
  for (const s of [-1, 1]) {
    add(h, sph(r * .2, 10, 8), skin, s * r * .4, -r * .12, r * .56).scale.set(.9, .45, .55);   // cheekbone, mostly sunk into the face
    if (f.aged) add(h, sph(r * .2, 8, 6), shade, s * r * .33, r * .11, r * .72).scale.set(1.1, .6, .5); // sunken socket
    add(h, sph(r * .095, 10, 8), C.eyeWhite, s * r * .33, r * .1, r * .79).scale.set(1, .55, .6);
    add(h, sph(r * .05, 8, 6), f.iris ?? C.iris, s * r * .33, r * .1, r * .84).scale.set(1, .9, .6);
    add(h, cap(r * .05, r * .18, 4), skin, s * r * .33, r * .16, r * .81, 0, 0, Math.PI / 2).scale.set(1, 1, .7); // heavy upper lid
    add(h, bx(r * .3, r * .026, r * .05), f.brow ?? C.hairBrown, s * r * .33, r * .235, r * .815, -.25, 0, s * -.14);
    add(h, sph(r * .2, 8, 6), skin, s * r * .9, -r * .02, -r * .02).scale.set(.42, 1, .72);   // ear
  }
  add(h, cap(r * .08, r * .5, 6), skin, 0, r * .22, r * .76, 0, 0, Math.PI / 2).scale.set(1, .8, .5); // brow ridge
  add(h, sph(r * .11, 10, 8), skin, 0, -r * .06, r * .84, -.3).scale.set(.48, 1.8, .75);     // nose bridge
  add(h, sph(r * .1, 10, 8), skin, 0, -r * .25, r * .9).scale.set(1.2, .78, .8);             // nose tip & wings
  add(h, cap(r * .045, r * .2, 6), f.lips ?? C.lips, 0, -r * .47, r * .8, 0, 0, Math.PI / 2).scale.set(1, .75, .6);
  if (f.aged) for (const s of [-1, 1]) add(h, cap(r * .025, r * .3, 3), C.skinDark, s * r * .3, -r * .38, r * .86, 0, 0, s * .5);
  return h;
}

function buildKael(baseTop: number): Built {
  const j = buildRig(humanSpec({ torsoMat: C.steel, legMat: C.darkSteel, armMat: C.steel, footMat: C.darkSteel, handMat: C.darkSteel, torsoW: 0.2, torsoD: 0.14, shoulder: 0.125, limbR: 0.031, hip: 0.052 }), baseTop);
  const cape=joint(j.spine,0,.256,-.024);
  add(cape,cloakGeo('warden',.134,.245,.54,Math.PI*.9,.014),C.burgundy);
  // breastplate & belt
  add(j.spine, lathe('kaelchest', [[0, 0.06], [0.1, 0.08], [0.118, 0.16], [0.112, 0.24], [0.07, 0.29], [0, 0.3]], 14), C.steel).scale.set(1, 1, 0.72);
  add(j.spine, tor(0.095, 0.012, Math.PI * 2, 18), C.brass, 0, 0.16, 0, Math.PI / 2).scale.set(1, 0.72, 1);
  add(j.spine, cy(0.1, 0.105, 0.04, 14), C.darkLeather, 0, 0.04, 0).scale.set(1, 1, 0.75);
  add(j.spine, bx(0.04, 0.04, 0.02), C.brass, 0, 0.04, 0.08);
  // tabard front/back
  add(j.hips, drape('kaeltabard', [[.122, -.2], [.115, -.13], [.1, -.05], [.09, .02]], 8, .008, .85), C.burgundy);
  add(j.hips, tor(.12, .005, Math.PI * 2, 32), C.brass, 0, -.198, 0, Math.PI / 2).scale.set(1, 1, .86);
  add(j.hips, extrude('kaelfront', [[-.016, .02], [.016, .02], [.016, -.19], [0, -.205], [-.016, -.19]], .004, .001), C.brass, 0, 0, .098, .06);
  // tassets
  for (const s of [-1, 1]) add(j.hips, bx(0.07, 0.09, 0.1), C.steel, s * 0.08, -0.03, 0, 0, 0, s * 0.25);
  // pauldrons (big)
  for (const sh of [j.shL, j.shR]) {
    const p = add(sh, G('kpaul', () => new THREE.SphereGeometry(0.068, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), C.steel, 0, 0.01, 0);
    p.scale.set(1.15, 0.9, 1.1);
    add(sh, tor(0.07, 0.008, Math.PI * 2, 16), C.brass, 0, 0.012, 0, Math.PI / 2).scale.set(1.12, 1.08, 1);
    add(sh, G('kpaul2', () => new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.steel, 0, -0.03, 0).scale.set(1.1, 0.6, 1.05);
  }
  // great helm with burgundy crest
  // great helm: tapered barrel with a pointed face ridge, lit eye slit, breathing holes, brass bands
  const h = joint(j.neck, 0, 0.12, 0);
  add(h, lathe('greathelm', [[0, -.064], [.066, -.064], [.073, -.03], [.075, .02], [.071, .05], [.058, .07], [.03, .08], [0, .082]], 20), C.steel).scale.set(.96, 1, 1.06);
  add(h, extrude('helmridge', [[-.012, -.064], [.012, -.064], [.006, .07], [-.006, .07]], .02, .003), C.steel, 0, 0, .072);
  add(h, bx(.118, .015, .03), C.dark, 0, .017, .066);
  add(h, bx(.104, .004, .012), C.slit, 0, .017, .074);
  add(h, bx(.014, .05, .028), C.dark, 0, -.032, .07);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) add(h, sph(.0045, 5, 4), C.dark, -.032 - k * .012, -.012 - i * .012, .066 - k * .009);
  add(h, tor(.074, .0045, Math.PI * 2, 24), C.brass, 0, .036, 0, Math.PI / 2).scale.set(.96, 1.06, 1);
  add(h, tor(.067, .006, Math.PI * 2, 24), C.brass, 0, -.06, 0, Math.PI / 2).scale.set(.96, 1.06, 1);
  for (const sign of [-1, 1]) add(h, sph(.006, 6, 4), C.brass, sign * .07, -.01, .02);
  for (let i = 0; i < 7; i++) {
    const a = -.2 + i * .29;
    add(h, bx(0.022, 0.05, 0.03), C.burgundy, 0, 0.11 + Math.cos(a) * 0.04, -Math.sin(a) * 0.07 - 0.01, a);
  }
  const plume=new THREE.CatmullRomCurve3([[0,.112,0],[.005,.19,-.032],[.016,.194,-.118],[.02,.15,-.196],[.008,.056,-.243]].map(([x,y,z])=>new THREE.Vector3(x,y,z)));
  add(h,G('plume',()=>new THREE.TubeGeometry(plume,14,.034,7)),C.burgundy);
  add(h,cy(.038,.046,.048,10),C.gold,0,.139,-.004);
  // shield (left arm)
  const shield = joint(j.elL, 0.035, -0.1, 0.03);
  shield.name='class-offhand';
  shield.rotation.y = .76;
  shield.scale.setScalar(1.16);
  // heater-kite shield: steel rim, burgundy field, gold sun and rampant lion in relief, rivets, rear straps
  const kite: [number, number][] = [[-0.11, 0.13], [0, 0.145], [0.11, 0.13], [0.12, 0.0], [0.07, -0.12], [0, -0.19], [-0.07, -0.12], [-0.12, 0.0]];
  add(shield, extrude('kshield', kite, 0.026, 0.006), C.steel);
  add(shield, extrude('kshieldface', kite.map(([x, y]) => [x * 0.86, y * 0.86 - .004]), 0.03, 0.002), C.burgundy, 0, 0, 0.002);
  for (let i = 0; i < kite.length; i++) {
    const [ax, ay] = kite[i]!, [bx2, by] = kite[(i + 1) % kite.length]!;
    for (const t of [.25, .75]) add(shield, sph(.0055, 6, 4), C.brass, (ax + (bx2 - ax) * t) * .93, (ay + (by - ay) * t) * .93, .02);
  }
  add(shield, G('ksun', () => new THREE.CircleGeometry(.024, 16)), C.gold, 0, .07, .0205);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(shield, cone(.006, i % 2 ? .016 : .024, 4), C.gold, Math.cos(a) * .033, .07 + Math.sin(a) * .033, .02, 0, 0, a - Math.PI / 2); }
  const lion: [number, number][] = [[-.35, -.9], [-.15, -.9], [-.1, -.5], [.15, -.55], [.25, -.9], [.42, -.9], [.35, -.35], [.45, .05], [.62, .25], [.55, .35], [.3, .2], [.25, .45], [.38, .6], [.3, .85], [.05, .9], [-.15, .7], [-.2, .4], [-.35, .1], [-.5, -.1], [-.75, .1], [-.85, 0], [-.55, -.3], [-.45, -.55]];
  add(shield, extrude('klion', lion.map(([x, y]) => [x * .055, y * .055]), .006, .0015), C.gold, 0, -.045, .021);
  add(shield, cy(.016, .02, .012, 12), C.gold, 0, -.115, .019, Math.PI / 2);
  for (const y of [.06, -.06]) add(shield, bx(.13, .014, .008), C.darkLeather, 0, y, -.016);
  // sword (right hand)
  const sw = sword(0.34, 0.05, C.steel, C.darkLeather, C.brass);
  sw.name='class-weapon';
  sw.position.set(0, -0.02, 0.02);
  sw.rotation.x = Math.PI / 2 - 0.35;
  j.handR.add(sw);
  const muzzle = joint(sw, 0, 0.3, 0);
  // gauntlets & greaves detail
  for (const hand of [j.handL, j.handR]) add(hand, cy(0.032, 0.036, 0.04, 8), C.steel, 0, 0.02, 0);
  for (const kn of [j.knL, j.knR]) add(kn, sph(0.034, 8, 6), C.steel, 0, 0, 0.012);
  // braced guard: shield foot forward, weight sunk over a bent back knee
  const stance = { thL: -.24, knL: .18, thR: .18, knR: .16, thLz: .1, thRz: -.13, hipZ: -.03, spZ: .03, spY: -.1, nY: .12 };
  return { j, muzzle, height: 1.02, baseRadius: 0.41, extras: [(_dt,t,a)=>{cape.rotation.x=.07+.22*a.moving+Math.sin(t*1.6)*.035;}], gait: 1, weaponArm: 'R', stance };
}

function buildSylra(baseTop: number): Built {
  const forest = paint(0x2d4a31, { rough: .92 }), forestDeep = paint(0x1d3122, { rough: .92 });
  const copper = paint(0x8a3416, { rough: .62 }), fur = paint(0x8d7a5e, { rough: 1 });
  const fair = paint(0xdcab8c, { rough: .68 });
  const j = buildRig(humanSpec({ torsoMat: C.leather, legMat: C.trews, armMat: forestDeep, handMat: fair, skin: fair, torsoW: 0.14, torsoD: 0.1, shoulder: 0.087, limbR: 0.023, leg: 0.37, footMat: C.darkLeather }), baseTop);
  const T = .25;
  // fitted leather jerkin over the sculpted torso, laced down the front, crossed by the quiver strap
  add(j.spine, sculpt('sjerkin', -T * .86, TORSO.slice(0, 5).map(([t, w, f, b]) => [t, w * .078, f * .056, b * .054] as Row), 16), C.leather, 0, .004, 0);
  for (let i = 0; i < 5; i++) add(j.spine, bx(.026, .003, .004), C.darkLeather, 0, .06 + i * .03, .058 - (i > 3 ? .004 : 0), 0, 0, i % 2 ? .5 : -.5);
  const strap = add(j.spine, tor(.083, .007, Math.PI * 2, 28), C.darkLeather, 0, .15, 0, Math.PI / 2, .62, 0);
  strap.scale.set(1, .74, 1);
  add(j.spine, bx(.022, .02, .008), C.brass, -.04, .2, .062, 0, 0, .62);
  add(j.spine, cy(0.077, 0.08, 0.03, 16), C.darkLeather, 0, 0.035, 0).scale.set(1, 1, 0.78);
  add(j.spine, bx(0.024, 0.022, 0.012), C.brass, 0, 0.035, 0.064);
  // bracers over the sleeves
  for (const el of [j.elL, j.elR]) {
    add(el, sculpt('bracer', .1, scaleRows([[.25, 1.05, 1.0, 1.0], [.6, .92, .82, .84], [1, .82, .66, .68]], .027), 10), C.darkLeather, 0, -.03, 0);
    for (const y of [-.06, -.1]) add(el, tor(.022, .0025, Math.PI * 2, 10), C.brass, 0, y, 0, Math.PI / 2).scale.set(1, .8, 1);
  }
  // split leather skirt to mid-thigh, a forest-green tabard falling over it, belt pouches
  add(j.hips, drape('sylskirt', [[.1, -.15], [.094, -.1], [.084, -.04], [.076, .02]], 9, .006, .9), C.leather);
  add(j.hips, extrude('styabard', [[-.04, .02], [.04, .02], [.034, -.18], [0, -.2], [-.034, -.18]], .006, .002), forest, 0, 0, .084, .1);
  add(j.hips, extrude('styabardb', [[-.05, .02], [.05, .02], [.044, -.22], [0, -.24], [-.044, -.22]], .006, .002), forest, 0, 0, -.076, -.12);
  for (const s of [-1, 1]) add(j.hips, sph(.022, 8, 6), C.leather, s * .075, -.01, .045).scale.set(1, 1.1, .7);
  // hooded cloak: capelet over the shoulders with a fur ruff and a gilt oak-leaf brooch
  add(j.spine, drape('sylcape', [[.142, .155], [.136, .19], [.118, .235], [.085, .27], [.056, .29]], 11, .006, .85), forest);
  add(j.spine, tor(.066, .014, Math.PI * 2, 22), fur, 0, .28, -.004, Math.PI / 2).scale.set(1.05, 1, .66);
  for (let i = 0; i < 22; i++) { // shaggy pelt tufts lying back over the capelet
    const a = i / 22 * Math.PI * 2, l = .04 + (i % 3) * .012;
    add(j.spine, cone(.012, l, 5), fur, Math.sin(a) * .08, .272 - (i % 2) * .008, Math.cos(a) * .058 - .004, Math.cos(a) * 2.1, 0, -Math.sin(a) * 2.1);
  }
  add(j.spine, cy(.02, .02, .006, 14), C.gold, 0, .265, .072, Math.PI / 2 - .3);
  add(j.spine, extrude('oakleaf', [[0, .014], [.006, .006], [.01, .008], [.006, 0], [.01, -.006], [0, -.016], [-.01, -.006], [-.006, 0], [-.01, .008], [-.006, .006]], .003, .001), C.brass, 0, .265, .076, -.3);
  const cloak = joint(j.spine, 0, 0.27, -0.03);
  add(cloak, cloakGeo('sylra2', 0.1, 0.23, 0.58, Math.PI * 1.12, 0.035), forest, 0, 0, 0);
  // head: deep hood with a gilt hem, copper hair spilling out and a long braid over the left shoulder
  const h = head(j, 0.062, fair, { brow: copper, iris: paint(0x5a7a3a, { rough: .25, grain: false }), jaw: .86, lips: paint(0xb0705e, { rough: .5 }) });
  add(h, G('hood2', () => new THREE.SphereGeometry(0.084, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32)), forest, 0, 0.014, -0.014).scale.set(1, 1.08, 1.12);
  add(h, G('hoodside2', () => new THREE.SphereGeometry(0.084, 20, 10, Math.PI / 2 + 0.92, Math.PI * 2 - 1.84, Math.PI * 0.28, Math.PI * 0.42)), forest, 0, 0.012, -0.014).scale.set(1, 1.08, 1.12);
  add(h, cone(0.05, 0.1, 10), forest, 0, 0.05, -0.08, -1.05);
  for (const s of [-1, 1]) {
    // hair parted in the middle, swept under the hood and falling past the jaw in loose locks
    add(h, lock(`ssweep${s}`, [[s * .004, .068, .038], [s * .03, .06, .055], [s * .052, .03, .05], [s * .056, -.005, .04]], .013, .007), copper);
    for (let k = 0; k < 3; k++) {
      const o = k * .005, d = (k - 1) * .005;
      add(h, lock(`sside${s}${k}`, [[s * (.045 + o), .03, .048 - o * 2], [s * (.054 + o), -.01, .04 - o], [s * (.056 + o), -.06, .03 + d], [s * (.05 + o * 2), -.11 - k * .012, .018 + d]], .008, .0025), copper);
    }
  }
  add(j.spine, lock('sbraid', [[.02, .34, -.03], [.06, .31, .02], [.078, .25, .068], [.074, .18, .086], [.068, .1, .086], [.064, .05, .078]], .017, .009, true), copper);
  add(j.spine, cy(.011, .011, .012, 10), C.brass, .064, .052, .078);
  add(j.spine, cone(.012, .035, 7), copper, .063, .025, .076, Math.PI);
  // quiver over the back, paired long knives at the hips
  const q = quiver(0.26, C.leather);
  q.position.set(0.045, 0.16, -0.085);
  q.rotation.z = -0.35;
  j.spine.add(q);
  for (const s of [-1, 1]) {
    const d = sword(0.09, 0.022, C.steel, C.darkLeather, C.brass);
    d.position.set(s * 0.082, 0.0, 0.03);
    d.rotation.set(Math.PI, 0, s * 0.3);
    j.hips.add(d);
  }
  // bow (left hand)
  const b = bow(0.7, C.wood);
  b.name='class-weapon';
  b.position.set(0, -0.025, 0.0);
  b.rotation.set(0.26, 0.3, -0.5);
  j.handL.add(b);
  const muzzle = joint(j.handL, 0, -0.03, 0.08);
  const extras = [(dt: number, t: number, a: AnimState) => { cloak.rotation.x = -0.12 - a.moving * 0.35 + Math.sin(t * 1.4) * 0.04; }];
  // hunter's crouch: weight on the back leg, front foot forward, shoulders turned to the target
  const stance = { thL: -.32, knL: .3, thR: .22, knR: .12, thLz: .08, thRz: -.15, hipZ: .05, spZ: -.07, spY: .22, nY: -.18, spX: .05 };
  return { j, muzzle, height: 0.98, baseRadius: 0.41, extras, gait: 1.05, weaponArm: 'L', stance };
}

function buildEldric(baseTop: number): Built {
  const robeBlue = paint(0x2c4c92, { rough: .88 }), nightBlue = paint(0x1a2858, { rough: .9 });
  const j = buildRig(humanSpec({ torsoMat: robeBlue, legMat: nightBlue, armMat: robeBlue, torsoW: 0.15, torsoD: 0.11, shoulder: 0.092, limbR: 0.024 }), baseTop);
  // long flared robe hiding the legs
  const robe = joint(j.hips, 0, 0.02, 0);
  add(robe, drape('robe2', [[.168, -.36], [.15, -.26], [.118, -.12], [.094, -.02], [.084, .03]], 12, .011, .9), robeBlue);
  add(robe, tor(0.165, 0.01, Math.PI * 2, 24), C.brass, 0, -0.345, 0, Math.PI / 2);
  add(robe, extrude('eldstole', [[-.022, .0], [.022, .0], [.026, -.33], [0, -.35], [-.026, -.33]], .005, .0015), nightBlue, 0, 0, .1, .13);
  // mantle & ornaments
  add(j.spine, lathe('mantle', [[0.0, 0.2], [0.13, 0.21], [0.14, 0.24], [0.06, 0.29], [0, 0.29]], 16), nightBlue);
  add(j.spine, tor(0.06, 0.012, Math.PI * 2, 14), C.brass, 0, 0.27, 0, Math.PI / 2);
  add(j.spine, sph(0.02, 8, 6), C.arcane, 0, 0.24, 0.07);
  add(j.spine, cy(0.085, 0.09, 0.03, 12), C.brass, 0, 0.06, 0).scale.set(1, 1, 0.8);
  for (const sh of [j.shL, j.shR]) add(sh, G('mpaul', () => new THREE.SphereGeometry(0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.brass, 0, 0.005, 0).scale.set(1, 0.7, 1);
  const h = head(j, 0.066, C.skin, { aged: true, brow: C.hairGrey, iris: paint(0x3a6ac8, { rough: .2, grain: false }) });
  add(h, cone(0.045, 0.12, 8), C.hairGrey, 0, -0.07, 0.045, Math.PI + 0.25);
  for (const s of [-1, 1]) add(h, cap(.008, .05, 4), C.hairGrey, s * .018, -.034, .066, 0, 0, s * 1.2); // moustache
  add(h, G('hair', () => new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), C.hairGrey, 0, 0.005, -0.008);
  add(h, tor(0.068, 0.006, Math.PI * 2, 16), C.brass, 0, 0.03, 0, Math.PI / 2 - 0.1);
  add(h, sph(0.012, 6, 5), C.arcane, 0, 0.04, 0.068);
  for(let i=-3;i<=3;i++){
    add(h,cap(.017,.06,6),C.hairGrey,i*.017,.046-.002*i*i,-.028,-1.06,0,-.17*i);
    add(h,cap(.019,.074,6),C.hairGrey,i*.018,-.042,-.047+.002*i*i,.42,0,i*.16);
    add(h,cone(.016,.11-.012*Math.abs(i),7),C.hairGrey,i*.012,-.069,.05,Math.PI-.35,0,i*.11);
  }
  for(const sign of [-1,1]){
    add(h,bx(.026,.01,.012),C.arcane,.026*sign,.011,.055,0,0,.2*sign);
    add(j.spine,cone(.054,.146,5),nightBlue,.113*sign,.273,-.042,-.52,0,-sign*.62);
  }
  add(j.spine,cloakGeo('mage',.118,.205,.52,Math.PI*.86,.012),nightBlue,0,.235,-.023);
  // staff (right hand)
  const staff = joint(j.handR, 0, -0.02, 0.01);
  staff.name='class-weapon';
  staff.rotation.z=.26;
  add(staff, cy(0.012, 0.014, 0.82, 7), C.wood, 0, 0.12, 0);
  for (const y of [0.3, 0.42, 0.5]) add(staff, tor(0.016, 0.005, Math.PI * 2, 8), C.brass, 0, y, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) add(staff, cone(0.01, 0.08, 4), C.brass, Math.cos(i * 2.1) * 0.025, 0.55, Math.sin(i * 2.1) * 0.025, Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4);
  const crystal = live(add(staff,G('crys', () => new THREE.OctahedronGeometry(0.038, 0)), C.arcane, 0, 0.6, 0));
  crystal.scale.set(1.46, 2.2, 1.46);
  add(staff,tor(.085,.007),C.gold,0,.6,0);
  const muzzle = joint(staff, 0, 0.6, 0);
  // orbiting motes
  const motes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) motes.push(live(add(staff, sph(0.008, 6, 4), C.arcane, 0, 0.6, 0)));
  const extras = [(dt: number, t: number, a: AnimState) => {
    crystal.rotation.y += dt * 1.2;
    motes.forEach((m, i) => { const ang = t * (1.6 + i * 0.3) + i * 1.57; m.position.set(Math.cos(ang) * (0.07 + a.cast * 0.05), 0.6 + Math.sin(t * 2 + i) * 0.04, Math.sin(ang) * (0.07 + a.cast * 0.05)); });
    robe.rotation.x = a.moving * 0.12 + Math.sin(t * 1.1) * 0.015;
  }];
  // old scholar leaning on his staff, weight on the right leg
  const stance = { thR: .06, knR: .08, thL: -.1, knL: .14, thLz: .05, thRz: -.05, hipZ: -.04, spZ: .05, spX: .07, nX: .05, nY: -.12 };
  return { j, muzzle, height: 1.0, baseRadius: 0.41, extras, gait: 0.95, weaponArm: 'R', stance };
}

function buildMaelis(baseTop: number): Built {
  const j = buildRig(humanSpec({ torsoMat: C.ivory, legMat: C.ivory, armMat: C.ivory, torsoW: 0.155, torsoD: 0.115, shoulder: 0.1, limbR: 0.026, footMat: C.gold, handMat: C.gold }), baseTop);
  add(j.spine, lathe('maechest', [[0, 0.06], [0.085, 0.08], [0.1, 0.16], [0.095, 0.23], [0.06, 0.28], [0, 0.29]], 14), C.ivory).scale.set(1, 1, 0.75);
  add(j.spine, G('sunemb', () => new THREE.CircleGeometry(0.035, 12)), C.gold, 0, 0.18, 0.076);
  add(j.spine, cy(0.088, 0.092, 0.035, 12), C.gold, 0, 0.05, 0).scale.set(1, 1, 0.8);
  // ceremonial skirt / tabard
  const skirt = joint(j.hips, 0, 0.01, 0);
  add(skirt, drape('mskirt2', [[.142, -.28], [.128, -.2], [.108, -.1], [.09, -.02], [.082, .01]], 14, .009, .9), C.cloth);
  add(skirt, tor(0.138, 0.008, Math.PI * 2, 22), C.gold, 0, -0.27, 0, Math.PI / 2);
  add(skirt, extrude('mtabard', [[-.036, .0], [.036, .0], [.04, -.24], [0, -.27], [-.04, -.24]], .005, .0015), C.gold, 0, 0, .092, .1);
  for (const sh of [j.shL, j.shR]) {
    add(sh, G('mpaul2', () => new THREE.SphereGeometry(0.055, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.ivory, 0, 0.005, 0).scale.set(1.1, 0.8, 1);
    add(sh, tor(0.057, 0.006, Math.PI * 2, 14), C.gold, 0, 0.006, 0, Math.PI / 2);
  }
  const h = head(j, 0.064, C.skin, { jaw: .88, iris: paint(0x6a4a24, { rough: .25, grain: false }) });
  add(h, G('mhair', () => new THREE.SphereGeometry(0.069, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)), C.hairBrown, 0, 0.012, -0.016);
  add(h, G('mhairback', () => new THREE.SphereGeometry(0.07, 14, 8, Math.PI * .78, Math.PI * 1.44, Math.PI * .4, Math.PI * .35)), C.hairBrown, 0, 0.006, -0.016);
  add(h, cap(0.04, 0.12, 6), C.hairBrown, 0, -0.08, -0.045, 0.15);
  add(h, tor(0.066, 0.006, Math.PI * 2, 16), C.gold, 0, 0.03, 0, Math.PI / 2 - 0.15);
  for(const sign of [-1,1]) {
    for (let k = 0; k < 3; k++) add(h, lock(`mlock${sign}${k}`, [[sign * (.05 + k * .006), .03, .02 - k * .012], [sign * (.064 + k * .004), -.02, .0 - k * .012], [sign * (.062 + k * .006), -.08, -.01 - k * .01], [sign * (.056 + k * .008), -.14 - k * .012, -.012 - k * .006]], .012, .004), C.hairBrown);
    add(j.spine,tor(.073,.008,Math.PI,14),C.gold,.068*sign,.166,.026,.55,0,.3*sign);
  }
  add(j.spine,cloakGeo('dawn',.116,.2,.53,Math.PI*.88,.016),C.ivory,0,.25,-.016);
  // sun relic halo behind the head
  const halo = joint(j.spine, 0, 0.42, -0.07);
  add(halo, tor(0.1, 0.012, Math.PI * 2, 24), C.holy);
  add(halo, G('sundisk', () => new THREE.CircleGeometry(0.05, 16)), C.holy, 0, 0, -0.005);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(halo, cone(0.012, i % 2 ? 0.05 : 0.08, 4), C.holy, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0, 0, 0, a - Math.PI / 2);
  }
  // sacred mace (right hand)
  const mace = joint(j.handR, 0, -0.02, 0.02);
  mace.name='class-weapon';
  mace.scale.setScalar(1.28);
  mace.rotation.x = Math.PI / 2 - 0.4;
  add(mace, cy(0.011, 0.011, 0.24, 6), C.wood, 0, 0.08, 0);
  add(mace, sph(0.035, 10, 8), C.gold, 0, 0.21, 0);
  for (let i = 0; i < 6; i++) add(mace, bx(0.008, 0.06, 0.04), C.gold, 0, 0.21, 0, 0, (i / 6) * Math.PI);
  add(mace, sph(0.016, 6, 5), C.gold, 0, -0.04, 0);
  const muzzle = joint(j.handL, 0, -0.03, 0.03);
  // small relic in left hand
  const relic = joint(j.handL,0,-.03,.02);
  relic.name='class-offhand';
  add(relic, tor(0.025, 0.006, Math.PI * 2, 12), C.holy, 0, 0, 0);
  const extras = [(dt: number, t: number, a: AnimState) => {
    halo.rotation.z += dt * 0.25;
    skirt.rotation.x = a.moving * 0.1 + Math.sin(t * 1.3) * 0.02;
  }];
  // serene contrapposto: weight on the right leg, left knee eased forward
  const stance = { thL: -.12, knL: .2, thR: .04, thLz: .05, thRz: -.07, hipZ: .05, spZ: -.05, nX: .06, nY: .1 };
  return { j, muzzle, height: 1.0, baseRadius: 0.41, extras, gait: 1, weaponArm: 'R', stance };
}

function skeletonBase(baseTop: number, scale = 1): Joints {
  return buildRig({ ...humanSpec({ torsoMat: C.bone, legMat: C.bone, armMat: C.bone, skin: C.bone, handMat: C.bone, footMat: C.bone, limbR: 0.014, torsoW: 0.12, torsoD: 0.09 }), bony: true, scale }, baseTop);
}
function skull(j: Joints, r: number): THREE.Group {
  const h = joint(j.neck, 0, 0.05 + r, 0);
  add(h, sph(r, 16, 12), C.bone, 0, r * .12, -r * .1).scale.set(.9, .95, 1.08);                       // cranium
  add(h, sph(r * .7, 12, 8), C.bone, 0, -r * .3, r * .3).scale.set(1.08, .9, .9);                     // maxilla & cheeks
  for (const s of [-1, 1]) {
    add(h, sph(r * .27, 10, 8), C.dark, s * r * .36, r * .02, r * .74).scale.set(1, .9, .7);          // orbit
    add(h, sph(r * .1, 6, 5), C.emberGlow, s * r * .36, r * .01, r * .8);                              // ember pupil
    add(h, sph(r * .2, 8, 6), C.bone, s * r * .62, -r * .22, r * .5).scale.set(.8, .6, .9);           // zygoma
  }
  add(h, cap(r * .09, r * .65, 5), C.bone, 0, r * .26, r * .78, 0, 0, Math.PI / 2);                   // brow ridge
  add(h, cone(r * .14, r * .26, 3), C.dark, 0, -r * .26, r * .86, Math.PI);                             // nasal cavity
  for (let i = 0; i < 6; i++) add(h, bx(r * .1, r * .16, r * .08), C.ivory, (i - 2.5) * r * .12, -r * .56, r * .78 - Math.abs(i - 2.5) * r * .05);
  const jaw = joint(h, 0, -r * .45, -r * .1);
  jaw.name = 'jaw';
  add(jaw, tor(r * .42, r * .1, Math.PI, 12), C.bone, 0, -r * .28, r * .32, Math.PI / 2, 0, Math.PI).scale.set(1.1, 1.1, .8);
  for (let i = 0; i < 6; i++) add(jaw, bx(r * .1, r * .13, r * .08), C.ivory, (i - 2.5) * r * .12, -r * .2, r * .76 - Math.abs(i - 2.5) * r * .05);
  for (const s of [-1, 1]) add(jaw, bx(r * .12, r * .5, r * .2), C.bone, s * r * .46, -r * .1, r * .02, -.2);
  return h;
}

function buildHollowGuard(baseTop: number): Built {
  const j = skeletonBase(baseTop);
  const h = skull(j, 0.06);
  // open kettle helm with a dented brim and a nasal bar
  add(h, G('kettle', () => new THREE.SphereGeometry(0.068, 14, 8, 0, Math.PI * 2, 0, Math.PI * .42)), C.rust, 0, 0.022, -0.006);
  add(h, cy(.092, .096, .008, 18), C.rust, 0, .022, -.004, .12, 0, .06);
  add(h, bx(.012, .05, .012), C.rust, 0, .0, .068);
  // broken half-cuirass on the left: the ribs stay visible through the gap
  add(j.spine, G('halfplate', () => new THREE.CylinderGeometry(.075, .065, .11, 12, 1, true, -.2, Math.PI * .95)), C.rust, 0, .19, 0).scale.set(1, 1, .82);
  add(j.spine, tor(.06, .009, Math.PI * 2, 14), C.rust, 0, .265, .0, Math.PI / 2).scale.set(1, .8, 1);       // gorget
  add(j.spine, bx(.012, .14, .006), C.darkLeather, -.035, .17, .06, 0, 0, .55);                              // baldric
  add(j.hips, tor(.06, .008, Math.PI * 2, 14), C.darkLeather, 0, .015, 0, Math.PI / 2);                      // sword belt
  add(j.hips, extrude('tattered', [[-.05, 0], [.05, 0], [.055, -.1], [.03, -.08], [.012, -.12], [-.01, -.085], [-.035, -.11], [-.055, -.08]], .006, 0), C.burgundy, 0, -.005, .05, .1);
  add(j.shL, G('rpaul', () => new THREE.SphereGeometry(0.045, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.rust, 0.006, 0.005, 0).scale.set(1.1, .8, 1);
  for (let i = 0; i < 2; i++) add(j.shL, tor(.042 - i * .006, .004, Math.PI, 10), C.rust, .006, -.012 - i * .012, 0, Math.PI / 2, 0, 0);
  // rusted round shield with a split plank, iron boss and rim
  const shield = joint(j.elL, 0.03, -0.1, 0.03);
  shield.rotation.y = Math.PI / 2;
  add(shield, cy(0.1, 0.1, 0.02, 20), C.wood, 0, 0, 0, Math.PI / 2);
  for (let i = -2; i <= 2; i++) add(shield, bx(.003, .19 - Math.abs(i) * .03, .004), C.darkLeather, i * .036, 0, .011);
  add(shield, tor(0.1, 0.008, Math.PI * 1.7, 20), C.rust, 0, 0, 0, 0, 0, .6);
  add(shield, G('boss', () => new THREE.SphereGeometry(.03, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), C.rust, 0, 0, 0.01, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(shield, sph(.005, 5, 4), C.rust, Math.cos(a) * .085, Math.sin(a) * .085, .012); }
  const sw = sword(0.26, 0.04, C.rust, C.darkLeather, C.rust);
  sw.position.set(0, -0.02, 0.02);
  sw.rotation.x = Math.PI / 2 - 0.3;
  j.handR.add(sw);
  const muzzle = joint(sw, 0, 0.24, 0);
  return { j, muzzle, height: 0.92, baseRadius: 0.4, extras: [], gait: 0.9, weaponArm: 'R' };
}

function buildGraveArcher(baseTop: number): Built {
  const j = skeletonBase(baseTop);
  const h = skull(j, 0.058);
  // torn cowl open at the face, ragged edge and a bone charm
  add(h, G('cowl', () => new THREE.SphereGeometry(0.078, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.3)), C.charcoal, 0, 0.016, -0.014).scale.set(1, 1.1, 1.1);
  add(h, G('cowlside', () => new THREE.SphereGeometry(0.078, 14, 8, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, Math.PI * 0.28, Math.PI * 0.46)), C.charcoal, 0, 0.016, -0.014).scale.set(1, 1.1, 1.1);
  add(h, cone(0.04, 0.08, 6), C.charcoal, 0, 0.05, -0.07, -1.1);
  for (let i = 0; i < 5; i++) add(h, cone(.012, .03 + (i % 2) * .02, 3), C.charcoal, -.06 + i * .03, -.07 - (i % 2) * .01, -.05, Math.PI);
  add(j.spine, cy(.004, .004, .06, 3), C.darkLeather, .02, .23, .055, 0, 0, .6);
  add(j.spine, sph(.012, 6, 5), C.bone, .035, .2, .06).scale.set(.8, 1, .8);
  const cloak = joint(j.spine, 0, 0.27, -0.03);
  add(cloak, cloakGeo('archer', 0.08, 0.16, 0.42, Math.PI * 0.95, 0.06), C.charcoal);
  add(j.spine, bx(0.1, 0.1, 0.08), C.darkLeather, 0, 0.16, 0.01);
  const q = quiver(0.24, C.darkLeather);
  q.position.set(0.04, 0.15, -0.07);
  q.rotation.z = -0.3;
  j.spine.add(q);
  const b = bow(0.52, C.bone);
  b.position.set(0, -0.025, 0.02);
  b.rotation.set(0.26, 0.3, -0.5);
  j.handL.add(b);
  const muzzle = joint(j.handL, 0, -0.03, 0.08);
  const extras = [(dt: number, t: number, a: AnimState) => { cloak.rotation.x = -0.1 - a.moving * 0.3 + Math.sin(t * 1.7) * 0.05; }];
  return { j, muzzle, height: 0.92, baseRadius: 0.4, extras, gait: 0.9, weaponArm: 'L' };
}

function buildCultist(baseTop: number): Built {
  const j = buildRig(humanSpec({ torsoMat: C.ash, legMat: C.charcoal, armMat: C.ash, handMat: C.emberGlow, torsoW: 0.14, torsoD: 0.1, shoulder: 0.09 }), baseTop);
  const robe = joint(j.hips, 0, 0.02, 0);
  add(robe, lathe('crobe', [[0, -0.36], [0.16, -0.36], [0.14, -0.22], [0.1, -0.06], [0.08, 0.03], [0, 0.04]], 14), C.ash);
  add(robe, tor(0.155, 0.01, Math.PI * 2, 18), C.burgundy, 0, -0.34, 0, Math.PI / 2);
  add(j.spine, tor(0.085, 0.016, Math.PI * 2, 16), C.burgundy, 0, 0.05, 0, Math.PI / 2 + 0.2).scale.set(1, 0.8, 1);
  add(j.spine, bx(0.03, 0.22, 0.01), C.burgundy, 0.03, -0.05, 0.07, 0.1);
  const h = joint(j.neck, 0, 0.12, 0);
  add(h, G('chood', () => new THREE.SphereGeometry(0.085, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.3)), C.charcoal, 0, 0.0, -0.018).scale.set(1, 1.15, 1.15);
  add(h, G('choodside', () => new THREE.SphereGeometry(0.085, 14, 8, Math.PI / 2 + 0.8, Math.PI * 2 - 1.6, Math.PI * 0.28, Math.PI * 0.5)), C.charcoal, 0, 0.0, -0.018).scale.set(1, 1.15, 1.15);
  add(h, cone(0.05, 0.12, 8), C.charcoal, 0, 0.08, -0.06, -0.7);
  // carved ash-bone mask with ember eyes and a burnt sigil
  add(h, sph(.05, 12, 10), C.bone, 0, -0.008, 0.05).scale.set(.95, 1.2, .5);
  for (const s of [-1, 1]) add(h, bx(0.022, 0.007, 0.01), C.emberGlow, s * 0.019, 0.006, 0.075, 0, 0, s * -.2);
  for (const s of [-1, 1]) add(h, bx(.004, .026, .004), C.charcoal, s * .007, -.028, .075, 0, 0, s * .45); // ash rune: chevron
  add(h, sph(.004, 5, 4), C.charcoal, 0, -.008, .076);                                                         // and ember dot
  // chains across the chest, hanging candles, scroll case and ember runes on the robe
  for (let i = 0; i < 9; i++) add(j.spine, tor(.007, .002, Math.PI * 2, 6), C.darkSteel, -.06 + i * .015, .21 - i * .012, .066 - Math.abs(i - 4) * .003, 0, i % 2 ? Math.PI / 2 : 0, .7);
  for (const s of [-1, 1]) {
    add(j.hips, cy(.008, .008, .035, 6), C.ivory, s * .07, -.035, .055);
    add(j.hips, cone(.005, .014, 5), C.emberGlow, s * .07, -.009, .055);
  }
  add(j.hips, cy(.012, .012, .07, 8), C.darkLeather, -.085, -.04, -.02, 0, 0, .3);
  for (let i = 0; i < 4; i++) add(robe, bx(.016, .004, .004), C.emberGlow, Math.sin(i * 1.7) * .1, -.3 + i * .015, Math.cos(i * 1.7) * .1 + .03, 0, i * 1.7, 0);
  const d = sword(0.11, 0.025, C.darkSteel, C.burgundy, C.brass);
  d.rotation.x = Math.PI / 2 - 0.3;
  j.handR.add(d);
  const muzzle = joint(j.handL, 0, -0.03, 0.03);
  const ember = live(add(j.handL, sph(0.03, 8, 6), C.emberGlow, 0, -0.04, 0.02));
  const extras = [(dt: number, t: number, a: AnimState) => {
    ember.scale.setScalar(1 + 0.25 * Math.sin(t * 6) + a.cast * 0.6);
    robe.rotation.x = a.moving * 0.12 + Math.sin(t * 0.9) * 0.02;
  }];
  return { j, muzzle, height: 0.98, baseRadius: 0.4, extras, gait: 0.95, weaponArm: 'R' };
}

function buildBrute(baseTop: number): Built {
  const j = buildRig(humanSpec({ torsoMat: C.brute, legMat: C.brute, armMat: C.brute, skin: C.brute, handMat: C.brute, footMat: C.darkLeather, torsoW: 0.24, torsoD: 0.18, shoulder: 0.15, limbR: 0.04, leg: 0.3, arm: 0.36, hip: 0.07, scale: 1.25 }), baseTop);
  j.spine.rotation.x = 0.35;
  const iron = paint(0x3e3a36);
  // massive chest, a hump of gathered flesh between the shoulders and a sagging gut
  add(j.spine, sph(0.15, 14, 10), C.brute, 0, 0.2, 0.02).scale.set(1.15, 0.9, 0.9);
  add(j.spine, sph(0.1, 12, 8), C.brute, 0, 0.28, -0.08).scale.set(1.25, 0.8, 0.9);
  add(j.spine, sph(0.1, 12, 8), C.brute, 0, 0.07, 0.05).scale.set(1.25, 0.85, 0.95);
  // a seam stitched across the chest, following its curve
  const chestZ = (y: number) => 0.02 + 0.9 * Math.sqrt(Math.max(0, 0.0225 - ((y - 0.2) / 0.9) ** 2));
  for (let i = 0; i < 7; i++) {
    const y = 0.28 - i * 0.022, x = -0.07 + i * 0.024;
    add(j.spine, bx(0.008, 0.008, 0.008), C.dark, x, y, chestZ(y) - 0.002);
    add(j.spine, bx(0.03, 0.005, 0.005), C.dark, x, y, chestZ(y), 0, 0, 0.9);
  }
  // salvaged ribs strapped over the chest like a breastplate
  for (const [y, r] of [[0.24, 0.158], [0.19, 0.166], [0.14, 0.156]]) add(j.spine, tor(r, 0.011, Math.PI * 0.5, 10), C.bone, 0, y, 0.02, Math.PI / 2, 0, Math.PI / 4);
  add(j.spine, bx(0.03, 0.13, 0.02), C.bone, 0, 0.19, 0.175);
  add(j.spine, tor(0.158, 0.009, Math.PI * 2, 18), C.darkLeather, 0, 0.11, 0.02, Math.PI / 2).scale.set(1.12, 1, 1);
  for (const s of [-1, 1]) add(j.spine, sph(0.009, 6, 4), iron, s * 0.05, 0.19, 0.178);
  for (const [k, sh] of [[-1, j.shL], [1, j.shR]] as const) {
    add(sh, sph(0.07, 10, 8), C.brute).scale.set(1.1, 1, 1);
    add(sh, G('bplate', () => new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.5)), C.bone, 0, 0.02, 0);
    add(sh, tor(0.069, 0.006, Math.PI * 2, 14), iron, 0, 0.035, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) add(sh, cone(0.016, 0.06 + (i === 1 ? 0.03 : 0), 5), C.bone, (i - 1) * 0.035, 0.08, 0, 0, 0, (i - 1) * -0.35);
    // bone spurs along the forearms
    const el = k < 0 ? j.elL : j.elR;
    for (let i = 0; i < 2; i++) add(el, cone(0.012, 0.05, 5), C.bone, k * 0.03, -0.05 - i * 0.05, -0.03, -0.6, 0, k * -0.9);
  }
  for (const el of [j.elL, j.elR]) {
    add(el, cap(0.05, 0.1, 6), C.brute, 0, -0.08, 0);
    for (const y of [-0.12, -0.15]) add(el, tor(0.05, 0.008, Math.PI * 2, 10), C.darkLeather, 0, y, 0, Math.PI / 2);
  }
  // broken shackle on the left wrist, its chain dangling
  add(j.handL, tor(0.048, 0.013, Math.PI * 2, 12), iron, 0, 0.03, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) add(j.handL, tor(0.016, 0.005, Math.PI * 2, 8), iron, 0.04, 0.0 - i * 0.026, 0.0, 0, i % 2 ? Math.PI / 2 : 0, 0);
  // belt with trophy skulls over a tattered loincloth
  add(j.hips, bx(0.22, 0.12, 0.16), C.darkLeather, 0, -0.04, 0);
  add(j.hips, cy(0.135, 0.135, 0.035, 14), iron, 0, 0.02, 0).scale.set(1, 1, 0.8);
  add(j.hips, bx(0.05, 0.045, 0.02), C.bone, 0, 0.02, 0.11);
  add(j.hips, bx(0.12, 0.16, 0.012), C.darkLeather, 0, -0.1, 0.085, 0.08);
  add(j.hips, bx(0.1, 0.14, 0.012), C.darkLeather, 0, -0.09, -0.085, -0.08);
  for (const s of [-1, 1]) {
    add(j.hips, sph(0.034, 10, 8), C.bone, s * 0.13, -0.02, 0.05).scale.set(0.9, 1, 1.05);
    for (const e of [-1, 1]) add(j.hips, sph(0.009, 6, 4), C.dark, s * 0.13 + e * 0.012, -0.015, 0.083);
  }
  // small sunken head caged in iron, tusks jutting from the jaw
  const h = joint(j.neck, 0, 0.06, 0.04);
  add(h, sph(0.06, 12, 10), C.brute).scale.set(1, 0.9, 1);
  add(h, bx(0.08, 0.03, 0.04), C.bone, 0, -0.04, 0.045);
  for (const s of [-1, 1]) {
    add(h, sph(0.01, 6, 5), C.emberGlow, s * 0.022, 0.01, 0.055);
    add(h, cone(0.009, 0.04, 5), C.bone, s * 0.03, -0.025, 0.06, 0.3, 0, s * -0.3);
  }
  add(h, tor(0.068, 0.007, Math.PI * 2, 16), iron, 0, 0.035, 0, Math.PI / 2);
  add(h, tor(0.066, 0.007, Math.PI * 2, 16), iron, 0, -0.03, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    add(h, cy(0.005, 0.005, 0.075, 4), iron, Math.sin(a) * 0.067, 0.003, Math.cos(a) * 0.067);
  }
  add(h, tor(0.064, 0.007, Math.PI, 10), iron, 0, 0.0, 0, 0, Math.PI / 2, 0);
  // giant maul (two-handed, right): stone head bound in iron, spiked, with a burning rune
  const maul = joint(j.handR, 0, -0.03, 0.02);
  maul.rotation.x = Math.PI / 2 - 0.2;
  add(maul, cy(0.016, 0.016, 0.5, 6), C.wood, 0, 0.12, 0);
  for (const y of [0.0, 0.03, 0.06, 0.2]) add(maul, tor(0.019, 0.005, Math.PI * 2, 8), C.darkLeather, 0, y, 0, Math.PI / 2);
  add(maul, bx(0.15, 0.11, 0.11), paint(0x6a655c), 0, 0.37, 0);
  for (const x of [-0.05, 0.05]) add(maul, bx(0.022, 0.12, 0.12), C.rust, x, 0.37, 0);
  for (const s of [-1, 1]) add(maul, cone(0.022, 0.06, 5), iron, s * 0.1, 0.37, 0, 0, 0, s * -Math.PI / 2);
  for (const s of [-1, 1]) add(maul, cone(0.016, 0.045, 5), iron, 0, 0.37, s * 0.075, s * Math.PI / 2);
  add(maul, bx(0.035, 0.05, 0.004), C.emberGlow, 0, 0.37, 0.056);
  add(maul, sph(0.022, 8, 6), iron, 0, -0.14, 0);
  const muzzle = joint(maul, 0, 0.37, 0);
  return { j, muzzle, height: 1.15, baseRadius: 0.47, extras: [], gait: 0.75, weaponArm: 'R', hunch: 0.35 };
}

function buildVarkhul(baseTop: number): Built {
  const armor = obsidianEmber();
  const j = buildRig(humanSpec({ torsoMat: armor, legMat: armor, armMat: armor, handMat: C.obsidian, footMat: C.obsidian, torsoW: 0.2, torsoD: 0.15, shoulder: 0.13, limbR: 0.032, scale: 1.85, hip: 0.055 }), baseTop);
  add(j.spine, lathe('vchest', [[0, 0.05], [0.11, 0.08], [0.125, 0.17], [0.12, 0.25], [0.075, 0.3], [0, 0.31]], 14), armor).scale.set(1, 1, 0.75);
  // cold obsidian plates over the smouldering under-armour, so the embers show only at the seams
  add(j.spine, lathe('vbreast', [[0.06, 0.1], [0.118, 0.13], [0.13, 0.2], [0.122, 0.26], [0.08, 0.29]], 16), C.obsidian).scale.set(1, 1, 0.8);
  add(j.spine, bx(0.012, 0.15, 0.02), C.gold, 0, 0.2, 0.104);
  for (const y of [0.04, 0.07, 0.1]) add(j.spine, tor(0.11 - (0.1 - y) * 0.2, 0.012, Math.PI * 2, 18), C.obsidian, 0, y, 0, Math.PI / 2).scale.set(1, 0.75, 1);
  // ember heart in a gold setting with eight rays
  add(j.spine, sph(0.025, 8, 6), C.emberGlow, 0, 0.19, 0.1);
  add(j.spine, tor(0.033, 0.007, Math.PI * 2, 14), C.gold, 0, 0.19, 0.103);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(j.spine, bx(0.006, 0.022, 0.004), C.gold, Math.sin(a) * 0.05, 0.19 + Math.cos(a) * 0.05, 0.1, 0, 0, -a);
  }
  // high gorget
  add(j.spine, cy(0.075, 0.1, 0.05, 16), C.obsidian, 0, 0.3, 0).scale.set(1, 1, 0.85);
  add(j.spine, tor(0.076, 0.007, Math.PI * 2, 16), C.gold, 0, 0.325, 0, Math.PI / 2).scale.set(1, 0.85, 1);
  for (const sh of [j.shL, j.shR]) {
    // layered pauldron: dome, two lames, gold edge and a crest of spikes
    add(sh, G('vpaul', () => new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), C.obsidian, 0, 0.01, 0).scale.set(1.25, 1, 1.15);
    add(sh, G('vlame', () => new THREE.SphereGeometry(0.075, 12, 4, 0, Math.PI * 2, Math.PI / 2.6, Math.PI / 7)), armor, 0, 0.0, 0).scale.set(1.4, 1.1, 1.25);
    add(sh, G('vlame', () => new THREE.SphereGeometry(0.075, 12, 4, 0, Math.PI * 2, Math.PI / 2.6, Math.PI / 7)), C.obsidian, 0, -0.025, 0).scale.set(1.5, 1.1, 1.35);
    add(sh, tor(0.075, 0.006, Math.PI * 2, 18), C.gold, 0, 0.012, 0, Math.PI / 2).scale.set(1.25, 1.15, 1);
    for (let i = 0; i < 3; i++) add(sh, cone(0.014, 0.07 + (i === 1 ? 0.03 : 0), 5), C.obsidian, (i - 1) * 0.035, 0.08, 0, 0, 0, (i - 1) * 0.3);
  }
  // vambraces with flared gold-rimmed cuffs, and couters and poleyns
  for (const el of [j.elL, j.elR]) {
    add(el, cy(0.042, 0.036, 0.11, 10), C.obsidian, 0, -0.08, 0);
    add(el, cy(0.054, 0.042, 0.03, 10), C.obsidian, 0, -0.145, 0);
    add(el, tor(0.054, 0.005, Math.PI * 2, 12), C.gold, 0, -0.16, 0, Math.PI / 2);
    add(el, sph(0.04, 10, 8), C.obsidian, 0, 0, -0.01).scale.set(1, 1, 1.1);
    add(el, cone(0.012, 0.045, 5), C.gold, 0, 0, -0.05, -Math.PI / 2);
  }
  for (const kn of [j.knL, j.knR]) {
    add(kn, sph(0.042, 10, 8), C.obsidian, 0, 0, 0.02).scale.set(1, 1.1, 0.9);
    add(kn, tor(0.03, 0.005, Math.PI * 2, 12), C.gold, 0, 0, 0.055);
  }
  add(j.hips, lathe('vskirt', [[0, -0.2], [0.13, -0.2], [0.115, -0.06], [0.085, 0.02], [0, 0.03]], 14), armor);
  // sword belt with a gold buckle, and tassets hanging over the skirt
  add(j.hips, tor(0.1, 0.013, Math.PI * 2, 18), C.darkLeather, 0, 0.015, 0, Math.PI / 2);
  add(j.hips, bx(0.04, 0.035, 0.012), C.gold, 0, 0.015, 0.105);
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.55;
    const ts = joint(j.hips, Math.sin(a) * 0.11, -0.005, Math.cos(a) * 0.11);
    ts.rotation.set(0.18, a, 0);
    add(ts, bx(0.075, 0.12, 0.012), C.obsidian, 0, -0.06, 0);
    add(ts, bx(0.077, 0.008, 0.014), C.gold, 0, -0.118, 0);
  }
  // tattered burgundy cape, pinned with gold clasps joined by a chain
  const cape = joint(j.spine, 0, 0.29, -0.04);
  add(cape, cloakGeo('varkhul', 0.12, 0.24, 0.58, Math.PI * 1.1, 0.07), C.burgundy);
  for (const s of [-1, 1]) add(j.spine, cy(0.022, 0.022, 0.012, 12), C.gold, s * 0.085, 0.285, 0.07, Math.PI / 2 - 0.3);
  add(j.spine, tor(0.09, 0.004, Math.PI * 0.6, 10), C.gold, 0, 0.32, 0.03, 0, 0, Math.PI * 1.2);
  // head: great helm with a visor slit, nose ridge and cheek plates, sweeping horns and a crown
  const h = joint(j.neck, 0, 0.11, 0);
  add(h, cy(0.068, 0.074, 0.12, 14), armor);
  add(h, G('vdome', () => new THREE.SphereGeometry(0.068, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), C.obsidian, 0, 0.06, 0);
  add(h, G('vface', () => new THREE.CylinderGeometry(0.076, 0.08, 0.125, 14, 1, true, -Math.PI / 2.4, Math.PI / 1.2)), C.obsidian, 0, -0.002, 0);
  for (const s of [-1, 1]) add(h, bx(0.028, 0.009, 0.01), C.emberGlow, s * 0.026, 0.012, 0.077);
  add(h, bx(0.012, 0.07, 0.012), C.gold, 0, -0.01, 0.082);
  for (const y of [-0.025, -0.04]) add(h, bx(0.05, 0.004, 0.004), C.emberGlow, 0, y, 0.08);
  add(h, tor(0.074, 0.01, Math.PI * 2, 16), C.gold, 0, 0.06, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    const horn = joint(h, s * 0.06, 0.07, 0);
    add(horn, tor(0.085, 0.016, Math.PI * 0.45, 10), C.dark, 0, 0, 0, 0, s > 0 ? 0 : Math.PI, 0.2);
    add(horn, tor(0.085, 0.01, Math.PI * 0.62, 10), C.dark, 0, 0, 0, 0, s > 0 ? 0 : Math.PI, 0.2);
    add(horn, tor(0.086, 0.017, Math.PI * 0.08, 6), C.gold, 0, 0, 0, 0, s > 0 ? 0 : Math.PI, 0.2);
  }
  for (let i = 0; i < 5; i++) add(h, cone(0.012, 0.06 + (i === 2 ? 0.04 : 0), 5), C.gold, (i - 2) * 0.028, 0.12, 0.02);
  add(h, sph(0.012, 8, 6), C.emberGlow, 0, 0.115, 0.035);
  // greatsword: fullered obsidian blade with an ember edge and runes, swept quillons, wrapped grip
  const gs = joint(j.handR, 0, -0.03, 0.02);
  gs.rotation.x = Math.PI / 2 - 0.5;
  add(gs, extrude('vblade', [[-0.035, 0], [0.035, 0], [0.03, 0.46], [0, 0.52], [-0.03, 0.46]], 0.014, 0.003), C.obsidian, 0, 0.08, 0);
  add(gs, extrude('vedge', [[-0.008, 0], [0.008, 0], [0.006, 0.44], [0, 0.5], [-0.006, 0.44]], 0.02, 0), C.emberGlow, 0, 0.09, 0);
  add(gs, bx(0.08, 0.035, 0.045), C.gold, 0, 0.08, 0);
  for (const s of [-1, 1]) add(gs, cone(0.016, 0.08, 6), C.gold, s * 0.075, 0.065, 0, 0, 0, s * (Math.PI / 2 + 0.5));
  add(gs, sph(0.014, 8, 6), C.emberGlow, 0, 0.085, 0.024);
  add(gs, cy(0.016, 0.016, 0.14, 6), C.darkLeather, 0, 0.01, 0);
  for (let i = 0; i < 4; i++) add(gs, tor(0.017, 0.004, Math.PI * 2, 8), C.gold, 0, -0.045 + i * 0.03, 0, Math.PI / 2);
  add(gs, sph(0.026, 8, 6), C.emberGlow, 0, -0.065, 0);
  add(gs, tor(0.027, 0.006, Math.PI * 2, 10), C.gold, 0, -0.065, 0);
  const muzzle = joint(gs, 0, 0.45, 0);
  const extras = [(dt: number, t: number, a: AnimState) => {
    cape.rotation.x = -0.15 - a.moving * 0.25 + Math.sin(t * 1.2) * 0.05;
    armor.emissiveIntensity = 1.3 + 0.5 * Math.sin(t * 1.8) + a.cast * 1.5;
  }];
  return { j, muzzle, height: 2.0, baseRadius: 0.62, extras, gait: 0.7, weaponArm: 'R' };
}

/** Brannoc: hulking smith in scorched plate, leather apron, smith's mask and a glowing chain whip. */
function buildBrannoc(baseTop: number): Built {
  const iron = paint(0x3a3430, { metal: 0.65, rough: 0.55 });
  const hot = paint(0xff8a3a, { emissive: 0xff5a10, ei: 2.4, grain: false });
  const j = buildRig(humanSpec({ torsoMat: iron, legMat: C.darkLeather, armMat: C.skinDark, skin: C.skinDark, handMat: iron, footMat: iron, torsoW: 0.24, torsoD: 0.17, shoulder: 0.15, limbR: 0.038, hip: 0.065, arm: 0.33, scale: 1.75 }), baseTop);
  j.spine.rotation.x = 0.12;
  add(j.spine, lathe('bchest', [[0, 0.05], [0.13, 0.08], [0.14, 0.17], [0.13, 0.25], [0.08, 0.3], [0, 0.31]], 14), iron).scale.set(1, 1, 0.78);
  // curved leather apron (bib + skirt), scorched at the hem, held by brass rivets and shoulder straps
  const bib = G('bbib', () => new THREE.CylinderGeometry(0.15, 0.16, 0.26, 12, 1, true, -0.75, 1.5));
  add(j.spine, bib, C.leather, 0, 0.13, -0.035).scale.set(1, 1, 1.05);
  for (const s of [-1, 1]) {
    add(j.spine, bx(0.03, 0.2, 0.012), C.darkLeather, s * 0.08, 0.32, 0.02, 0.35, 0, s * 0.12);
    add(j.spine, sph(0.009, 6, 5), C.brass, s * 0.09, 0.24, 0.112);
  }
  const apron = joint(j.hips, 0, 0, 0.02);
  add(apron, G('bskirt', () => new THREE.CylinderGeometry(0.17, 0.2, 0.3, 12, 1, true, -0.8, 1.6)), C.leather, 0, -0.15, -0.05);
  add(apron, G('bhem', () => new THREE.CylinderGeometry(0.2, 0.205, 0.03, 12, 1, true, -0.8, 1.6)), C.charcoal, 0, -0.29, -0.05);
  for (const s of [-1, 0, 1]) add(apron, sph(0.008, 6, 5), C.brass, s * 0.11, -0.03, 0.12 - Math.abs(s) * 0.03);
  // heavy belt with tongs and a quench flask
  add(j.hips, tor(0.165, 0.018, Math.PI * 2, 18), C.darkLeather, 0, 0.03, 0, Math.PI / 2).scale.set(1, 0.8, 1);
  add(j.hips, bx(0.06, 0.05, 0.02), C.brass, 0, 0.03, 0.14);
  for (const s of [-1, 1]) add(j.hips, cy(0.006, 0.006, 0.2, 5), C.darkSteel, 0.15 + s * 0.012, -0.07, 0.02, 0, 0, s * 0.08);
  add(j.hips, cy(0.025, 0.03, 0.07, 8), C.darkSteel, -0.16, -0.02, 0.03);
  // bandolier chain across the chest, every third link still glowing from the forge
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    add(j.spine, tor(0.016, 0.005, Math.PI * 2, 8), i % 3 === 1 ? hot : C.darkSteel, -0.13 + k * 0.26, 0.29 - k * 0.27, 0.125 + Math.sin(k * Math.PI) * 0.025, i % 2 ? Math.PI / 2 : 0, 0, 0.8);
  }
  for (const sh of [j.shL, j.shR]) {
    add(sh, G('bpaul', () => new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), iron, 0, 0.01, 0).scale.set(1.3, 0.9, 1.2);
    add(sh, G('bpaul2', () => new THREE.SphereGeometry(0.085, 12, 6, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.16)), C.darkSteel, 0, -0.02, 0).scale.set(1.3, 0.9, 1.2);
    for (let i = 0; i < 5; i++) add(sh, sph(0.007, 5, 4), C.brass, Math.cos(i * 1.25 - 0.3) * 0.095, 0.035, Math.sin(i * 1.25 - 0.3) * 0.085);
  }
  for (const el of [j.elL, j.elR]) {
    add(el, cy(0.05, 0.042, 0.12, 10), iron, 0, -0.1, 0);
    add(el, tor(0.05, 0.007, Math.PI * 2, 12), C.brass, 0, -0.045, 0, Math.PI / 2);
  }
  // smith's mask: riveted barrel helm with a burning T-slit and a quench-scarred crest
  const h = joint(j.neck, 0, 0.1, 0.01);
  add(h, cy(0.075, 0.08, 0.13, 14), iron);
  add(h, G('bdome', () => new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), iron, 0, 0.065, 0);
  add(h, tor(0.08, 0.008, Math.PI * 2, 18), C.darkSteel, 0, -0.06, 0, Math.PI / 2);
  add(h, tor(0.077, 0.006, Math.PI * 2, 18), C.darkSteel, 0, 0.06, 0, Math.PI / 2);
  add(h, bx(0.012, 0.11, 0.16), C.darkSteel, 0, 0.1, -0.005);
  add(h, bx(0.1, 0.012, 0.01), hot, 0, 0.01, 0.078);
  add(h, bx(0.012, 0.06, 0.01), hot, 0, -0.025, 0.078);
  add(h, bx(0.02, 0.07, 0.012), C.darkSteel, 0, 0.045, 0.079);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(h, sph(0.006, 5, 4), C.brass, Math.sin(a) * 0.081, -0.045, Math.cos(a) * 0.081); }
  // chain whip with a hook (right) and a hammer on the left hand
  const whip = joint(j.handR, 0, -0.03, 0.02);
  whip.rotation.x = Math.PI / 2 - 0.2;
  const links: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) links.push(live(add(whip, tor(0.02, 0.006, Math.PI * 2, 8), i > 5 ? hot : C.darkSteel, 0, 0.04 + i * 0.04, 0, 0, i % 2 ? Math.PI / 2 : 0, 0)));
  add(whip, tor(0.04, 0.01, Math.PI * 1.3, 10), hot, 0, 0.37, 0.02, 0, 0, Math.PI / 2);
  const hammer = joint(j.handL, 0, -0.03, 0.02);
  hammer.rotation.x = Math.PI / 2 - 0.1;
  add(hammer, cy(0.014, 0.014, 0.26, 6), C.wood, 0, 0.08, 0);
  add(hammer, bx(0.12, 0.075, 0.075), iron, 0, 0.22, 0);
  add(hammer, cy(0.045, 0.045, 0.03, 8), C.darkSteel, -0.07, 0.22, 0, 0, 0, Math.PI / 2);
  add(hammer, cy(0.045, 0.04, 0.025, 8), hot, 0.07, 0.22, 0, 0, 0, Math.PI / 2);
  for (const y of [0.04, 0.1]) add(hammer, tor(0.016, 0.004, Math.PI * 2, 8), C.brass, 0, y, 0, Math.PI / 2);
  const muzzle = joint(whip, 0, 0.36, 0);
  const extras = [(dt: number, t: number, a: AnimState) => {
    hot.emissiveIntensity = 2 + 0.6 * Math.sin(t * 2.3) + a.cast * 1.5;
    links.forEach((l, i) => { l.position.x = Math.sin(t * 2 + i * 0.6) * 0.008 * i * (1 + a.moving); });
    apron.rotation.x = a.moving * 0.15 + Math.sin(t) * 0.02;
  }];
  return { j, muzzle, height: 1.95, baseRadius: 0.6, extras, gait: 0.65, weaponArm: 'R', hunch: 0.12 };
}

/** Seradyn: gaunt robed oracle, a void where the face should be, a violet halo and orbiting shards. */
function buildSeradyn(baseTop: number): Built {
  const robeMat = paint(0x241c34, { rough: 0.85 });
  const trim = paint(0x8a7ab8, { metal: 0.6, rough: 0.35 });
  const voidGlow = paint(0xa48aff, { emissive: 0x7a4aff, ei: 2.6, grain: false, rough: 0.2 });
  const j = buildRig(humanSpec({ torsoMat: robeMat, legMat: robeMat, armMat: robeMat, handMat: paint(0xb8b0c8), skin: paint(0xb8b0c8), torsoW: 0.15, torsoD: 0.1, shoulder: 0.1, limbR: 0.024, leg: 0.38, arm: 0.34, scale: 1.9 }), baseTop);
  // long robe hiding the legs, trimmed in pale silver
  const robe = joint(j.hips, 0, 0.03, 0);
  add(robe, lathe('srobe', [[0, -0.42], [0.2, -0.42], [0.17, -0.26], [0.12, -0.08], [0.09, 0.04], [0, 0.05]], 16), robeMat);
  add(robe, tor(0.195, 0.008, Math.PI * 2, 20), trim, 0, -0.4, 0, Math.PI / 2);
  add(j.spine, bx(0.03, 0.3, 0.01), trim, 0, 0.1, 0.075);
  const mantle = joint(j.spine, 0, 0.28, -0.03);
  add(mantle, cloakGeo('seradyn', 0.11, 0.2, 0.62, Math.PI * 1.3, 0.05), robeMat);
  // hood with a void instead of a face
  const h = joint(j.neck, 0, 0.12, 0);
  // hood open at the front: a crown cap plus side/back panels
  add(h, G('shoodc', () => new THREE.SphereGeometry(0.085, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.32)), robeMat, 0, 0, -0.01).scale.set(1, 1.25, 1.2);
  add(h, G('shoods', () => new THREE.SphereGeometry(0.085, 14, 10, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.8)), robeMat, 0, 0, -0.01).scale.set(1, 1.25, 1.2);
  add(h, sph(0.055, 12, 10), C.dark, 0, -0.01, 0.03).scale.set(1, 1.15, 0.6);
  // silver-trimmed face opening so the void reads as a face, two cold eyes and a faint glow beneath
  add(h, tor(0.058, 0.007, Math.PI * 2, 24), trim, 0, -0.005, 0.072).scale.set(1, 1.3, 1);
  for (const s of [-1, 1]) add(h, sph(0.011, 8, 6), voidGlow, s * 0.022, 0.008, 0.07).scale.set(1.4, 0.6, 0.5);
  add(h, sph(0.02, 8, 6), voidGlow, 0, -0.045, 0.06).scale.set(1.2, 0.35, 0.3);
  // tall standing collar behind the hood
  add(j.spine, G('scollar', () => new THREE.CylinderGeometry(0.13, 0.09, 0.14, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8)), trim, 0, 0.37, 0);
  // wide bell sleeves with silver cuffs
  for (const el of [j.elL, j.elR]) {
    add(el, G('ssleeve', () => new THREE.CylinderGeometry(0.03, 0.07, 0.17, 12, 1, true)), robeMat, 0, -0.08, 0);
    add(el, tor(0.068, 0.006, Math.PI * 2, 16), trim, 0, -0.165, 0, Math.PI / 2);
  }
  // vertical trim bands and violet runes down the robe
  for (const s of [-1, 1]) add(robe, bx(0.012, 0.37, 0.008), trim, s * 0.07, -0.22, 0.14, -0.27, 0, 0);
  for (let i = 0; i < 4; i++) add(robe, bx(0.025, 0.006, 0.006), voidGlow, 0, -0.08 - i * 0.075, 0.13 + i * 0.016, -0.27, 0, (i % 2 ? 1 : -1) * 0.5);
  // halo and orbiting shards
  const halo = joint(h, 0, 0.08, -0.06);
  add(halo, tor(0.11, 0.006, Math.PI * 2, 28), voidGlow, 0, 0, 0, 0.25, 0, 0);
  const shards = joint(j.spine, 0, 0.3, 0);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    add(shards, cone(0.018, 0.07, 4), voidGlow, Math.cos(a) * 0.22, Math.sin(i * 1.7) * 0.05, Math.sin(a) * 0.22, 0.3, a, 0.4);
  }
  // staff with a void orb (left), open hand (right)
  const staff = joint(j.handL, 0, -0.02, 0.02);
  staff.rotation.x = Math.PI / 2;
  add(staff, cy(0.012, 0.014, 0.9, 6), paint(0x2a2236, { metal: 0.3 }), 0, 0.2, 0);
  add(staff, tor(0.045, 0.008, Math.PI * 1.6, 12), trim, 0, 0.66, 0, 0, Math.PI / 2, 0);
  const orb = live(add(staff, sph(0.035, 12, 10), voidGlow, 0, 0.66, 0));
  const muzzle = joint(staff, 0, 0.66, 0);
  const extras = [(dt: number, t: number, a: AnimState) => {
    shards.rotation.y = t * 0.6;
    halo.rotation.z = t * 0.3;
    orb.scale.setScalar(1 + 0.2 * Math.sin(t * 3) + a.cast * 0.8);
    voidGlow.emissiveIntensity = 2.2 + 0.6 * Math.sin(t * 1.4) + a.cast * 1.5;
    robe.rotation.x = a.moving * 0.1 + Math.sin(t * 0.8) * 0.02;
    mantle.rotation.x = -0.1 - a.moving * 0.25 + Math.sin(t * 1.1) * 0.05;
  }];
  return { j, muzzle, height: 2.05, baseRadius: 0.6, extras, gait: 0.6, weaponArm: 'L' };
}

// The portrait is only needed while the GLB loads or if the download fails.
function buildSplig(baseTop: number): Built {
  const j = joints({scale: 1, leg: .3, torso: .32, shoulder: .16, hip: .09, arm: .3}, baseTop);
  const map = new THREE.TextureLoader().load(SPLIG_PORTRAIT);
  map.colorSpace = THREE.SRGBColorSpace;
  const token = new THREE.Sprite(new THREE.SpriteMaterial({map, toneMapped: false}));
  token.position.y = .34;
  token.scale.setScalar(.66);
  j.body.add(token);
  return { j, height: .7, muzzle: j.handR, baseRadius: FOE_RADIUS.splig, extras: [], gait: 1, weaponArm: 'R',
    dispose: () => { map.dispose(); token.material.dispose(); } };
}

/** Figures of the bestiary never had a stand-in: an empty plinth until they load. */
const buildAbsent = (baseTop: number): Built => { const j = joints({ scale: 1, leg: .3, torso: .32, shoulder: .16, hip: .09, arm: .3 }, baseTop); return { j, height: 1.4, muzzle: j.handR, baseRadius: .4, extras: [], gait: 1, weaponArm: 'R' }; };

type Foe = Exclude<MiniatureKind, HeroId>;
/** What stands on the board while a hero's figure loads. */
const HERO_STAND = { warrior: buildKael, scout: buildSylra, mage: buildEldric, healer: buildMaelis };
const BUILDERS: Partial<Record<Foe, (baseTop: number) => Built>> = {
  hollow_guard: buildHollowGuard, grave_archer: buildGraveArcher, ashen_cultist: buildCultist,
  crypt_brute: buildBrute, goblin_archer: buildGraveArcher, goblin_cutter: buildGraveArcher, barghest: buildBrute, varkhul: buildVarkhul, brannoc: buildBrannoc, seradyn: buildSeradyn, morvane: buildSeradyn, splig: buildSplig, merick: buildCultist,
  alric: buildHollowGuard, belthir: buildHollowGuard, caladen_guard: buildHollowGuard, // while the sculpted figure loads
};
const FOE_RADIUS = { grave_archer: 0.4, goblin_archer: 0.36, goblin_cutter: 0.36, barghest: 0.46, ashen_cultist: 0.4, morvane: 0.5, varkhul: 0.62, brannoc: 0.6, splig: 0.44, merick: 0.46, alric: 0.46, belthir: 0.46 };
export const baseRadius = (kind: MiniatureKind) => isHeroId(kind) ? .41 : beastOf(kind)?.radius ?? FOE_RADIUS[kind as keyof typeof FOE_RADIUS] ?? .4;

// ---------------------------------------------------------------- animation
interface OneShot { name: OneShotAnim; clip: string; t: number; dur: number; impactAt: number; away?: number; impactDone: boolean; resolveImpact: () => void; resolveDone: () => void }
/** What may cut into what: a stronger or equal gesture replaces the one playing; a weaker one waits until its blow has landed, or is skipped. */
const RANK: Partial<Record<OneShotAnim, number>> = { select: 0, hit: 2, block: 2, dodge: 2, victory: 2, stagger: 4, knockback: 4, revive: 5, death: 6, entrance: 6, phase: 6 };
const rank = (a: OneShotAnim) => RANK[a] ?? 3;
export const DUR: Record<OneShotAnim, [number, number]> = {
  toss: [.9, .5],
  door: [.78,.44], chest: [.9,.5], lever: [.72,.47], potion: [.94,.6], heavy: [1.12,.55],
  critical: [.96,.48], stagger: [.66,.13], knockback: [.8,.22], phase: [1.45,.53], entrance: [1.6,.6],
  melee: [0.85, 0.42], ranged: [1.0, 0.62], cast: [1.0, 0.55], hit: [0.45, 0.1], block: [0.6, 0.25], dodge: [0.55, 0.2],
  heal: [0.9, 0.5], interact: [0.8, 0.45], death: [1.2, 0.5], revive: [1.0, 0.8], victory: [1.4, 0.4], select: [0.45, 0.2], roar: [1.5, 0.5],
};
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Envelope that rises over [a,b], holds, and falls over [c,d]. */
const env = (x: number, a: number, b: number, c: number, d: number) => sm(a, b, x) * (1 - sm(c, d, x));

interface Pose {
  bodyY: number; bodyX: number; bodyRX: number; bodyRZ: number; hipsY: number;
  spX: number; spY: number; spZ: number; nX: number; nY: number;
  shLx: number; shLz: number; shRx: number; shRz: number; elL: number; elR: number;
  thL: number; thR: number; knL: number; knR: number;
  hipZ: number; thLz: number; thRz: number;
}
const zero = (): Pose => ({ bodyY: 0, bodyX: 0, bodyRX: 0, bodyRZ: 0, hipsY: 0, spX: 0, spY: 0, spZ: 0, nX: 0, nY: 0, shLx: 0, shLz: 0, shRx: 0, shRz: 0, elL: 0, elR: 0, thL: 0, thR: 0, knL: 0, knR: 0, hipZ: 0, thLz: 0, thRz: 0 });
/** Height of a hanging leg (fraction of its length) with thigh and shin swung by x and splayed by z. */
const reach = (th: number, kn: number, z: number) => .5 * (Math.cos(th) + Math.cos(th + kn)) * Math.cos(z);

class MiniatureImpl implements Miniature {
  root = new THREE.Group();
  ring: THREE.Mesh;
  height: number;
  muzzle: THREE.Object3D;
  private b: Built;
  private plinth: THREE.Group;
  private character?: Character;
  private mood: Mood | null = null;
  private temper = 'guard';
  private hero?: HeroFigure;
  private statuses: readonly string[] = [];
  private frozen = 0;
  onEvent?: (e: FigureEvent) => void;
  onSettle?: () => void;
  private loadout?: Loadout;
  private classicGear?: CarriedGear;
  private disposed = false;
  private loco: 'idle' | 'walk' | 'run' = 'idle';
  private moving = 0;
  private phase = 0;
  private time = 0;
  private shot: OneShot | null = null;
  private downed = 0;
  private downedTarget = 0;
  private dead = false;
  private selected = false;
  private highlight: number | null = null;
  private ringMat: THREE.MeshBasicMaterial;
  private castLevel = 0;
  private seed = Math.random() * 10;

  constructor(public kind: MiniatureKind, quality: Quality, private file?: CharacterFile) {
    const radius = baseRadius(kind);
    const base = buildBase(radius, isHeroId(kind) ? 0xc9a45c : 0x7a5a3a);
    this.root.add(base.group);
    this.plinth = base.group;
    this.ring = base.ring;
    this.ringMat = base.ring.material as THREE.MeshBasicMaterial;
    this.b = isHeroId(kind) ? HERO_STAND[HEROES[kind]!.archetype!](base.top) : (BUILDERS[kind] ?? buildAbsent)(base.top);
    if (isHeroId(kind)) {
      const j=this.b.j;
      j.handR.name='WeaponR';
      j.handL.name='WeaponL';
      j.hips.name='Pelvis';
      j.spine.name='Chest';
      // heroic but true-to-life proportions: uniform scale, head at roughly 1/7.5 of the height
      j.body.scale.multiplyScalar(1.2);
      j.neck.scale.setScalar(.98);
      const color=LOOKS[kind].color;
      add(base.group,tor(radius*.97,.012,Math.PI*2,48),paint(color,{emissive:color,ei:.48}),0,.051,0,Math.PI/2);
      this.b.height*=1.2;
    }
    bake(this.b.j.body);
    this.root.add(this.b.j.body);
    this.height = this.b.height * FIGURE_SCALE;
    this.muzzle = this.b.muzzle;
    this.root.name = `mini:${kind}`;
    // idle base pose: arms slightly out, weapon arm forward
    this.update(0, 0);
  }

  /** The shared part of swapping the placeholder for the real figure. */
  private settle(figure: Character | HeroFigure) {
    this.root.add(this.ring);
    // Remove only the procedural body and its plinth, not overlays attached by the board.
    this.b.j.body.removeFromParent();
    this.plinth.removeFromParent();
    this.releaseClassic();
    this.height = figure.height;
    this.muzzle = figure.muzzle;
    figure.root.traverse(o=>o.userData['unitId']=this.root.userData['unitId']);
    this.root.add(figure.root);
    this.onSettle?.();
    if (this.dead) figure.markDead();
  }

  async attachCharacter() {
    try {
      if (isHeroId(this.kind)) {
        this.b.j.body.visible = false; // the stand-in is the old toy figure: better an empty plinth while the hero loads
        const asset = await loadHero(this.kind);
        if (this.disposed) return false;
        const hero = this.hero = new HeroFigure(asset, this.kind);
        hero.onEvent = e => this.onEvent?.(e);
        hero.statuses = this.statuses;
        this.settle(hero);
        if (this.loadout) hero.setLoadout(this.loadout);
        if (this.shot) this.endShot(); // timed for the placeholder's gesture
        this.update(0, this.time);
        return true;
      }
      const asset = await loadCharacter(this.file ?? this.kind, Object.fromEntries(Object.keys(DUR).filter((a) => a !== 'toss').map((a) => { const { dur, impactAt } = this.clipOf(a as OneShotAnim, {}, true); return [a, [dur, impactAt]]; })));
      if (this.disposed) return false;
      const character = new Character(asset,this.kind,paintModel);
      this.character = character;
      character.setMood(this.mood);
      character.setTemper(this.temper);
      this.settle(character);
      this.update(0, this.time);
      return true;
    } catch (error) {
      this.b.j.body.visible = true;
      console.warn('Using procedural miniature',this.kind,error);
      return false;
    }
  }

  setLoadout(gear: Loadout) {
    this.loadout = gear;
    if (this.hero) this.hero.setLoadout(gear);
    else if (!this.character) {
      this.classicGear ??= new CarriedGear(this.b.j.body,this.kind);
      this.classicGear.update(gear);
    }
  }

  setLocomotion(mode: 'idle' | 'walk' | 'run') { this.loco = mode; }
  setMood(mood: Mood | null) { this.mood = mood; this.character?.setMood(mood); }
  setTemper(is: string) { this.temper = is; this.character?.setTemper(is); }

  setStatuses(ids: readonly string[]) { this.statuses = ids; if (this.hero) this.hero.statuses = ids; }
  get figure() { return this.hero; }
  get creature() { return this.character; }
  /** What the figure is doing, for the development report. */
  get pose() { return this.shot?.name ?? (this.dead || this.downedTarget ? 'fallen' : this.loco); }
  freeze(seconds: number) { this.frozen = Math.max(this.frozen, seconds); }

  /** `own`: as the figure's own file has it, before the shared blows are laid over it. */
  private clipOf(anim: OneShotAnim, deed: Deed, own = false) {
    const clip = this.hero && isHeroId(this.kind) ? deed.clip ?? clipFor(this.kind, stanceOf(this.loadout?.equipment.weapon), anim, deed.ability, deed) : isHeroId(this.kind) || own ? '' : foeClip(this.file ?? this.kind, anim, deed);
    const info = CLIPS[clip || (CAST[this.kind]?.deeds[anim as 'melee'] ?? '')]; // the robed enemies move at the heroes' own pace
    const [dur, impactAt] = info ? [info.dur, (info.hits?.[0] ?? info.dur / 2) / info.dur] : DUR[anim];
    return { clip, dur, impactAt };
  }
  /** Seconds from the start of a gesture to its contact or release. */
  leadTime(anim: OneShotAnim, deed: Deed = {}) { const c = this.clipOf(anim, deed); return c.dur * c.impactAt; }

  get busy() { return !!this.shot; }
  play(anim: OneShotAnim, speed = 1, deed: Deed = {}): AnimHandle {
    if (this.shot && !this.shot.impactDone && rank(anim) < rank(this.shot.name)) return { impact: Promise.resolve(), done: Promise.resolve() };
    if (this.shot) this.endShot();
    const { clip, dur: d, impactAt: imp } = this.clipOf(anim, deed);
    let resolveImpact!: () => void, resolveDone!: () => void;
    const impact = new Promise<void>((r) => (resolveImpact = r));
    const done = new Promise<void>((r) => (resolveDone = r));
    this.shot = { name: anim, clip, t: 0, dur: d / Math.max(0.1, speed), impactAt: imp, away: deed.away, impactDone: false, resolveImpact, resolveDone };
    if (anim === 'death') this.dead = true;
    if (anim === 'revive') { this.downedTarget = 0; }
    return { impact, done };
  }

  private endShot() {
    const s = this.shot!;
    if (!s.impactDone) s.resolveImpact();
    s.resolveDone();
    this.shot = null;
  }

  setDowned(d: boolean) { this.downedTarget = d ? 1 : 0; }

  setDead() {
    this.dead = true;
    if (this.shot) this.endShot();
    this.downed = 1;
    this.downedTarget = 1;
    const figure = this.hero ?? this.character;
    if (figure) { figure.markDead(); return; }
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o === this.ring) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial || (mat as THREE.Material).userData['deadCopy']) return;
      const c = painted(mat.clone());
      c.userData['deadCopy'] = true;
      c.color.multiplyScalar(0.45);
      c.emissiveIntensity = 0;
      m.material = c;
    });
  }

  setSelected(sel: boolean, color = 0xffc860) { this.selected = sel; if (sel) this.ringMat.color.setHex(color); this.refreshRing(); }
  setHighlight(color: number | null) { this.highlight = color; this.refreshRing(); }
  private refreshRing() {
    this.ring.visible = this.selected || this.highlight !== null;
    if (this.highlight !== null) this.ringMat.color.setHex(this.highlight);
  }

  update(dt: number, time: number) {
    this.time = time;
    if (this.frozen > 0) { this.frozen -= dt; dt *= .04; } // hit-stop
    if (this.hero || this.character) {
      if (this.hero && this.loco !== 'idle' && this.shot && (rank(this.shot.name) < 1 || this.shot.impactDone && rank(this.shot.name) < 4)) this.endShot(); // legs win over a gesture that has made its point
      const shot = this.shot;
      if (shot) {
        shot.t += dt;
        if (!shot.impactDone && shot.t >= shot.dur * shot.impactAt) {
          shot.impactDone = true;
          shot.resolveImpact();
        }
      }
      if (this.hero) this.hero.update(dt, this.loco !== 'idle', this.dead || !!this.downedTarget, shot);
      else this.character!.update(dt, shot?.name ?? (this.dead || this.downedTarget ? 'fallen' : this.loco), shot);
      if (shot && shot.t >= shot.dur) this.endShot();
      return;
    }
    const j = this.b.j;
    const target = this.loco === 'idle' ? 0 : this.loco === 'walk' ? 1 : 1.4;
    this.moving += (target - this.moving) * Math.min(1, dt * 10);
    this.phase += dt * (this.loco === 'run' ? 11 : 8.5) * this.b.gait * (this.moving > 0.05 ? 1 : 0);
    this.downed += (this.downedTarget - this.downed) * Math.min(1, dt * 5);

    const p = zero();
    // idle breathing & weight shift
    const br = Math.sin(time * 1.9 + this.seed);
    p.spX += br * 0.02 + (this.b.hunch ?? 0) * 0;
    p.shLx += br * 0.03; p.shRx += br * 0.03;
    p.shLz = 0.12; p.shRz = -0.12;
    p.elL = -0.25; p.elR = -0.35;
    p.hipsY += br * 0.004;
    p.spZ += Math.sin(time * 0.6 + this.seed) * 0.02;
    p.nY += Math.sin(time * 0.45 + this.seed * 2) * 0.12;
    if (this.b.weaponArm === 'R') { p.shRx -= 0.25; } else { p.shLx -= 0.3; p.elL -= 0.4; }
    if(this.kind==='kael'){p.shRz-=.34;p.elL-=.54;p.spY-=.18;}
    if(this.kind==='eldric'){p.elR+=.42;p.shRz-=.32;}
    if(this.kind==='sylra'){p.shLz+=.27;p.elL+=.4;}
    // contrapposto: weight on one leg, hips rolled, shoulders countering; the hips sink so both feet stay planted
    const still = (1 - Math.min(1, this.moving)) * (1 - this.downed) * (this.dead ? 0 : 1);
    if (this.b.stance && still > 0) {
      const st = this.b.stance;
      for (const k in st) p[k as keyof Pose] += st[k as keyof Pose]! * still;
      const leg = j.hips.userData['y0'] ?? j.hips.position.y;
      p.hipsY -= leg * (1 - Math.max(reach(p.thL, p.knL, p.thLz + p.hipZ), reach(p.thR, p.knR, p.thRz + p.hipZ)));
    }
    // locomotion
    const m = Math.min(1.2, this.moving);
    if (m > 0.01) {
      const s = Math.sin(this.phase), c = Math.cos(this.phase);
      p.thL += -s * 0.55 * m; p.thR += s * 0.55 * m;
      p.knL += Math.max(0, c) * 0.9 * m; p.knR += Math.max(0, -c) * 0.9 * m;
      p.shLx += s * 0.4 * m; p.shRx += -s * 0.4 * m;
      p.hipsY += (Math.abs(c) - 0.6) * 0.025 * m;
      p.spX += 0.12 * m;
      p.spY += s * 0.08 * m;
    }
    this.castLevel *= Math.pow(0.1, dt);
    // one-shot layer
    const sh = this.shot;
    if (sh) {
      sh.t += dt;
      const x = Math.min(1, sh.t / sh.dur);
      if (!sh.impactDone && x >= sh.impactAt) { sh.impactDone = true; sh.resolveImpact(); }
      const equivalent: Partial<Record<OneShotAnim,OneShotAnim>> = {
        door:'interact', lever:'interact', chest:'interact', potion:'heal', heavy:'melee', critical:'melee',
        phase:'roar', entrance:'roar', stagger:'hit', knockback:'hit',
      };
      this.applyShot(equivalent[sh.name] ?? sh.name, x, p);
      if (x >= 1) {
        const name = sh.name;
        this.endShot();
        if (name === 'death') this.downedTarget = 1;
      }
    }
    if (this.dead && (!sh || sh.name !== 'death')) {
      p.bodyRX = -1.45; p.bodyY = 0.02; p.knL = 0.4; p.knR = 0.2; p.shLz = 1.0; p.shRz = -1.1;
    }
    // apply to joints
    j.body.position.y = 0.05 + p.bodyY;
    j.body.position.x = p.bodyX + (this.dead ? 0 : this.downed * 0.32 * (baseRadius(this.kind) / 0.41));
    j.body.rotation.set(p.bodyRX, 0, p.bodyRZ + (this.dead ? 0 : this.downed * 1.48));
    j.hips.position.y = (j.hips.userData['y0'] ??= j.hips.position.y) + p.hipsY;
    j.spine.rotation.set((this.b.hunch ?? 0) + p.spX, p.spY, p.spZ);
    j.neck.rotation.set(p.nX - (this.b.hunch ?? 0) * 0.8, p.nY, 0);
    j.shL.rotation.set(p.shLx, 0, p.shLz);
    j.shR.rotation.set(p.shRx, 0, p.shRz);
    j.elL.rotation.x = p.elL;
    j.elR.rotation.x = p.elR;
    j.hips.rotation.z = p.hipZ;
    j.thL.rotation.set(p.thL, 0, p.thLz);
    j.thR.rotation.set(p.thR, 0, p.thRz);
    j.knL.rotation.x = p.knL;
    j.knR.rotation.x = p.knR;
    for (const e of this.b.extras) e(dt, time, { moving: this.moving, t: time, cast: this.castLevel });
    if (this.ring.visible) this.ringMat.opacity = 0.65 + 0.25 * Math.sin(time * 4);
  }

  private applyShot(name: OneShotAnim, x: number, p: Pose) {
    const wR = this.b.weaponArm === 'R';
    switch (name) {
      case 'melee': {
        const wind = env(x, 0, 0.32, 0.4, 0.5), strike = env(x, 0.36, 0.46, 0.6, 1);
        const arm = wR ? 'R' : 'L';
        const v = -2.3 * wind + 0.5 * strike;
        if (arm === 'R') { p.shRx += v; p.elR += -0.8 * wind; } else { p.shLx += v; p.elL += -0.8 * wind; }
        p.spY += 0.45 * wind - 0.4 * strike;
        p.spX += -0.1 * wind + 0.28 * strike;
        p.thL += -0.3 * strike; p.knR += 0.3 * strike;
        p.bodyY += 0.02 * wind;
        break;
      }
      case 'ranged': {
        const draw = env(x, 0, 0.45, 0.62, 0.95);
        p.shLx += -1.5 * draw; p.elL += 0.2 * draw;
        p.shRx += -1.45 * draw; p.elR += -1.6 * sm(0.1, 0.55, x) * (1 - sm(0.6, 0.7, x));
        p.shRz += 0.4 * draw;
        p.spY += -0.35 * draw;
        p.nY += 0.35 * draw;
        break;
      }
      case 'cast': {
        const up = env(x, 0, 0.45, 0.6, 1);
        p.shRx += -2.2 * up; p.shLx += -1.4 * up; p.elL += -0.5 * up;
        p.spX += -0.12 * up; p.nX += -0.2 * up;
        p.bodyY += 0.03 * up;
        this.castLevel = Math.max(this.castLevel, up);
        break;
      }
      case 'hit': {
        const k = env(x, 0, 0.15, 0.3, 1);
        p.spX += -0.4 * k; p.nX += -0.3 * k; p.bodyX += 0; p.shLz += 0.3 * k; p.shRz -= 0.3 * k;
        p.bodyY += -0.01 * k;
        break;
      }
      case 'block': {
        const k = env(x, 0, 0.2, 0.7, 1);
        p.shLx += -1.4 * k; p.elL += -0.8 * k; p.spX += -0.05 * k;
        p.knL += 0.3 * k; p.knR += 0.3 * k; p.thL += -0.2 * k; p.hipsY += -0.015 * k;
        break;
      }
      case 'dodge': {
        const k = env(x, 0, 0.25, 0.55, 1);
        p.bodyX += 0.12 * k; p.spZ += 0.35 * k; p.bodyRZ += -0.1 * k;
        break;
      }
      case 'heal': {
        const k = env(x, 0, 0.35, 0.7, 1);
        p.shLx += -2.6 * k; p.elL += 0.2 * k; p.nX += -0.3 * k; p.spX += -0.1 * k;
        this.castLevel = Math.max(this.castLevel, k);
        break;
      }
      case 'interact': {
        const k = env(x, 0, 0.35, 0.65, 1);
        p.spX += 0.5 * k; p.shRx += -1.2 * k; p.elR += -0.3 * k; p.knL += 0.5 * k; p.knR += 0.5 * k; p.thL += -0.4 * k; p.thR += -0.4 * k; p.hipsY += -0.03 * k;
        break;
      }
      case 'death': {
        const k = sm(0, 0.75, x);
        const buckle = env(x, 0, 0.3, 0.6, 0.8);
        p.knL += 1.2 * buckle; p.knR += 1.2 * buckle; p.hipsY += -0.06 * buckle;
        p.bodyRX += -1.45 * sm(0.25, 0.9, x) ** 1.4;
        p.bodyY += 0.02 * k;
        p.shLz += 1.0 * k; p.shRz -= 1.1 * k; p.nX += -0.5 * k;
        break;
      }
      case 'revive': {
        const k = sm(0, 0.8, x);
        p.knL += 0.8 * (1 - k); p.knR += 0.8 * (1 - k);
        p.shLx += -1 * env(x, 0.6, 0.8, 0.85, 1);
        break;
      }
      case 'victory': {
        const k = env(x, 0, 0.25, 0.8, 1);
        if (this.b.weaponArm === 'R') { p.shRx += -2.9 * k; p.elR += 0.3 * k; } else { p.shLx += -2.9 * k; }
        p.nX += -0.25 * k; p.bodyY += 0.06 * env(x, 0, 0.15, 0.2, 0.4);
        break;
      }
      case 'select': {
        p.bodyY += 0.08 * Math.sin(Math.PI * x) * (1 - x * 0.3);
        p.nY += 0.3 * Math.sin(Math.PI * x);
        break;
      }
      case 'roar': {
        const k = env(x, 0, 0.25, 0.75, 1);
        p.shLz += 1.3 * k; p.shRz -= 1.3 * k; p.shLx += -0.6 * k; p.shRx += -0.6 * k;
        p.nX += -0.6 * k; p.spX += -0.25 * k; p.bodyY += 0.02 * k;
        this.castLevel = Math.max(this.castLevel, k);
        break;
      }
    }
    void wR;
  }

  private releaseClassic() {
    this.b.dispose?.();
    this.classicGear?.dispose();
    this.classicGear=undefined;
    this.b.j.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.Material).userData?.['deadCopy']) (m.material as THREE.Material).dispose();
      if (m.isMesh && m.userData['baked']) m.geometry.dispose();
    });
  }

  dispose() {
    this.disposed = true;
    if (this.shot) this.endShot();
    if (this.hero) this.hero.dispose();
    else if (this.character) this.character.dispose();
    else this.releaseClassic();
    this.ringMat.dispose();
    this.root.removeFromParent();
  }
}

export const createMiniature: CreateMiniature = (kind, opts = {}) => {
  const m = new MiniatureImpl(kind, opts.quality ?? 'medium', opts.file);
  m.root.userData['characterReady'] = opts.version==='classic' ? Promise.resolve(false) : m.attachCharacter();
  return m;
};
