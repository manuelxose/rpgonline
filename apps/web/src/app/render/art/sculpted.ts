/**
 * The two maps of Arrizon's archive (art/scripts/caldera) and Saradyn in flames (art/scripts/saradyn) as works of their own in place of the masons' kit: rock, floors, bridge
 * and shelves modelled whole over the plan they were cut from. On a map drawn otherwise (World Creator) the kit builds as ever.
 * Its stone, iron and wood are painted for these maps alone (textures/caldera), laid on from three sides; walls that hide a room
 * sink cell by cell, in the shader, and so do the floors that may fall (sinking.ts): each stone knows the cell it goes down with. The hall's lamps, wet and fog of war are the kit's (masonry.ts).
 */
import * as THREE from 'three';
import { sinkingOf, type GameMap } from '@aoth/game-core';
import { loadKit } from './kit-props';
import { LAMP_GLSL, lampField, lit } from './masonry';
import ARCHIVE from './caldera_archive.json';
import THRESHOLD from './caldera_threshold.json';
import MONASTERY from './saradyn_monastery.json';
import WRECKAGE from './wreckage.json';

interface Sculpted { rows: string[]; /** What has settled on its stone (textures/wreckage), instead of ash. */ cover?: string; /** Walls high enough to be seen and too far from any floor to hide it from where the board is first looked at: they stay up. */ stands?: number[][]; /** Cells its water also runs in, under a bridge or among the rocks of a bank, and at what level. */ floods?: number[][]; /** Where the picture of the lava's course begins, and its size. */ flow?: number[]; lamps: [number, number, number, string, number, number][]; fires: number[][]; /** The wheel its chain turns, how wide that is, and how far the deck goes up. */ lift?: { wheel: number[]; rim: number; rise: number }; smoke: [number, number, number, number, string][] }
const WORKS: Record<string, unknown> = { caldera_threshold: THRESHOLD, caldera_archive: ARCHIVE, saradyn_monastery: MONASTERY, wreckage: WRECKAGE };
/** The work that stands on this map, while it still is the plan it was cut from. */
export function sculptedPlan(map: GameMap): (Sculpted & { name: string }) | null {
  const name = map.def.id, work = WORKS[name] as Sculpted | undefined;
  return work && work.rows.join() === map.def.rows.join() ? { name, ...work } : null;
}

const stand = { skStand: { value: null as THREE.Texture | null }, /** How far each cell's floor has fallen, 0 to 1. */ skSunk: { value: null as THREE.Texture | null }, skSize: { value: new THREE.Vector2(1, 1) }, skFlow: { value: null as THREE.Texture | null }, skFlowAt: { value: new THREE.Vector4(0, 0, 1, 1) } };
const FOLD = /* glsl */ `#include <begin_vertex>
  #ifdef SK_MAIN
    vSk = position; vSkN = normal;
  #endif
  if (_fold.z > -50. && transformed.y > _fold.z) transformed.y = _fold.z + (transformed.y - _fold.z) * mix(.06, 1., texture2D(skStand, _fold.xy / skSize).r);
  if (_sink.x > .5) { // no two stones let go at once: each sags and cracks loose, then drops turning about its middle
    float skK = texture2D(skSunk, (vec2(mod(_sink.x - 1., skSize.x), floor((_sink.x - 1.) / skSize.x)) + .5) / skSize).r;
    if (skK > 0.) {
      vec3 skO = _sink.yzw / 512. - 16.; float skH = fract(sin(dot(skO.xz, vec2(12.9898, 78.233))) * 43758.5453), skT = clamp(skK * 1.9 - skH * .9, 0., 1.), skA = (fract(skH * 57.3) - .5) * (.12 * smoothstep(0., .2, skK) + 4.5 * skT);
      vec3 skX = vec3(cos(skH * 6.283), 0., sin(skH * 6.283)), skQ = transformed - skO;
      transformed = skO + skQ * cos(skA) + cross(skX, skQ) * sin(skA) + skX * dot(skX, skQ) * (1. - cos(skA));
      transformed.y -= .07 * skH * smoothstep(0., .2, skK) + 13. * skT * skT + (skT < 1. ? 0. : 40.);
    }
  }`;
