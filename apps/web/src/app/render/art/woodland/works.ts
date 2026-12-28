/**
 * What a woodland map has modelled whole for itself (art/scripts/cruce): Caladen's houses, its bridge and barbican, the fires, their
 * smoke and the light they throw on everything round them. It stands only while the map still is the plan it was cut from (World Creator).
 */
import { gateLeaf, type GateLeaf, type GateState } from './gate';
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import type { Prop } from '../contracts';
import { withHeightFog } from '../outdoors';
import { threeSides } from '../sculpted';
import { gltfLoader } from '../set-pieces';
import { plain } from './kit';
import { FIRELIGHT, HEARTHS, HEAT, NOISE, air } from './living';
import VILLAGE from './caladen-1.json';
import BRIDGE from './caladen-2.json';

/** Cut about the origin, its floor at 0, light and all. `at`: x, z, turn (clockwise from above); it stands on the ground at its middle, follows it (`lay`) or keeps a height (`y`). */
interface Mould { at: number[][]; lay?: number; y?: number; fires: number[][]; smoke: number[][]; glow: number[][] }
interface Work { /** Its models. */ parts: string[]; rows: string[]; /** Cells under a roof. */ houses: number[][]; /** x, y, z, size */ fires: number[][]; smoke: number[][]; /** x, y, z, power: the fires as light. */ glow: number[][]; /** Fires that burn on the ground: y over it. */ ground?: number[][]; /** Where the pieces that stand on it stand. */ stand?: number[][]; /** Picture of the ground's own light (bake.py). */ light?: string; /** Pieces cut once and set down many times. */ moulds?: Record<string, Mould>; /** Ground made level for them: first and last cell, level. */ lots?: number[][]; /** How much its low stone is overgrown, from 0. */ damp?: number }
const WORKS: Record<string, Work> = { cruce_1: VILLAGE, cruce_2: BRIDGE };
export function workOf(map: GameMap): Work | null {
  const w = WORKS[map.def.id];
  return w && w.rows.join() === map.def.rows.join() ? w : null;
}

export const lightOf = (w: Work | null) => (w?.light ? picture(w.light, false) : null);

