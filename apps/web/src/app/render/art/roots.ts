/**
 * Living wood: the bark, the root geometry and the see-through the forest maps share (the root bridge of El Barranco, its giant
 * roots and trees, the chamber of El Corazón de Savia). A root is a tube along a spline with ridges, knots and a flattened,
 * wandering section; each vertex remembers the centre of its section and how far along the root it is, so the same mesh can
 * grow out of the ground, twist and breathe in the vertex shader (`RootUniforms`).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { withHeightFog } from './outdoors';
import { cached, fbm, mix, paint, type RGB, type TextureSet } from './textures';

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Repeatable random numbers for one piece of art. */
export function rng(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export interface RootShape {
  /** Radius at the start and at the tip. */
  r0: number; r1: number; seed: number;
  /** Radial sides and segments per world unit. */
  sides?: number; density?: number;
  /** Depth of the bark's ridges, as a share of the radius. */
  ridge?: number;
  /** When this root starts and ends its growth, 0–1 of the whole piece's. */
  from?: number; to?: number;
}

/** A tube along `pts`: position, normal, uv, `aSpine` (centre of its section), `aGrow` (when it is reached, 0–1). */
export function rootTube(pts: THREE.Vector3[], o: RootShape): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = curve.getLength();
  const seg = Math.max(4, Math.round(len * (o.density ?? 7))), sides = o.sides ?? 10, ridge = o.ridge ?? 0.16;
  const frames = curve.computeFrenetFrames(seg, false), rand = rng(o.seed);
  const ph = Array.from({ length: 6 }, () => rand() * 6.283), lobes = 3 + Math.floor(rand() * 3), twist = (rand() - 0.5) * 1.6;
  const pos: number[] = [], uv: number[] = [], spine: number[] = [], grow: number[] = [], idx: number[] = [];
  const skin = Math.max(o.r0, o.r1) > 0.15 ? 1.05 : 0.55; // a trunk's bark is coarser than a rootlet's
  const from = o.from ?? 0, to = o.to ?? 1, wrap = Math.max(1, Math.round(((o.r0 + o.r1) / 2) * 6.283 / skin)), p = V(0, 0, 0), q = V(0, 0, 0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, s = t * len;
    curve.getPointAt(t, p);
    const n = frames.normals[i]!, b = frames.binormals[i]!;
    const swell = 1 + (fbm(s * 1.7 + o.seed, o.seed * 0.37, 256, 5, 2) - 0.5) * 0.55;
    const r = THREE.MathUtils.lerp(o.r0, o.r1, Math.pow(t, 0.8)) * swell;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, w = a + twist * s * 0.5;
      const bark = Math.abs(Math.sin(w * lobes * 0.5 + ph[0]! + Math.sin(s * 1.3 + ph[1]!) * 0.6)) * 0.62 + Math.abs(Math.sin(w * (lobes + 2) + ph[2]! + s * 0.7)) * 0.38;
      const rr = r * (1 - ridge + ridge * 1.9 * bark) * (1 + 0.12 * Math.sin(2 * a + ph[3]!));
      q.copy(p).addScaledVector(n, Math.cos(a) * rr).addScaledVector(b, Math.sin(a) * rr);
      pos.push(q.x, q.y, q.z); spine.push(p.x, p.y, p.z); uv.push((j / sides) * wrap, s / (skin * 2)); grow.push(from + (to - from) * t);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * row + j, b = a + row; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  // closed tip
  const tip = pos.length / 3; pos.push(p.x, p.y, p.z); spine.push(p.x, p.y, p.z); uv.push(0, len / (skin * 2)); grow.push(to);
  for (let j = 0; j < sides; j++) idx.push(seg * row + j, seg * row + j + 1, tip);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSpine', new THREE.Float32BufferAttribute(spine, 3));
  g.setAttribute('aGrow', new THREE.Float32BufferAttribute(grow, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the seam's two columns share one normal
  const nor = g.getAttribute('normal') as THREE.BufferAttribute, na = V(0, 0, 0), nb = V(0, 0, 0);
  for (let i = 0; i <= seg; i++) { const a = i * row, b = a + sides; na.fromBufferAttribute(nor, a).add(nb.fromBufferAttribute(nor, b)).normalize(); nor.setXYZ(a, na.x, na.y, na.z); nor.setXYZ(b, na.x, na.y, na.z); }
  return g;
}

export function merged(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list)!;
  list.forEach((x) => x.dispose());
  return g;
}

/** Fissured bark with lichen; tileable, one repeat about half a metre round and one along. */
export function barkTextures(): TextureSet {
  return cached('bark', () => {
    const S = 512, dark: RGB = [50, 42, 35], mid: RGB = [103, 91, 77], pale: RGB = [160, 148, 128], lichen: RGB = [126, 134, 108];
    return paint(S, (x, y) => {
      const u = x / S, v = y / S;
      // the noise only repeats every `period`, and these are squeezed along v: the first stretch fades in from past the end
      const wrapV = (f: (k: number) => number) => v < 0.18 ? THREE.MathUtils.lerp(f(v + 1), f(v), THREE.MathUtils.smoothstep(v, 0, 0.18)) : f(v);
      const warp = (fbm(u * 5, v * 5, 5, 71, 3) - 0.5) * 0.34;
      const plates = Math.abs(wrapV((k) => fbm(u * 9 + warp * 9, k * 2, 9, 23, 3)) - 0.5) * 2; // long vertical fissures: 0 in the crack
      const cross = Math.abs(wrapV((k) => fbm(u * 6 + warp * 3, k * 9, 6, 47, 2)) - 0.5) * 2;
      const fine = wrapV((k) => fbm(u * 40, k * 14, 40, 5, 3));
      const crack = Math.min(1, plates * 4.2) * (0.62 + 0.38 * Math.min(1, cross * 5));
      let c = mix(dark, mid, crack);
      c = mix(c, pale, Math.max(0, fine - 0.46) * crack * 1.7);
      const l = fbm(u * 7, v * 7, 7, 91, 4);
      if (l > 0.6) c = mix(c, lichen, Math.min(0.7, (l - 0.6) * 5) * crack);
      return { c, h: crack * 0.75 + fine * 0.25, r: 0.95 - (1 - crack) * 0.25 };
    }, 7, true);
  });
}

// ---------------------------------------------------------------- see-through
/** What stands between the eye and the figures on view is eaten away. Set by the board each frame. */
export const xray = {
  /** Size of the board in cells; 0 leaves everything standing. Whatever outside it would cover one of its cells is eaten too. */
  board: { value: new THREE.Vector2() },
  eye: { value: V(0, 100, 0) },
  /** World points to keep in sight; w is the clear radius around the line of sight, 0 = unused. */
  spots: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
};

export interface RootUniforms { grow: { value: number }; time: { value: number }; pulse: { value: number }; glow: { value: THREE.Color }; hurt: { value: number } }
export const rootUniforms = (glow = 0x000000): RootUniforms => ({ grow: { value: 1 }, time: { value: 0 }, pulse: { value: 0 }, glow: { value: new THREE.Color(glow) }, hurt: { value: 0 } });

export interface ForestOptions {
  /** Moss on what faces the sky, 0–1. */
  moss?: number;
  /** Growing, breathing roots (the geometry must come from rootTube). */
  living?: RootUniforms;
  /** Draws the board's cells on what faces up: 1 on, 0 off. */
  grid?: { value: number };
  /** Darken undersides. */
  round?: boolean;
  /** Melts when it hides the figures on view. */
  xray?: boolean;
  /** Walls of a closed room: on the eye's side of the board they are cut down to stumps. Needs `xray`. */
  wall?: boolean;
  /** Damp: darker and glossier the lower it hangs below this height. */
  wetBelow?: number;
}

/** Patches a lit material with what the forest needs. Every material of the forest maps goes through here. */
export function forestMaterial<T extends THREE.MeshStandardMaterial>(m: T, o: ForestOptions): T {
  const live = o.living;
  const own = m.onBeforeCompile, ownKey = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    if (o.xray) Object.assign(sh.uniforms, { xEye: xray.eye, xSpots: xray.spots, xBoard: xray.board });
    if (live) Object.assign(sh.uniforms, { rGrow: live.grow, rTime: live.time, rPulse: live.pulse, rGlow: live.glow, rHurt: live.hurt });
    sh.uniforms['fMoss'] = { value: o.moss ?? 0 };
    if (o.grid) sh.uniforms['fGrid'] = o.grid;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vFw; varying vec3 vFn; ${live ? 'attribute vec3 aSpine; attribute float aGrow; varying float vGrow; uniform float rGrow, rTime, rPulse, rHurt;' : ''}`)
      .replace('#include <begin_vertex>', live ? `
        // reached: 0 where the growing tip has not arrived, 1 once the root has its full girth there
        float reach = clamp((rGrow * 1.35 - aGrow) / 0.35, 0.0, 1.0); reach = reach * reach * (3.0 - 2.0 * reach);
        float beat = sin(rTime * 2.1 - aGrow * 9.0) * 0.5 + 0.5;
        vec3 off = (position - aSpine) * reach * (1.0 + rPulse * 0.16 * beat * beat);
        float turn = (1.0 - rGrow) * (3.0 + aGrow * 4.0) ; float ct = cos(turn), st = sin(turn); // it screws itself out of the ground
        vec3 sp = aSpine; sp.xz = mat2(ct, -st, st, ct) * sp.xz; off.xz = mat2(ct, -st, st, ct) * off.xz;
        sp.y -= (1.0 - reach) * 0.5;
        sp.xz += rHurt * 0.05 * vec2(sin(rTime * 61.0 + aGrow * 20.0), cos(rTime * 53.0));
        vec3 transformed = sp + off; vGrow = aGrow;` : '#include <begin_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fw = vec4(transformed, 1.0); vec3 fn = objectNormal;
        #ifdef USE_INSTANCING
          fw = instanceMatrix * fw; fn = mat3(instanceMatrix) * fn;
        #endif
        vFw = (modelMatrix * fw).xyz; vFn = normalize(mat3(modelMatrix) * fn);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFw; varying vec3 vFn; uniform float fMoss; ${o.grid ? 'uniform float fGrid;' : ''} ${live ? 'varying float vGrow; uniform float rTime, rPulse, rHurt; uniform vec3 rGlow;' : ''}
      float fh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float fnz(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ${o.xray ? `uniform vec3 xEye; uniform vec4 xSpots[6]; uniform vec2 xBoard;
      float inBoard(vec2 p, float soft) { vec2 e = min(p - 1.0, xBoard - 1.0 - p); return smoothstep(-soft, soft * 0.4, min(e.x, e.y)); }
      float xHide() { float h = 1.0 - smoothstep(1.5, 4.5, length(vFw - xEye));
        if (xBoard.x > 0.0 && vFw.y > 0.35 && xEye.y > vFw.y) { vec2 g = xEye.xz + (vFw.xz - xEye.xz) * xEye.y / (xEye.y - vFw.y); // the ground it covers
          h = max(h, inBoard(g, 1.1) * (1.0 - inBoard(vFw.xz, 0.3)) * smoothstep(0.35, 0.8, vFw.y)); }
        ${o.wall ? `if (xBoard.x > 0.0) { vec2 o = vFw.xz - clamp(vFw.xz, vec2(1.0), xBoard - 1.0); // how it leans with height does not count: only which side it stands on
          h = max(h, smoothstep(-0.4, -0.1, dot(o / max(length(o), 0.01), normalize(xEye.xz - xBoard * 0.5))) * smoothstep(0.5, 1.5, vFw.y)); }` : ''}
        for (int i = 0; i < 6; i++) { vec4 s = xSpots[i]; if (s.w <= 0.0) continue;
          vec3 d = s.xyz - xEye; float L = length(d); d /= L; vec3 r = vFw - xEye; float a = dot(r, d);
          if (a > L - 0.75) continue;
          h = max(h, (1.0 - smoothstep(s.w * 0.62, s.w, length(r - d * a))) * smoothstep(L - 0.75, L - 1.6, a)); }
        return h; }` : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${o.xray ? 'if (xHide() > 0.12 + 0.8 * (fnz(vFw * 7.0) * 0.7 + fnz(vFw * 19.0) * 0.3)) discard; // eaten away like leaves, no screen-door' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float mossy = fMoss * smoothstep(0.05, 0.75, normalize(vFn).y + (fnz(vFw * 2.3) - 0.5) * 1.1) * smoothstep(0.25, 0.6, fnz(vFw * 1.1 + 7.0));
        vec3 mossCol = mix(vec3(0.028, 0.045, 0.013), vec3(0.12, 0.16, 0.035), fnz(vFw * 26.0) * 0.65 + fnz(vFw * 5.0) * 0.35);
        ${o.round ? 'diffuseColor.rgb *= mix(0.16, 1.08, smoothstep(-0.55, 0.6, normalize(vFn).y)); // each strand dark underneath, so a braid reads as strands' : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossy * 0.9); roughnessFactor = mix(roughnessFactor, 1.0, mossy);
        ${o.grid ? 'vec2 gc = abs(fract(vFw.xz - 0.5) - 0.5) / max(fwidth(vFw.xz), vec2(0.004)); diffuseColor.rgb *= 1.0 - 0.6 * fGrid * (1.0 - smoothstep(0.7, 2.0, min(gc.x, gc.y))) * smoothstep(0.1, 0.5, normalize(vFn).y) * smoothstep(-0.35, -0.1, vFw.y);' : ''}
        ${o.wetBelow !== undefined ? `float damp = smoothstep(${o.wetBelow.toFixed(2)}, ${(o.wetBelow - 3).toFixed(2)}, vFw.y); diffuseColor.rgb *= 1.0 - damp * 0.45; roughnessFactor = mix(roughnessFactor, 0.45, damp);` : ''}`)
      .replace('#include <emissivemap_fragment>', live ? `#include <emissivemap_fragment>
        // sap runs in the bark's fissures and beats along the root
        float sap = (1.0 - smoothstep(0.016, 0.03, diffuseColor.g)) * smoothstep(-0.1, 0.4, normalize(vFn).y) * (1.0 - mossy) * smoothstep(0.5, 0.72, fnz(vFw * 2.1 + 3.0)) * 3.2;
        float wave = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(rTime * 2.1 - vGrow * 9.0), 3.0);
        totalEmissiveRadiance += rGlow * sap * wave + rGlow * rHurt * 0.5;` : '#include <emissivemap_fragment>');
  };
  m.customProgramCacheKey = () => `forest${o.xray ? 'x' : ''}${o.wall ? 'w' : ''}${o.round ? 'r' : ''}${o.grid ? 'g' : ''}${live ? 'l' : ''}${o.wetBelow ?? ''}|${ownKey}`;
  return withHeightFog(m);
}

export function barkMaterial(o: ForestOptions & { tint?: number }): THREE.MeshStandardMaterial {
  const t = barkTextures();
  return forestMaterial(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: t.roughnessMap, roughness: 1, color: o.tint ?? 0xffffff }), { round: true, ...o });
}
/** A vein of sap in the open: light that runs along the root, from its start to its tip. */
export function sapMaterial(live: RootUniforms, xray = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x07140f, roughness: 0.25 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += rGlow * (0.16 + 0.5 * pow(0.5 + 0.5 * sin(vGrow * 15.0 - rTime * 2.6), 4.0));'); };
  m.customProgramCacheKey = () => 'sap';
  return forestMaterial(m, { living: live, xray });
}
/** A growing root needs its own depth pass, or its shadow would show it full grown. */
export function livingDepth(live: RootUniforms): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { rGrow: live.grow });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSpine; attribute float aGrow; uniform float rGrow;')
      .replace('#include <begin_vertex>', `float reach = clamp((rGrow * 1.35 - aGrow) / 0.35, 0.0, 1.0); reach = reach * reach * (3.0 - 2.0 * reach);
        vec3 transformed = aSpine + (position - aSpine) * reach; transformed.y -= (1.0 - reach) * 0.5;`);
  };
  return m;
}