const HEAD = 'attribute vec3 _fold; attribute vec4 _sink; uniform sampler2D skStand; uniform sampler2D skSunk; uniform vec2 skSize;\n';
const pictures = new Map<string, THREE.Texture>();
function picture(name: string, srgb: boolean, from = 'caldera') {
  let t = pictures.get(name);
  if (!t) {
    pictures.set(name, t = new THREE.TextureLoader().load(`/assets/textures/${from}/${name}.webp`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; t.premultiplyAlpha = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  }
  return t;
}

const cover = { skAsh: { value: null as THREE.Texture | null }, skAshN: { value: null as THREE.Texture | null } };
/** Cells to one repeat, brightness, how strong the relief, how metallic, and whether ash lies on it (or, on wood, soot). */
const STUFF: Record<string, { size: number; gain: number; bump: number; metal?: number; ash?: boolean; from?: string }> = {
  turf: { size: 3.4, gain: 1.5, bump: 1.1, from: 'wreckage' }, cliff: { size: 3.8, gain: 1.35, bump: 1.25, ash: true, from: 'wreckage' },
  basalt: { size: 3.6, gain: 1.75, bump: 1.2, ash: true }, scoria: { size: 2.4, gain: 1.8, bump: 1.1, ash: true }, obsidian: { size: 2.6, gain: 2.2, bump: 0.9, ash: true }, ash: { size: 3, gain: 1.35, bump: 0.9 },
  dressed: { size: 2.7, gain: 1.9, bump: 1.1, ash: true }, ashlar: { size: 2.5, gain: 1.25, bump: 1.1, ash: true }, walnut: { size: 1, gain: 1.35, bump: 0.9 }, worn: { size: 2.7, gain: 1.15, bump: 1, ash: true }, oak: { size: 1, gain: 1.7, bump: 1.1 }, iron: { size: 1.3, gain: 1.9, bump: 1, metal: 0.45 }, bronze: { size: 1.6, gain: 1.9, bump: 0.9, metal: 0.45 },
};
const made = new Map<string, THREE.MeshStandardMaterial>();
/** GLSL: a picture laid on from three sides (`vSk`, `vSkN`), its colour in skC, relief in skBend and skR. */
export const threeSides = (size: number, ash: boolean) => /* glsl */ `
  vec3 skN = normalize(vSkN), skW = pow(abs(skN), vec3(5.)), skP = vSk / ${size.toFixed(2)}, skDx = dFdx(skP), skDy = dFdy(skP), skBend = vec3(0.); skW = max(skW / (skW.x + skW.y + skW.z) - .06, 0.); skW /= skW.x + skW.y + skW.z;
  vec4 skC = vec4(0.), skQ, skR = vec4(0.);
  if (skW.x > 0.) { skC += textureGrad(map, skP.zy, skDx.zy, skDy.zy) * skW.x; skQ = textureGrad(normalMap, skP.zy, skDx.zy, skDy.zy); skR += skQ * skW.x; skBend += vec3(0., skQ.g - .5, skQ.r - .5) * skW.x; }
  if (skW.y > 0.) { skC += textureGrad(map, skP.xz, skDx.xz, skDy.xz) * skW.y; skQ = textureGrad(normalMap, skP.xz, skDx.xz, skDy.xz); skR += skQ * skW.y; skBend += vec3(skQ.r - .5, 0., skQ.g - .5) * skW.y; }
  if (skW.z > 0.) { skC += textureGrad(map, skP.xy, skDx.xy, skDy.xy) * skW.z; skQ = textureGrad(normalMap, skP.xy, skDx.xy, skDy.xy); skR += skQ * skW.z; skBend += vec3(skQ.r - .5, skQ.g - .5, 0.) * skW.z; }
  ${ash ? `{ float up = smoothstep(.45, .9, skN.y), lie = up * smoothstep(.42, .70, vColor.a * .95 + (.5 - skC.a) * 1.5 + (lmNoise(vSk.xz * 1.7) - .5) * .5);
    if (lie > .01) { vec4 a = texture2D(skAsh, vSk.xz / 3.), b = texture2D(skAshN, vSk.xz / 3.); skC.rgb = mix(skC.rgb, a.rgb * .72, lie); skR = mix(skR, b, lie); skBend = mix(skBend, vec3(b.r - .5, 0., b.g - .5), lie); } }` : ''}
  diffuseColor.rgb *= skC.rgb;`;

export function hewn(slot: string): THREE.MeshStandardMaterial {
  const have = made.get(slot);
  if (have) return have;
  if (slot === 'lava') { const m = lavaSheet(); made.set(slot, m); return m; }
  const s = STUFF[slot], m = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1).multiplyScalar(2 * (s?.gain ?? 1)), roughness: 0.9 });
  if (s) { m.map = picture(`${slot}-c`, true, s.from); m.normalMap = picture(`${slot}-n`, false, s.from); m.metalness = s.metal ?? 0; }
  if (slot === 'mineral') { m.color.setRGB(0.16, 0.18, 0.24); m.roughness = 0.12; m.flatShading = false; }
  if (slot === 'ember') { m.color.setRGB(0.02, 0.02, 0.02); m.emissive.setRGB(1, 0.2, 0.02); m.emissiveIntensity = 2.2; m.vertexColors = false; }
  if (slot === 'glow') { m.color.setRGB(0, 0, 0); m.emissive.setRGB(1, 0.5, 0.16); m.emissiveIntensity = 2.4; m.vertexColors = false; }
  if (slot === 'glass') { m.color.setRGB(0.1, 0.1, 0.1); m.roughness = 0.2; m.emissive.setRGB(1, 1, 1); }
  if (slot === 'fall') { m.color.setRGB(0.3, 0.3, 0.3); m.roughness = 0.12; m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; }
  if (slot === 'paper') m.color.setRGB(0.62, 0.56, 0.46);
  if (slot === 'paper' || slot === 'leather' || slot === 'cloth') m.roughness = slot === 'leather' ? 0.62 : 0.94;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, stand, s?.ash ? cover : {});
    sh.vertexShader = '#define SK_MAIN\nvarying vec3 vSk; varying vec3 vSkN;\n' + HEAD + sh.vertexShader.replace('#include <begin_vertex>', FOLD);
    sh.fragmentShader = `varying vec3 vSk; varying vec3 vSkN; ${s?.ash ? 'uniform sampler2D skAsh; uniform sampler2D skAshN;' : ''}\n` + sh.fragmentShader;
    if (slot === 'glass') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * 2.6 * (.75 + .5 * lmNoise(vSk.xy * 1.3 + vSk.z + lmTime * .12));'); // warm by the rock behind it
    if (slot === 'fall') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `{ // water over a lip: threads that run down it, white where it breaks at the lip and at the foot
      float k = vColor.a, run = lmNoise(vec2((vSk.x + vSk.z) * 7., vSk.y * .8 + lmTime * 5.)) * .6 + lmNoise(vec2((vSk.x + vSk.z) * 19., vSk.y * 1.6 + lmTime * 8.)) * .4, foam = smoothstep(.62, .9, run + .35 * smoothstep(.75, 1., k) + .2 * smoothstep(.15, 0., k));
      diffuseColor.a = clamp(.38 + run * .45 + foam, 0., .95) * smoothstep(0., .04, k); totalEmissiveRadiance += vColor.rgb * (.10 + run * .22) + vec3(.55, .75, .68) * foam * .55; }`);
    if (!s) return;
    const wood = slot === 'oak' || slot === 'walnut';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', wood ? `vec4 skC = texture2D(map, vMapUv), skR = texture2D(normalMap, vMapUv); diffuseColor.rgb *= skC.rgb * mix(1., .28, vColor.a);` : threeSides(s.size, !!s.ash))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(skR.b, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness * ${s.metal ? 'skC.a' : '1.'};`)
      .replace('#include <normal_fragment_maps>', wood
        ? `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 d0 = dFdx(vMapUv), d1 = dFdy(vMapUv); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * d0.x + b * d1.x, B = a * d0.y + b * d1.y; float k = max(dot(T, T), dot(B, B)); k = k == 0. ? 0. : inversesqrt(k); normal = normalize(normal + (T * (skR.r - .5) + B * (skR.g - .5)) * k * ${(2 * s.bump).toFixed(2)}); }`
        : `normal = normalize((viewMatrix * vec4(normalize(skN + skBend * ${(2 * s.bump).toFixed(2)}), 0.)).xyz);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= skR.a; reflectedLight.directDiffuse *= mix(.55, 1., skR.a);');
  };
  made.set(slot, lit(m, `hewn-${slot}`, 0));
  return m;
}

/** Lava: one sheet from bank to bank. Its crust, its cracks and their heat are painted (materials.py); it runs the way the course was worked
 *  out from the plan, two copies fading into one another as they are carried, fast and torn open in midstream, black and set along the banks. */
export function lavaSheet(loose = false) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, map: picture('lava-c', true), normalMap: picture('lava-n', false), side: loose ? THREE.FrontSide : THREE.DoubleSide, vertexColors: !loose });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, stand);
    sh.vertexShader = `#define SK_MAIN\nvarying vec3 vSk; varying vec3 vSkN;\n${loose ? 'uniform sampler2D skStand; uniform sampler2D skSunk; uniform vec2 skSize;\n#define _fold vec3(0., 0., -99.)\n#define _sink vec4(0.)\n' : HEAD}` + sh.vertexShader.replace('#include <begin_vertex>', FOLD);
    if (loose) sh.vertexShader = sh.vertexShader.replace('vSk = position; vSkN = normal;', 'vSk = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vSkN = normal;');
    sh.fragmentShader = 'varying vec3 vSk; varying vec3 vSkN; uniform sampler2D skFlow; uniform vec4 skFlowAt;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        float lvFall = ${loose ? '0.' : 'vColor.a'}; vec4 lvC, lvN; float lvHeat, lvBank = 2., lvFast = .5;
        if (lvFall > .3) { // over a lip: drawn out into streaks, and hotter for it
          vec2 p = vec2(vSk.x * .42 + vSk.z * .1, vSk.y * .13 + lmTime * .16), q = vec2(vSk.x * .9, vSk.y * .22 + lmTime * .27); lvC = texture2D(map, p); lvN = texture2D(normalMap, p);
          lvHeat = clamp(.50 + lvC.a * .45 + texture2D(map, q).a * .35 - .2 * lmNoise(vec2(vSk.x * 7., vSk.y * 1.1 + lmTime * 1.4)), 0., 1.);
        } else {
          vec4 f = texture2D(skFlow, (vSk.xz - skFlowAt.xy) / skFlowAt.zw); vec2 way = ${loose ? 'vec2(.3, .6)' : '(f.xy - .5) * 2.'}; ${loose ? '' : 'lvFast = f.z; lvBank = f.w * 4.;'}
          vec2 run = way * lvFast * .26, p = vSk.xz / 6.5 + (vec2(lmNoise(vSk.xz * .35), lmNoise(vSk.xz * .35 + 31.)) - .5) * .16; float t = lmTime * .085 + lmNoise(vSk.xz * .21) * .7, a = fract(t), b = fract(t + .5), k = abs(1. - 2. * a);
          vec2 pa = p - run * a + floor(t) * .37, pb = p - run * b + floor(t + .5) * .37 + .19;
          vec2 gx = dFdx(vSk.xz) / 6.5, gy = dFdy(vSk.xz) / 6.5;
          lvC = mix(textureGrad(map, pa, gx, gy), textureGrad(map, pb, gx, gy), k); lvN = mix(textureGrad(normalMap, pa, gx, gy), textureGrad(normalMap, pb, gx, gy), k);
          vec4 fine = textureGrad(map, (p - run * a) * 2.7 + .4, gx * 2.7, gy * 2.7), fineB = textureGrad(map, (p - run * b) * 2.7 + .9, gx * 2.7, gy * 2.7); float small = mix(fine.a, fineB.a, k);
          float torn = smoothstep(.35, .80, lmNoise(vSk.xz * .24 - way * lmTime * .03) * .6 + lvFast * .45) * smoothstep(.35, 1.5, lvBank); // where the skin cannot hold
          lvHeat = smoothstep(mix(.42, .16, torn), mix(1.02, .72, torn), lvC.a + small * .22 * torn) * smoothstep(-.05, .55, lvBank + (lvC.a - .5) * .4);
          lvHeat = max(lvHeat, small * .55 * smoothstep(.5, .1, abs(lvBank - .22) * 3.) * .8); // a thread of it along the banks
          lvC.rgb = mix(lvC.rgb, mix(fine.rgb, fineB.rgb, k), .35);
        }
        lvHeat *= .93 + .07 * sin(lmTime * .8 + vSk.x * .7 + vSk.z * .5);
        diffuseColor.rgb *= lvC.rgb * 1.5 * (1. - lvHeat * .8);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(lvN.b, .45, lvHeat);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4((lvFall > .3 ? vec3(lvN.r - .5, lvN.g - .5, 0.) : vec3(lvN.r - .5, 0., lvN.g - .5)) * 2.6, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += vec3(.32, .014, .0015) * smoothstep(.02, .30, lvHeat) + vec3(.905, .165, .012) * 1.25 * smoothstep(.22, .62, lvHeat) + vec3(1., .60, .13) * 1.9 * smoothstep(.60, .98, lvHeat);
        totalEmissiveRadiance += vec3(.10, .008, .001) * smoothstep(2.4, .2, lvBank) * .25;`);
  };
  return lit(m, loose ? 'lava-loose' : 'lava-sheet', 0);
}

/** Smoke from the chimneys, steam from the joints and sparks off the lava: soft puffs that rise, turn to the eye and come round again. */
function plumes(work: Sculpted, map: GameMap) {
  const at: number[] = [], how: number[] = [], KIND: Record<string, number> = { smoke: 0, steam: 1 };
  for (const [x, y, z, size, kind] of work.smoke) for (let i = 0; i < 7; i++) { at.push(x, y, z, size); how.push(KIND[kind] ?? 0, (i + ((x * 7 + z * 3) % 1)) / 7, i * 1.7 + x); }
  const lava: [number, number][] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.terrainAt(x, y).kind === 'lava') lava.push([x, y]);
  if (lava.length) for (let i = 0; i < 260; i++) { const [x, z] = lava[(i * 37) % lava.length]!, r = (n: number) => (Math.sin(i * n) * 43758.5453) % 1; at.push(x + 0.5 + r(1.3) * 0.5, map.groundY(x, z) + 0.05, z + 0.5 + r(2.7) * 0.5, 0.022 + Math.abs(r(5.1)) * 0.028); how.push(2, Math.abs(r(3.9)), i); }
  const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.setAttribute('position', new THREE.PlaneGeometry(1, 1).getAttribute('position'));
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(how), 3)); g.instanceCount = at.length / 4;
  const m = new THREE.ShaderMaterial({
    uniforms: lampField, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 at; attribute vec3 how; uniform float lmTime; varying vec2 vQ; varying float vL; varying vec3 vK; varying vec3 vW;
      void main() { float k = how.x, life = fract(lmTime * (k < .5 ? .075 : k < 1.5 ? .22 : .16 + fract(how.z * .37) * .12) + how.y), high = k < .5 ? 5.2 : k < 1.5 ? 1.7 : 5.5; vec3 p = at.xyz; p.y += life * high * (k > 1.5 ? 1. : 1. - life * .3);
        p.xz += vec2(sin(how.z * 2.1 + life * 3.), cos(how.z * 1.3 + life * 2.6)) * at.w * life * (k > 1.5 ? 26. : .55) + vec2(.5, .15) * life * life * (k < 1.5 ? 1.4 : .4);
        float s = k > 1.5 ? at.w : at.w * mix(.9, k < .5 ? 3.4 : 2.6, life), a = how.z + life * (k > 1.5 ? 9. : .7); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; vec4 v = viewMatrix * vec4(p, 1.); v.xy += q * s; vQ = position.xy * 2.; vL = life; vK = how; vW = p; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `${LAMP_GLSL} varying vec2 vQ; varying float vL; varying vec3 vK; varying vec3 vW;
      void main() { float r = length(vQ), seen = texture2D(lmSeen, clamp(vW.xz / lmS.xz, 0., 1.)).r;
        if (vK.x > 1.5) { float a = smoothstep(1., .1, r) * smoothstep(0., .06, vL) * (1. - vL) * seen; gl_FragColor = vec4(vec3(1., .34, .06) * 3.2 * a, 0.); return; }
        float n = lmNoise(vQ * 1.7 + vK.z * 5. + vL * 1.5) * .65 + lmNoise(vQ * 4.1 + vK.z * 9.) * .35, a = smoothstep(1., .25, r + (n - .5) * .9) * smoothstep(0., .12, vL) * pow(1. - vL, 1.3) * (vK.x < .5 ? .42 : .30) * seen;
        vec3 c = vK.x < .5 ? mix(vec3(.050, .048, .050), vec3(.42, .11, .025), exp(-vL * 7.)) * (.6 + n * .7) : vec3(.20, .22, .235) * (.6 + n * .8); gl_FragColor = vec4(c * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.raycast = () => {}; mesh.name = 'sculpted-plumes';
  return { mesh, clear: clearing(g), dispose() { g.dispose(); m.dispose(); } };
}
/** Puts out the puffs over a floor that has fallen, those with a room's height under them. */
const clearing = (g: THREE.InstancedBufferGeometry) => (x: number, z: number, floor: number) => {
  const at = g.getAttribute('at') as THREE.InstancedBufferAttribute;
  for (let i = 0; i < at.count; i++) if (Math.floor(at.getX(i)) === x && Math.floor(at.getZ(i)) === z && at.getY(i) > floor - 1) { at.setW(i, 0); at.needsUpdate = true; }
};

/** Hot air over the lava and the fires: it has no colour, it only marks in the picture's alpha where the view has to tremble (outdoors.ts: DioramaShader). */
function haze(work: Sculpted, map: GameMap) {
  const at: number[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if ((x * 2 + y * 3) % 5 === 0 && map.terrainAt(x, y).kind === 'lava') at.push(x + 0.5, map.groundY(x, y) + 0.9, y + 0.5, 3.4);
  for (const [x, y, z, size] of work.fires) if (size! > 0.3) at.push(x!, y! + size! * 2, z!, size! * 5);
  const plane = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = plane.index; g.setAttribute('position', plane.getAttribute('position')); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.instanceCount = at.length / 4;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 at; varying vec2 vQ; void main() { vec4 v = viewMatrix * vec4(at.xyz, 1.); v.xy += position.xy * at.w; vQ = position.xy * 2.; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying vec2 vQ; void main() { gl_FragColor = vec4(0., 0., 0., .55 * smoothstep(1., .2, length(vQ))); }',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.raycast = () => {}; mesh.name = 'sculpted-haze';
  return { mesh, clear: clearing(g), dispose() { g.dispose(); m.dispose(); } };
}

export function buildSculpted(map: GameMap, work: Sculpted & { name: string }) {
  const group = new THREE.Group(), decks = new THREE.Group(), cage = new THREE.Group(), wheel = new THREE.Group(), hub = new THREE.Vector3(...(work.lift?.wheel ?? [])), owned: { dispose(): void }[] = [];
  let gone = false;
  group.name = 'sculpted';
  wheel.position.copy(hub); group.add(cage, wheel);
  const upright = new THREE.DataTexture(new Uint8Array(map.width * map.height).fill(255), map.width, map.height, THREE.RedFormat);
  upright.minFilter = upright.magFilter = THREE.LinearFilter; upright.unpackAlignment = 1; upright.needsUpdate = true;
  cover.skAsh.value = work.cover ? picture(`${work.cover}-c`, true, 'wreckage') : picture('ash-c', true); cover.skAshN.value = work.cover ? picture(`${work.cover}-n`, false, 'wreckage') : picture('ash-n', false);
  const sunk = new THREE.DataTexture(new Uint8Array(map.width * map.height), map.width, map.height, THREE.RedFormat); sunk.unpackAlignment = 1; sunk.needsUpdate = true;
  stand.skStand.value = upright; stand.skSunk.value = sunk; stand.skSize.value.set(map.width, map.height);
  owned.push(upright, sunk);
  if (work.flow) {
    const t = new THREE.TextureLoader().load(`/assets/textures/caldera/${work.name}-flow.webp`);
    t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    stand.skFlow.value = t; stand.skFlowAt.value.fromArray(work.flow); owned.push(t);
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, stand); sh.vertexShader = HEAD + sh.vertexShader.replace('#include <begin_vertex>', FOLD); };
  depth.customProgramCacheKey = () => 'sculpted-depth';
  owned.push(depth);
  // what is seen is settled first, without colour: then no stone is painted only for another to cover it
  const veil = new THREE.MeshBasicMaterial({ color: 0x000000, colorWrite: !!sinkingOf(map), /* a floor that fell leaves one looking into the rock from behind: dark, not the sky */ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  veil.onBeforeCompile = depth.onBeforeCompile; veil.customProgramCacheKey = () => 'sculpted-veil';
  owned.push(veil);
  loadKit(work.name).then((parts) => {
    if (gone) return;
    for (const p of parts) {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.name = `sculpted-${p.slot}`; m.receiveShadow = true; m.castShadow = !['lava', 'glow', 'ember', 'ash', 'glass', 'fall'].includes(p.slot.replace(/[@^~]/, '')); m.customDepthMaterial = depth; m.raycast = () => {}; m.frustumCulled = false;
      const first = new THREE.Mesh(p.geometry, veil);
      first.name = 'sculpted-veil'; first.renderOrder = -10; first.raycast = () => {}; first.frustumCulled = false;
      m.add(first);
      if (p.slot.endsWith('~')) { m.position.copy(hub).negate(); wheel.add(m); }
      else (p.slot.endsWith('@') ? decks : p.slot.endsWith('^') ? cage : group).add(m); // the upper storey goes with its floor
    }
  }).catch((e) => console.error('[sculpted]', work.name, e));
  const airs = [plumes(work, map), haze(work, map)];
  for (const air of airs) { group.add(air.mesh); owned.push(air); }
  return {
    group, decks,
    /** The lift: 0 down, 1 as far up as the scene of its going shows. Gives back how high that is. */
    raise(k: number) { const l = work.lift; if (!l) return 0; cage.position.y = l.rise * k; wheel.rotation.z = -cage.position.y / l.rim; return cage.position.y; },
    update(cell: number, t: number) { (upright.image.data as Uint8Array)[cell] = Math.round(Math.min(1, Math.max(0, t)) * 255); },
    flush() { upright.needsUpdate = true; },
    /** A cell's floor on its way down: 0 whole, 1 gone. */
    sink(cell: number, k: number) { (sunk.image.data as Uint8Array)[cell] = Math.round(k * 255); sunk.needsUpdate = true; if (k === 1) for (const a of airs) a.clear(cell % map.width, Math.floor(cell / map.width), map.groundY(cell % map.width, Math.floor(cell / map.width))); },
    dispose() { gone = true; owned.forEach((d) => d.dispose()); },
  };
}