const pictures = new Map<string, THREE.Texture>();
function picture(path: string, srgb: boolean) {
  let t = pictures.get(path);
  if (!t) {
    pictures.set(path, t = new THREE.TextureLoader().load(`/assets/textures/${path}.webp`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; t.premultiplyAlpha = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  }
  return t;
}
/** Where its picture lies, cells to one repeat (0: along the grain of each piece), brightness and relief. */
const STUFF: Record<string, { at: string; ends?: readonly [string, string]; size: number; gain: number; bump: number }> = {
  iron: { at: 'caldera/iron', size: 1.3, gain: 1.9, bump: 1 },
  crag: { at: 'caladen/stone', size: 3.6, gain: 0.95, bump: 1.7 }, cloth: { at: 'castle/cloth', ends: ['color', 'normal'], size: 0.9, gain: 0.34, bump: 1.2 },
  // scans (art/scripts/cruce/scans.py), each piece with its own stretch of them
  blocks: { at: 'caladen/blocks', size: 0, gain: 1, bump: 1.2 }, rubble: { at: 'caladen/rubble', size: 0, gain: 1.1, bump: 0.95 }, broken: { at: 'caladen/broken', size: 0, gain: 1, bump: 1.1 }, stone: { at: 'caladen/stone', size: 0, gain: 1.05, bump: 1.3 }, slab: { at: 'caladen/stone', size: 0, gain: 1.05, bump: 1.6 }, plaster: { at: 'caladen/plaster', size: 0, gain: 0.8, bump: 1.1 },
  tiles: { at: 'caladen/tiles', size: 0, gain: 1.1, bump: 1.4 }, flags: { at: 'caladen/flags', size: 0, gain: 1.3, bump: 1.3 }, wood: { at: 'caladen/wood', size: 0, gain: 1.5, bump: 1.3 }, deck: { at: 'caladen/wood', size: 0, gain: 1.15, bump: 1.4 }, straw: { at: 'caladen/straw', size: 0, gain: 1.15, bump: 1.3 }, hide: { at: 'caladen/hide', size: 0, gain: 1, bump: 1.2 },
};
/** How far each side's wall over its parapet has gone from sight: none, north, east, south, west. */
const sides = { value: [0, 0, 0, 0, 0] };

const HEAD = `varying vec3 vSk; uniform vec3 aEye; uniform vec4 aSpots[16]; uniform sampler2D aTint; uniform vec2 aSize; ${NOISE}`;
/**
 * What is in front, drawn first and without paint: walls that go down for the eye are cut here, and the paint, which is dear,
 * then falls only on what is left in sight (EqualDepth) and never on the houses behind.
 */
function veil(side: THREE.Side): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, side });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { aEye: air.eye, aSpots: air.spots, aTint: air.tint, aSize: air.size, wkSides: sides });
    sh.vertexShader = 'invariant gl_Position; attribute vec3 _fold; varying vec3 vSk; varying float vSide;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk = (modelMatrix * vec4(position, 1.)).xyz; vSide = _fold.z > 0. ? _fold.x : 0.;');
    sh.fragmentShader = `${HEAD} varying float vSide; uniform float wkSides[5];\n` + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float hide = 0.; for (int i = 1; i < 5; i++) if (abs(vSide - float(i)) < .5) hide = wkSides[i];
          for (int i = 0; i < 16; i++) { vec4 s = aSpots[i]; if (s.w <= 0.) break; if (vSk.y < s.y + .5) continue; vec3 d = s.xyz - aEye; float L = length(d); d /= L; vec3 r = vSk - aEye; float a = dot(r, d); if (i == 0) s.w = min(s.w, 1.2);
            hide = max(hide, (1. - smoothstep(s.w * .7, s.w * 1.15, length(r - d * a))) * smoothstep(L - .35, L - 1., a)); }
          vec3 ray = vSk - aEye; if (ray.y < -.05) { vec3 g = vSk; float h = 1.; for (int i = 0; i < 3; i++) { g = aEye + ray * ((h - aEye.y) / ray.y); h = texture2D(aTint, clamp(g.xz / aSize, 0., 1.)).b * 8. - 2.; }
            hide = max(hide, .97 * smoothstep(.2, .75, texture2D(aTint, clamp(g.xz / aSize, 0., 1.)).g) * smoothstep(1.1, 1.8, vSk.y - h)); } // what stands over a cell a hero is choosing
          if (hide > .02 && hide > .04 + .92 * (wn(vSk * 7.) * .6 + wn(vSk * 19.) * .4)) discard; }`);
  };
  m.customProgramCacheKey = () => 'work-veil';
  return m;
}

const STONE = /crag|slab|blocks|rubble|broken|stone|plaster|tiles|flags/, MOSSY = /crag|slab|blocks|rubble|broken|stone/, TROD = /slab|flags|deck/;
/** `lit`: the fires' light came with the model, shadows and all (art/scripts/cruce/bake.py). */
function stuff(slot: string, grid: { value: number }, lit: boolean, damp: number): THREE.MeshStandardMaterial {
  const s = STUFF[slot], m = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1).multiplyScalar(2 * (s?.gain ?? 0.3)), roughness: 0.92, side: /straw|wood|cloth|deck/.test(slot) ? THREE.DoubleSide : THREE.FrontSide, depthFunc: THREE.EqualDepth, depthWrite: false });
  if (s) { m.map = picture(`${s.at}-${s.ends?.[0] ?? 'c'}`, true); m.normalMap = picture(`${s.at}-${s.ends?.[1] ?? 'n'}`, false); }
  if (slot === 'glow') { m.color.setRGB(0, 0, 0); m.emissive.setRGB(2.6, 1.25, 0.42); } // a lit window
  const grain = s?.size === 0, burns = /straw|wood|cloth|deck/.test(slot), mossy = MOSSY.test(slot), lichen = { value: mossy ? picture('caladen/lichen-c', true) : null };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { aTime: air.time, aEye: air.eye, aSpots: air.spots, aTint: air.tint, aSize: air.size, aGlow: air.glow, aHouses: air.houses, aHeat: air.heat, uGrid: grid, ...(mossy && { uLichen: lichen }) });
    sh.vertexShader = `invariant gl_Position; varying vec3 vSk; varying vec3 vSkN; varying float vHeat; ${HEAT}${lit ? ' attribute vec4 _glow; varying vec4 vGlow;' : ''}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvSk = (modelMatrix * vec4(position, 1.)).xyz; vSkN = mat3(modelMatrix) * normal; vHeat = heat(vSk.xz).x;${lit ? ' float gs = _glow.w * _glow.w * 12. * vHeat; vGlow = vec4((_glow.xyz * 2. - 1.) * gs, gs);' : ''}`);
    sh.fragmentShader = `${HEAD} varying vec3 vSkN; varying float vHeat; uniform float aTime; uniform float uGrid;${mossy ? ' uniform sampler2D uLichen;' : ''}${lit ? ' varying vec4 vGlow;' : FIRELIGHT}\n` + sh.fragmentShader
      .replace('#include <map_fragment>', !s ? 'vec4 skR = vec4(.5, .5, .9, 1.);' : grain ? 'vec4 skC = texture2D(map, vMapUv), skR = texture2D(normalMap, vMapUv); diffuseColor.rgb *= skC.rgb;' : threeSides(s.size, false))
      .replace('#include <color_fragment>', `diffuseColor.rgb *= clamp(vColor.rgb, 0., 1.); // on the edge of a sliver what comes from its corners runs past them
        float burnt = vColor.a > .02 ? smoothstep(.25, .85, vColor.a + (wn(vSk * 3.1) - .5) * .45) : 0.; diffuseColor.rgb = mix(diffuseColor.rgb, ${STONE.test(slot) ? 'diffuseColor.rgb * vec3(.20, .165, .15)' : 'vec3(.012, .0105, .010) + diffuseColor.rgb * .10'}, burnt * ${slot !== 'plaster' && STONE.test(slot) ? '.75' : '.93'});${mossy ? `
        { vec3 an = abs(normalize(vSkN)), nn = normalize(vSkN); float up = nn.y, wet = smoothstep(6.8, 1.5, vSk.y) * ${damp.toFixed(2)}, big = wn(vSk * .8) * .55 + wn(vSk * 2.3 + 7.) * .3 + wn(vSk * 7.1) * .15; // lichen where it is dry, moss on what faces the sky and near the water, dark runs down the walls
          vec2 q = an.y > .6 ? vSk.xz : an.x > an.z ? vSk.zy : vSk.xy; vec3 li = texture2D(uLichen, q / 2.4).rgb; float g = li.g - li.b * 1.05;
          float m = smoothstep(.50, .74, big + .20 * smoothstep(.25, .9, up) + .17 * wet - .16 * smoothstep(.2, .0, up) * (1. - wet) + g * 1.4 - .10) * ${slot === 'slab' ? '.45' : slot === 'crag' ? '.85' : '.80'};
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(li, vec3(.3, .6, .1))), li, .72) * mix(vec3(1.05, 1., .9), vec3(.62, .66, .42), clamp(up * .5 + wet * .8, 0., 1.)), m * (1. - burnt));
          float run = smoothstep(.52, .80, wn(vec3(vSk.x * 3.4, vSk.y * .22, vSk.z * 3.4)) * .7 + wn(vec3(vSk.x * 9., vSk.y * .5, vSk.z * 9.)) * .3) * (1. - smoothstep(.2, .6, abs(up))); diffuseColor.rgb *= 1. - .42 * run; }` : ''}${TROD.test(slot) ? `
        { vec2 g = abs(fract(vSk.xz - .5) - .5) / max(fwidth(vSk.xz), vec2(.004)); diffuseColor.rgb *= 1. - (1. - smoothstep(.5, 1.7, min(g.x, g.y))) * uGrid * (${slot === 'deck' ? '.42' : '.30'} + .4 * texture2D(aTint, clamp(vSk.xz / aSize, 0., 1.)).g); } // the cells, worn into the flags` : slot === 'cloth' ? 'diffuseColor.rgb *= mix(vec3(.34, .32, .30), vec3(1.06), smoothstep(.26, .62, wn(vSk * 1.9) * .55 + wn(vSk * 5.3 + 3.) * .3 + wn(vSk * 17.) * .15)); // rain, smoke and mud' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(skR.b, ${slot === 'hide' ? '.78' : '.3'}, 1.);`)
      .replace('#include <normal_fragment_maps>', !s ? '' : grain
        ? `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 d0 = dFdx(vMapUv), d1 = dFdy(vMapUv); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * d0.x + b * d1.x, B = a * d0.y + b * d1.y; float k = max(dot(T, T), dot(B, B)); k = k == 0. ? 0. : inversesqrt(k); normal = normalize(normal + (T * (skR.r - .5) + B * (skR.g - .5)) * k * ${(2 * s.bump).toFixed(2)}); }`
        : `normal = normalize((viewMatrix * vec4(normalize(skN + skBend * ${(2 * s.bump).toFixed(2)}), 0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', slot === 'glow' ? 'totalEmissiveRadiance *= vColor.rgb * 2. * (.86 + .14 * wn(vec3(floor(vSk.xz), aTime * 1.4)));' : burns ? `if (vColor.a > .42) { // charred wood is split into scales, and the fire is still in the splits
          float hot = ${slot === 'deck' ? '.3' : slot === 'straw' ? '.35' : '.8'} * smoothstep(.80, 1.12, vColor.a + (wn(vSk * 1.1 + 4.) - .5) * .75), ridge = min(abs(wn(vSk * 8.) - .5), abs(wn(vSk * 8. + 31.) - .5)) + wn(vSk * 30.) * .06, live = .45 + .55 * wn(vec3(vSk.xz * 1.3, vSk.y * 1.3 - aTime * .55));
          totalEmissiveRadiance += vec3(1.5, .27, .03) * hot * smoothstep(.040, .008, ridge) * live * live * 1.1 * vHeat; }` : '')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= skR.a; reflectedLight.directDiffuse *= mix(.55, 1., skR.a); reflectedLight.directSpecular *= .35;`)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * ${lit ? 'clamp(dot((vec4(normal, 0.) * viewMatrix).xyz, vGlow.xyz) * .8 + .2 * vGlow.w, 0., 12.) * (.86 + .20 * wn(vec3(vSk.xz * .22, aTime * 2.6))) * vec3(.55, .198, .0495)' : 'firelight(vSk, (vec4(normal, 0.) * viewMatrix).xyz)'} * mix(.6, 1., skR.a);
        outgoingLight *= texture2D(aTint, clamp(vSk.xz / aSize, 0., 1.)).r;\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `work-${slot}${lit}${damp}`;
  return withHeightFog(m);
}

/** Quads of the same card, told apart by what each carries. */
function cards(rows: number[][], sizes: Record<string, number>, card: THREE.BufferGeometry) {
  const g = new THREE.InstancedBufferGeometry(); g.index = card.index; g.setAttribute('position', card.getAttribute('position')); g.setAttribute('uv', card.getAttribute('uv')); g.instanceCount = rows.length;
  let from = 0;
  for (const [name, n] of Object.entries(sizes)) { g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(from, from + n))), n)); from += n; }
  return g;
}
const FLAT = `float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
  float f4(vec2 p) { return n(p) * .5 + n(p * 2.03 + 7.) * .26 + n(p * 4.1 + 3.) * .15 + n(p * 8.3) * .09; }`;
const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

/** Tongues of fire, sparks and smoke of every blaze in three draw calls. */
export function blaze(fires: readonly number[][], smoke: readonly number[][], rich: number) {
  const group = new THREE.Group(), t = air.time, own: { dispose(): void }[] = [], r = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const add = (rows: number[][], sizes: Record<string, number>, card: THREE.BufferGeometry, m: THREE.ShaderMaterial, order: number, name: string) => { const g = cards(rows, sizes, card), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.raycast = () => {}; mesh.name = name; group.add(mesh); own.push(g, m, card); };
  const tongues: number[][] = [], per = rich ? 5 : 3;
  fires.forEach(([x, y, z, s], k) => { for (let i = 0; i < per; i++) { const a = r(k * 7 + i) * 6.283, d = i ? 0.34 * s! * Math.sqrt(r(k * 3 + i * 5)) : 0, q = i ? 0.35 + r(k + i * 9) * 0.6 : 0.7 + r(k * 3.7) * 0.6; tongues.push([x! + Math.cos(a) * d * 1.5, y!, z! + Math.sin(a) * d, s! * q, r(k * 11 + i * 3) * 40]); } });
  add(tongues, { at: 4, seed: 1 }, new THREE.PlaneGeometry(1.5, 2.3).translate(0, 0.98, 0), new THREE.ShaderMaterial({
    ...over, uniforms: { t, aHouses: air.houses, aHeat: air.heat },
    vertexShader: `attribute vec4 at; attribute float seed; varying vec2 vUv; varying float vS; ${HEAT} void main() { vUv = uv; vS = seed; float size = at.w * heat(at.xz).x; vec4 c = viewMatrix * vec4(at.xyz, 1.);
      vec3 up = normalize(mix((viewMatrix * vec4(0., 1., 0., 0.)).xyz, vec3(0., 1., 0.), .4)), side = normalize(cross(up, vec3(0., 0., 1.))); gl_Position = projectionMatrix * vec4(c.xyz + (side * position.x + up * position.y) * size + vec3(0., 0., .15 * size), 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vS; uniform float t; ${FLAT}
      void main() { float y = vUv.y, x = (vUv.x - .5) * 1.5; vec2 q = vec2(x * 1.6 + vS, y * 1.7 - t * 1.25 + vS * .7);
        vec2 w = vec2(f4(q * 1.1 + 3.), f4(q * 1.1 + vec2(9., t * .3))) - .5; x += w.x * .95 * smoothstep(.02, .7, y); float yy = y + w.y * .22;
        float lick = f4(vec2(x * 4.2 + vS, yy * 2.3 - t * 2.2)), wide = .33 * pow(max(0., 1. - yy), .62) * smoothstep(-.02, .13, y) * (.75 + .5 * n(vec2(t * 1.7 + vS, 1.)));
        float body = 1. - abs(x) / max(wide, .001), v = body * .95 + (lick - .5) * (1.1 + 1.9 * yy) - yy * .42; // it tears into tongues as it climbs
        float a = smoothstep(.0, .22, v) * smoothstep(1., .82, y) * smoothstep(0., .03, y) * smoothstep(.75, .55, abs(vUv.x - .5) * 1.5); if (a < .004) discard;
        float hot = smoothstep(.05, .95, v + (1. - yy) * .18);
        vec3 c = mix(vec3(.55, .022, .006), vec3(1.10, .155, .022), smoothstep(.0, .45, hot)); c = mix(c, vec3(1.35, .46, .09), smoothstep(.42, .84, hot)); c = mix(c, vec3(1.6, 1.0, .42), smoothstep(.86, 1.12, hot)); c *= .8 + .4 * lick;
        gl_FragColor = vec4(c * a * .8, a * .8); }`,
  }), 6, 'blaze');
  const puffs: number[][] = [], P = rich > 1 ? 13 : rich ? 11 : 6;
  smoke.forEach(([x, y, z, s], k) => { for (let i = 0; i < P; i++) puffs.push([x! + (r(k * 5 + i) - 0.5) * 1.8, y!, z! + (r(k + i * 7) - 0.5) * 0.5, s!, (i + r(k * 3 + i)) / P, r(k * 13 + i * 2) * 50]); });
  add(puffs, { at: 4, how: 2 }, new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    ...over, uniforms: { t, aHouses: air.houses, aHeat: air.heat },
    vertexShader: `attribute vec4 at; attribute vec2 how; uniform float t; varying vec2 vQ; varying float vL; varying float vS; varying vec2 vH; ${HEAT} void main() { float k = fract(t * .045 + how.x); vL = k; vS = how.y; vQ = position.xy * 2.; vH = heat(at.xz); float s = at.w * step(.02, vH.y) * mix(1.1, 5.4, pow(k, .8));
      vec3 p = at.xyz + vec3(1.2 * k * k + sin(how.y + k * 4.) * .5 * k, k * 9.5, -7.5 * k * k - .6 * k); // away from the board: up and north
      float a = how.y + k * 1.1; vec4 v = viewMatrix * vec4(p, 1.); v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 vQ; varying float vL; varying float vS; varying vec2 vH; uniform float t; ${FLAT}
      void main() { float r = length(vQ), k = f4(vQ * 1.5 + vS + vL * 1.2), a = smoothstep(1., .25, r + (k - .48) * 1.25) * smoothstep(0., .07, vL) * pow(1. - vL, .9) * .80 * vH.y; if (a < .004) discard;
        vec3 c = mix(vec3(.016, .013, .012), vec3(.085, .064, .058), smoothstep(.0, .9, vL) * k * 1.6) + vec3(.16, .155, .16) * (1. - vH.x) * k + (vec3(.34, .07, .010) * exp(-vL * 15.) * (.4 + k) + vec3(.10, .042, .018) * smoothstep(.45, .75, k) * smoothstep(.6, .08, vL) * .6) * vH.x; gl_FragColor = vec4(c * a, a); /* water on embers: paler, and no glow under it */ }`,
  }), 5, 'smoke');
  const sparks: number[][] = []; const N = rich ? 7 : 3;
  fires.forEach(([x, y, z, s], k) => { for (let i = 0; i < N; i++) sparks.push([x! + (r(k * 9 + i) - 0.5) * s!, y! + 0.3 * s!, z! + (r(k * 4 + i * 3) - 0.5) * 0.6, 0.028 + r(i + k) * 0.035, r(k * 17 + i), r(k * 2 + i * 21) * 30]); });
  add(sparks, { at: 4, how: 2 }, new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    ...over, blendDst: THREE.OneFactor, uniforms: { t, aHouses: air.houses, aHeat: air.heat },
    vertexShader: `attribute vec4 at; attribute vec2 how; uniform float t; varying vec2 vQ; varying float vL; ${HEAT} void main() { float k = fract(t * (.13 + fract(how.y) * .12) + how.x); vL = k; vQ = position.xy * 2.; vec3 p = at.xyz + vec3(sin(how.y + k * 7.) * .7 * k + k * k, k * 6.5, cos(how.y * 1.3 + k * 6.) * .6 * k - 2.4 * k * k); vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * at.w * 2.4 * step(fract(how.y * 7.3), heat(at.xz).x - .01); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying vec2 vQ; varying float vL; void main() { float a = smoothstep(1., .1, length(vQ)) * smoothstep(0., .05, vL) * (1. - vL); gl_FragColor = vec4(vec3(3.2, 1.05, .20) * a, 0.); }',
  }), 7, 'sparks');
  return { group, dispose() { own.forEach((d) => d.dispose()); group.removeFromParent(); } };
}

/** The same piece at each of its places, gathered with all others of its material round there, so a village costs few draw calls. */
class Gather {
  private readonly heaps = new Map<string, { slot: string; lit: boolean; from: THREE.BufferGeometry; at: readonly [number, number, number]; how: Mould }[]>();
  add(slot: string, from: THREE.BufferGeometry, how: Mould) {
    for (const [x, z, a] of how.at) { const k = `${slot}|${Math.round(x! / 22)}`, one = { slot, lit: from.hasAttribute('_glow'), from, at: [x!, z!, a!] as const, how }; this.heaps.get(k)?.push(one) ?? this.heaps.set(k, [one]); }
  }
  *meshes(ground: (x: number, z: number) => number) {
    for (const heap of this.heaps.values()) {
      const n = heap.reduce((s, h) => s + h.from.getAttribute('position').count, 0), pos = new Float32Array(n * 3), nor = new Int16Array(n * 4), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), glow = new Uint8Array(n * 4), idx = new Uint32Array(heap.reduce((s, h) => s + h.from.index!.count, 0));
      let v = 0, t = 0;
      for (const { from, at: [x, z, a], how } of heap) {
        const c = Math.cos(a), s = Math.sin(a), P = from.getAttribute('position'), N = from.getAttribute('normal'), U = from.getAttribute('uv'), C = from.getAttribute('color'), G = from.getAttribute('_glow'), y = how.y ?? ground(x, z), index = from.index!;
        for (let i = 0; i < index.count; i++) idx[t++] = index.getX(i) + v;
        for (let i = 0; i < P.count; i++, v++) {
          const px = P.getX(i), pz = P.getZ(i), wx = px * c - pz * s + x, wz = px * s + pz * c + z, nx = N.getX(i), nz = N.getZ(i);
          pos.set([wx, P.getY(i) + (how.lay ? ground(wx, wz) : y), wz], v * 3); nor.set([(nx * c - nz * s) * 32767, N.getY(i) * 32767, (nx * s + nz * c) * 32767], v * 4); uv.set([U.getX(i), U.getY(i)], v * 2);
          for (let k = 0; k < 4; k++) col[v * 4 + k] = C.getComponent(i, k) * 255 + 0.5;
          if (G) { const gx = G.getX(i) - 0.5, gz = G.getZ(i) - 0.5; glow.set([(gx * c - gz * s + 0.5) * 255 + 0.5, G.getY(i) * 255 + 0.5, (gx * s + gz * c + 0.5) * 255 + 0.5, G.getW(i) * 255 + 0.5], v * 4); }
        }
      }
      const g = new THREE.BufferGeometry(), { slot, lit } = heap[0]!;
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('_fold', new THREE.BufferAttribute(new Int8Array(n * 4), 4));
      if (lit) g.setAttribute('_glow', new THREE.BufferAttribute(glow, 4, true));
      g.setIndex(new THREE.BufferAttribute(idx, 1)); yield { slot, lit, g };
    }
  }
}
/** What burns, smokes or shines in the moulds, where each of them stands. */
export function spread(work: Work, of: 'fires' | 'smoke' | 'glow', ground: (x: number, z: number) => number) {
  return Object.values(work.moulds ?? {}).flatMap((m) => m.at.flatMap(([x, z, a]) => { const c = Math.cos(a!), s = Math.sin(a!), y = m.y ?? ground(x!, z!); return m[of].map(([px, py, pz, k]) => [px! * c - pz! * s + x!, py! + y, px! * s + pz! * c + z!, k!]); }));
}

export interface Works { group: THREE.Group; /** Flame and smoke left to a house, by its ground: x0, z0, x1, z1. */ burn(i: number, ground: readonly number[], flame: number, smoke: number, instant: boolean): void; houses(x: number, y: number): boolean; /** Which way the eye looks from: those walls go down to their parapet. */ face(sx: number, sz: number): void; update(dt: number, t: number): void; door(x: number, y: number): Prop; ready: Promise<void>; dispose(): void }

export function buildWorks(map: GameMap, work: Work, renderer: THREE.WebGLRenderer, rich: number, ground: (x: number, z: number) => number, grid: { value: number }): Works {
  const group = new THREE.Group(), own: { dispose(): void }[] = [], fire = blaze([...work.fires, ...spread(work, 'fires', ground), ...(work.ground ?? []).map(([x, y, z, s]) => [x!, ground(x!, z!) + y!, z!, s!])], [...work.smoke, ...spread(work, 'smoke', ground)], rich), made = new Map<string, THREE.MeshStandardMaterial>(), want = [0, 0, 0, 0, 0]; let gone = false, first = true;
  group.name = 'works'; group.add(fire.group); own.push(fire);
  const cuts = [veil(THREE.FrontSide), veil(THREE.DoubleSide)] as const; own.push(...cuts);
  const paint = (slot: string, lit: boolean) => { const k = lit ? `${slot}+` : slot; let m = made.get(k); if (!m) { made.set(k, m = stuff(slot, grid, lit, work.damp ?? 1)); own.push(m); } return m; };
  const stand = (g: THREE.BufferGeometry, slot: string, lit: boolean, name: string, into: THREE.Group) => {
    const m = new THREE.Mesh(g, paint(slot, lit)), z = new THREE.Mesh(g, cuts[m.material.side === THREE.DoubleSide ? 1 : 0]); own.push(g);
    m.receiveShadow = true; m.castShadow = !/^(slab|deck|flags)$/.test(slot); /* they lie on what they would shade */ z.renderOrder = -1; m.name = z.name = `works-${name}`; m.raycast = z.raycast = () => {}; into.add(z, m);
  };
  const load = (name: string, into: THREE.Group) => gltfLoader(renderer).loadAsync(`/assets/models/environment/caladen/${name}.glb`).then((gltf) => {
    if (gone) return;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; const g = plain(mesh, ['_fold', 3], ['_glow', 4]), at = g.getAttribute('position'), fold = g.getAttribute('_fold'), slot = (mesh.material as THREE.Material).name; if (work.moulds?.[name]) { heaps.add(slot, g, work.moulds[name]); return; }
      for (let i = 0; i < at.count; i++) if (Math.abs(fold.getZ(i) + 1) < 0.5) at.setY(i, at.getY(i) + ground(fold.getX(i), fold.getY(i))); // what stands on the land goes up with it
      stand(g, slot, g.hasAttribute('_glow'), name, into); });
  });
  const heaps = new Gather(), all = [...work.parts, ...Object.keys(work.moulds ?? {})];
  const doors: { leaf: THREE.Group; to: number; gate?: GateLeaf }[] = [], pattern = new THREE.Group(), leaves = load(map.def.id === 'cruce_2' ? 'gate' : 'door', pattern), glow = [...work.glow, ...spread(work, 'glow', ground), ...(work.ground ?? []).map(([x, , z, s]) => [x!, ground(x!, z!) + 1.2, z!, s! * s! * 58])].slice(0, HEARTHS);
  const heat = air.heat.value.map((v) => v.set(1, 1).clone()); air.houses.value.forEach((v) => v.setScalar(1e5));
  const left = (x: number, z: number) => air.houses.value.reduce((k, h, i) => k * THREE.MathUtils.lerp(air.heat.value[i]!.x, 1, THREE.MathUtils.smoothstep(Math.max(h.x - x, x - h.z, h.y - z, z - h.w), 1.5, 4)), 1);
  const houses = (x: number, y: number) => work.houses.some(([a, b, c, d]) => x >= a! && x <= c! && y >= b! && y <= d!);
  return {
    group, houses, ready: Promise.all(all.map((n) => load(n, group))).then(() => { if (!gone) for (const { slot, lit, g } of heaps.meshes(ground)) stand(g, slot, lit, 'moulds', group); }).catch((e) => console.error('[works]', e)),
    burn(i, at, flame, smoke, instant) { air.houses.value[i]?.fromArray(at); heat[i]?.set(flame, smoke); if (instant) air.heat.value[i]?.copy(heat[i]!); },
    face(sx, sz) { want[1] = +(sz < 0); want[3] = +(sz > 0); want[2] = +(sx > 0); want[4] = +(sx < 0); },
    update(dt, t) {
      for (let i = 1; i < 5; i++) sides.value[i] = first ? want[i]! : sides.value[i]! + (want[i]! - sides.value[i]!) * Math.min(1, dt * 5);
      first = false;
      air.heat.value.forEach((v, i) => v.lerp(heat[i]!, Math.min(1, dt * 1.6)));
      air.glow.value.forEach((v, i) => { const g = glow[i]; if (g) v.set(g[0]!, g[1]!, g[2]!, Math.max(1e-3, left(g[0]!, g[2]!)) * g[3]! * (0.86 + 0.09 * Math.sin(t * 9.1 + i * 2.3) + 0.07 * Math.sin(t * 5.3 + i * 4.1) + 0.05 * Math.sin(t * 17.7 + i))); else v.w = 0; });
      for (const d of doors) { d.leaf.rotation.y += (d.to - d.leaf.rotation.y) * Math.min(1, dt * 6); d.gate?.update(dt); }
    },
    /** A leaf of a pair, hung on the post at its side and opening inwards: a house's door in a wall along x, the barbican's gate in one along z. */
    door(x, y) {
      const gate = map.char(x, y) === 'G', root = new THREE.Group(), leaf = new THREE.Group(), right = gate ? map.char(x, y - 1) === 'G' : map.char(x - 1, y) === 'D', turn = gate ? (right ? Math.PI / 2 : -Math.PI / 2) : right ? Math.PI : 0, swing = gate ? (right ? 1.4 : -1.4) : right ? -1.85 : 1.85, item: (typeof doors)[number] = { leaf, to: turn }; let state = 'whole';
      if (gate) leaf.position.set(0, 0, right ? 0.5 : -0.5); else leaf.position.set(right ? 0.5 : -0.5, 0.07, 0); leaf.rotation.y = turn; root.add(leaf); doors.push(item);
      void leaves.then(() => {
        if (!gate) { pattern.children.forEach((c) => leaf.add(c.clone())); return; }
        item.gate = gateLeaf(pattern, !right); leaf.add(item.gate.group); own.push(item.gate); item.gate.set(state as GateState, false);
      }, () => undefined);
      return { kind: gate ? 'iron_gate' : 'door', root, lights: [], update: () => undefined, setHighlight: () => undefined,
        setState: async (s, animate) => { // a gate that is beaten down (bulwark.ts) says how it stands; any other, whether it is open
          if (/^(whole|cracked|hanging|fallen)$/.test(s)) { state = s; item.gate?.set(s as GateState, animate); if (s === 'fallen') { item.to = turn; leaf.rotation.y = turn; } return; }
          if (state === 'fallen') return;
          item.to = turn + (s === 'open' ? swing : 0); if (!animate) leaf.rotation.y = item.to; },
        dispose() { doors.splice(doors.indexOf(item), 1); root.removeFromParent(); } };
    },
    dispose() { gone = true; air.glow.value.forEach((v) => { v.w = 0; }); own.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}
