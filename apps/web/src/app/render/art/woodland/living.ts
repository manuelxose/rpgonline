/** What moves in the woodland: leaves in the wind, whatever melts out of the way of the figures, the brook, fire and smoke. */
import * as THREE from 'three';
import type { Prop } from '../contracts';
import { withHeightFog } from '../outdoors';
import { softSprite } from '../textures';

export const HEARTHS = 28;
const HOUSES = 4;
/** Shared by every patched material of the board on show. */
export const air = {
  time: { value: 0 },
  eye: { value: new THREE.Vector3(0, 100, 0) },
  /** World points to keep in sight; w is the clear radius round the line of sight, 0 = unused. */
  spots: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
  /** Per cell: R what the party has seen of it, G whether the player has to see it now, B its height; and the board's size. */
  tint: { value: null as THREE.DataTexture | null }, size: { value: new THREE.Vector2(1, 1) },
  /** The ground's two texture arrays (ground.ts): the modelled rock borrows its grain from the ground's. */
  soil: { value: null as unknown as THREE.Texture }, relief: { value: null as unknown as THREE.Texture },
  /** Great fires as light on everything round them (works.ts): where, and how strong; 0 = unused, below 0 a torch: weak, and hot on what is close to it. */
  glow: { value: Array.from({ length: HEARTHS }, () => new THREE.Vector4()) },
  /** Houses whose fire the game puts out (blaze.ts): the ground each covers, and how much of its flame and of its smoke is left. */
  houses: { value: Array.from({ length: HOUSES }, () => new THREE.Vector4(1e5, 1e5, 1e5, 1e5)) }, heat: { value: Array.from({ length: HOUSES }, () => new THREE.Vector2(1, 1)) },
};
/** GLSL: flame and smoke left at a place, 1 where nobody has touched them. */
export const HEAT = `uniform vec4 aHouses[${HOUSES}]; uniform vec2 aHeat[${HOUSES}];
  vec2 heat(vec2 p) { vec2 k = vec2(1.); for (int i = 0; i < ${HOUSES}; i++) { vec2 d = max(aHouses[i].xy - p, p - aHouses[i].zw); k *= mix(aHeat[i], vec2(1.), smoothstep(1.5, 4., max(d.x, d.y))); } return k; }`;
/** GLSL: what those fires give a point that faces `n`. No shadows: they burn on the roofs. */
export const FIRELIGHT = `uniform vec4 aGlow[${HEARTHS}];
  vec3 firelight(vec3 p, vec3 n) { float s = 0.0; for (int i = 0; i < ${HEARTHS}; i++) { vec4 g = aGlow[i]; if (g.w == 0.0) break; vec3 d = g.xyz - p; float q = dot(d, d); s += abs(g.w) * max(0.0, dot(n, d) * inversesqrt(q) * 0.8 + 0.2) / (q + (g.w < 0.0 ? 0.7 : 5.0)) * smoothstep(400.0, 60.0, q); }
    return s * vec3(1.0, 0.36, 0.09) * 0.55; }
  /** The same fires seen in still water, looking along \`r\`. */
  vec3 fireshine(vec3 p, vec3 r) { float s = 0.0; for (int i = 0; i < ${HEARTHS}; i++) { vec4 g = aGlow[i]; if (g.w == 0.0) break; vec3 d = g.xyz - p; float q = dot(d, d), a = max(0.0, dot(r, d) * inversesqrt(q)); s += min(abs(g.w), 34.0) * (pow(a, 220.0) * 0.009 + pow(a, 24.0) * 0.0003) * smoothstep(400.0, 40.0, q); }
    return s * vec3(1.0, 0.36, 0.08); }`;

/** GLSL: the lamps of the board on a leaf, by the corner as well: thirteen of them on every layer of a crown took a third of the frame. */
const LAMPS = `varying vec3 vLamp;
  #if NUM_POINT_LIGHTS > 0
    struct PointLight { vec3 position; vec3 color; float distance; float decay; }; uniform PointLight pointLights[NUM_POINT_LIGHTS];
    vec3 lamps(vec3 p, vec3 n) { vec3 s = vec3(0.0); for (int i = 0; i < NUM_POINT_LIGHTS; i++) { PointLight l = pointLights[i]; vec3 d = l.position - p; float q = max(length(d), 0.01), far = l.distance > 0.0 ? clamp(1.0 - pow(q / l.distance, 4.0), 0.0, 1.0) : 1.0;
      s += l.color * max(0.0, dot(n, d / q)) * far * far / max(pow(q, l.decay), 0.01); }
      return s * RECIPROCAL_PI; }
  #else
    vec3 lamps(vec3 p, vec3 n) { return vec3(0.0); }
  #endif`;
const NO_LAMPS = THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');

export const NOISE = `
  float wh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(wh(i), wh(i + vec3(1,0,0)), f.x), mix(wh(i + vec3(0,1,0)), wh(i + vec3(1,1,0)), f.x), f.y), mix(mix(wh(i + vec3(0,0,1)), wh(i + vec3(1,0,1)), f.x), mix(wh(i + vec3(0,1,1)), wh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/**
 * Patches a kit material. `leaf`: sways by its vertex colour (R how far, G phase, B light left inside the crown) and lets light
 * through; `melt`: is eaten away where it stands between the eye and a figure; `moss`: greens what faces the sky; `grain`: fine
 * stone over the baked atlas, whose texels are too few for a boulder seen from close by.
 */
export function living(m: THREE.MeshStandardMaterial, o: { leaf?: boolean; melt?: boolean; moss?: number; grain?: boolean }): THREE.MeshStandardMaterial {
  const wood = o.moss === 0.7;
  m.vertexColors = false; // the colours are instructions, not paint
  if (o.leaf) { m.side = THREE.DoubleSide; m.alphaTest = 0.42; m.transparent = false; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { aTime: air.time, aEye: air.eye, aSpots: air.spots, aTint: air.tint, aSize: air.size, aGlow: air.glow, ...(o.grain && { aSoil: air.soil, aRelief: air.relief }) });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; uniform float aTime; varying vec3 vWp; varying vec3 vWn; varying float vOpen; varying float vPhase; varying vec3 vFire; ' + FIRELIGHT + (o.leaf ? LAMPS : '') + (wood ? ' varying vec4 vStem;' : ''))
      .replace('#include <project_vertex>', `
        vec4 wp = vec4(transformed, 1.0); vec3 wnv = objectNormal;
        #ifdef USE_BATCHING
          wp = batchingMatrix * wp; wnv = mat3(batchingMatrix) * wnv;
        #endif
        wp = modelMatrix * wp;
        ${wood ? `#ifdef USE_BATCHING
          vStem = vec4(batchingMatrix[3].xyz, color.a * 10.0 * length(batchingMatrix[1].xyz));
        #endif` : ''}
        ${o.leaf ? `float gust = 0.55 + 0.45 * sin(aTime * 0.37 + wp.x * 0.11 + wp.z * 0.07), ph = color.g * 6.2832;
        wp.xyz += color.r * gust * vec3(sin(aTime * 1.1 + ph + wp.x * 0.35) * 0.07 + sin(aTime * 3.7 + ph * 3.0) * 0.016, sin(aTime * 1.9 + ph * 2.0) * 0.022, cos(aTime * 0.9 + ph + wp.z * 0.3) * 0.055);` : ''}
        vWp = wp.xyz; vWn = normalize(wnv); vOpen = color.b; vPhase = color.g; vFire = firelight(vWp, vWn); // by the corner: crowns overlap many times over
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;${o.leaf ? ' vLamp = lamps(mvPosition.xyz, normalize(mat3(viewMatrix) * mat3(modelMatrix) * wnv));' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 aEye; uniform vec4 aSpots[16]; uniform sampler2D aTint; uniform vec2 aSize; varying vec3 vWp; varying vec3 vWn; varying float vOpen; varying float vPhase; varying vec3 vFire; ${o.leaf ? 'varying vec3 vLamp;' : ''} ${wood ? 'varying vec4 vStem;' : ''} ${o.grain ? 'uniform mediump sampler2DArray aSoil; uniform mediump sampler2DArray aRelief; vec3 gAx;' : ''} ${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${o.melt ? `float hide = 1.0 - smoothstep(1.5, 4.0, length(vWp - aEye));
        for (int i = 0; i < 16; i++) { vec4 s = aSpots[i]; if (s.w <= 0.0) break; ${o.leaf ? 'if (i > 0 && vWp.y < s.y + 0.4) hide = max(hide, 1.0 - smoothstep(0.55, 0.85, length(vWp.xz - s.xz))); // nothing grows over the feet and the ring of a figure' : ''}
          ${o.moss === 0.9 ? 's.w = min(s.w, 1.7);' : ''}
          ${wood ? `// a trunk or the stems of a bush go whole or stay whole: cut where the eye passes they look like broken pipes
          vec2 run = s.xz - aEye.xz; float far = length(run), u = dot(vStem.xz - aEye.xz, run) / (far * far), w = min(s.w, 1.3);
          if (u < 1.0 - 0.25 / far && vStem.y + vStem.w > mix(aEye.y, s.y, u) - 0.35) hide = max(hide, 1.0 - smoothstep(w * 0.7, w * 0.85, length(vStem.xz - aEye.xz - run * u)));
          continue;` : ''}
          vec3 d = s.xyz - aEye; float L = length(d); d /= L; vec3 r = vWp - aEye; float a = dot(r, d); ${o.leaf ? 'if (i > 0) s.w *= 1.35; if (a > L - 0.25) continue;' : 'if (a > L - 0.6) continue;'}
          hide = max(hide, (1.0 - smoothstep(s.w * 0.55, s.w, length(r - d * a))) * ${o.leaf ? 'smoothstep(L - 0.25, L - 0.7, a)' : 'smoothstep(L - 0.6, L - 1.5, a) * smoothstep(-0.1, 0.5, vWp.y - s.y)'}); } // low rocks and the feet of trees stay whole: a hollow ring of stone hides as much and looks broken
        // crowns open over the cells a hero is choosing among: follow the sight line down to the ground and ask it
        vec3 ray = vWp - aEye; if (${wood ? 'false' : 'ray.y < -0.05'}) { vec3 g = vWp; float h = 1.0;
          for (int i = 0; i < 3; i++) { g = aEye + ray * ((h - aEye.y) / ray.y); h = texture2D(aTint, clamp(g.xz / aSize, 0.0, 1.0)).b * 8.0 - 2.0; }
          vec2 q = g.xz / aSize; float in01 = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
          hide = max(hide, in01 * 0.97 * smoothstep(0.2, 0.75, texture2D(aTint, clamp(q, 0.0, 1.0)).g) * smoothstep(1.3, 2.3, vWp.y - h)); }
        ${o.leaf ? 'hide = max(hide, 0.97 * smoothstep(0.3, 0.8, texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).g) * smoothstep(0.1, 0.28, vWp.y - texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).b * 8.0 + 2.0)); // a fern does not hide the cell it grows in' : ''}
        if (hide > 0.1 && hide > 0.1 + 0.85 * (wn(vWp * 6.0) * 0.65 + wn(vWp * 17.0) * 0.35)) discard;` : ''}`)
      .replace('#include <color_fragment>', `
        ${o.leaf ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.78) * mix(vec3(0.84, 0.9, 0.82), vec3(1.08, 1.02, 0.92), vPhase) * mix(0.45, 1.0, vOpen);' : 'diffuseColor.rgb *= mix(0.55, 1.0, vOpen);'}
        ${o.grain ? `gAx = pow(abs(normalize(vWn)), vec3(4.0)); gAx /= gAx.x + gAx.y + gAx.z;
        vec3 stone = texture(aSoil, vec3(vWp.zy * 1.3, 1.0)).rgb * gAx.x + texture(aSoil, vec3(vWp.xz * 1.3, 1.0)).rgb * gAx.y + texture(aSoil, vec3(vWp.xy * 1.3, 1.0)).rgb * gAx.z;
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.7) * vec3(1.1, 1.0, 0.86) * clamp(dot(stone, vec3(0.3, 0.6, 0.1)) / 0.12, 0.45, 1.7); // the sky already gives it its blue` : ''}
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
          diffuseColor.rgb *= vColor.rgb; // the piece's own tint (kit.ts)
        #endif`)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * ${o.leaf ? '(vFire + vLamp)' : 'vFire'}; outgoingLight *= texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).r;\n#include <opaque_fragment>`)
      .replace('#include <lights_fragment_begin>', o.leaf ? NO_LAMPS : '#include <lights_fragment_begin>')
      .replace('#include <normal_fragment_begin>', o.leaf ? '#include <normal_fragment_begin>\nif (!gl_FrontFacing) { normal = -normal; // crowns shade as one mass: a leaf seen from behind keeps the crown\'s normal, and so must the frame its normal map is read in\n#ifdef USE_NORMALMAP_TANGENTSPACE\ntbn[2] = -tbn[2];\n#endif\n}' : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${o.grain ? `vec3 rx = texture(aRelief, vec3(vWp.zy * 1.3, 1.0)).xyz * 2.0 - 1.0, ry = texture(aRelief, vec3(vWp.xz * 1.3, 1.0)).xyz * 2.0 - 1.0, rz = texture(aRelief, vec3(vWp.xy * 1.3, 1.0)).xyz * 2.0 - 1.0;
        normal = normalize(normal + mat3(viewMatrix) * (vec3(0.0, -rx.y, rx.x) * gAx.x + vec3(ry.x, 0.0, -ry.y) * gAx.y + vec3(rz.x, -rz.y, 0.0) * gAx.z) * 0.4);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${o.moss ? `float mossy = ${o.moss.toFixed(2)} * smoothstep(0.25, 0.85, normalize(vWn).y + (wn(vWp * 2.1) - 0.5) * 0.9) * smoothstep(0.35, 0.62, wn(vWp * 0.9 + 5.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.05, 0.014), vec3(0.13, 0.16, 0.04), wn(vWp * 24.0) * 0.6 + wn(vWp * 6.0) * 0.4), mossy * 0.8); roughnessFactor = mix(roughnessFactor, 1.0, mossy);` : ''}`);
    if (o.leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0 // sun through the blade, seen from the shaded side
          float thru = pow(max(0.0, dot(normalize(vViewPosition), -directionalLights[0].direction)), 2.0) * 0.7 + 0.16;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.9, 1.05, 0.35) * directionalLights[0].color * thru * vOpen * 0.32;
        #endif`);
  };
  m.customProgramCacheKey = () => `woodland${o.leaf ? 'l' : ''}${o.melt ? 'm' : ''}${o.moss ?? ''}${o.grain ? 'g' : ''}`;
  return withHeightFogBatched(m);
}
/** The shared height fog reads instanceMatrix only; a batched piece's height is the one already worked out here. */
function withHeightFogBatched(m: THREE.MeshStandardMaterial) {
  withHeightFog(m);
  const own = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { own.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('vHfY = hfW.y;', 'vHfY = wp.y;').replace('vHfD = length((viewMatrix * hfW).xyz);', 'vHfD = length(mvPosition.xyz);'); };
  return m;
}

/** Shallow, clear, running: the bed shows through and the surface only bends the light. */
export function brookMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x1c322c, roughness: 0.13, metalness: 0, transparent: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms['aTime'] = air.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float deep; varying float vDeep; varying vec2 vRun; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = uv; vWp = position; vDeep = deep;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float aTime; varying float vDeep; varying vec2 vRun; varying vec3 vWp; ${NOISE}
      float ripple(vec2 p) { return wn(vec3(p * vec2(5.0, 2.6) - vec2(0.0, aTime * 0.9), aTime * 0.35)) * 0.6 + wn(vec3(p * vec2(11.0, 6.0) - vec2(0.0, aTime * 1.7), aTime * 0.5)) * 0.4; }`)
      .replace('#include <map_fragment>', `
        float e = 0.02, h0 = ripple(vRun); vec2 slope = vec2(ripple(vRun + vec2(e, 0.0)) - h0, ripple(vRun + vec2(0.0, e)) - h0) / e;
        float bank = 1.0 - smoothstep(0.015, 0.07, vDeep); // the edges break white over the stones
        float foam = bank * smoothstep(0.4, 0.85, wn(vec3(vWp.xz * 11.0, aTime * 0.9)) * 0.6 + wn(vec3(vWp.xz * 4.0, aTime * 0.4)) * 0.4) * 0.4;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.77, 0.74), foam * 0.75); diffuseColor.a = max(mix(0.3, 0.74, smoothstep(0.03, 0.2, vDeep)), foam * 0.8) * smoothstep(0.0, 0.02, vDeep);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.3; reflectedLight.indirectSpecular *= 0.55; // under the crowns the sun does not draw white stripes on it')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(slope.x * 0.036, 0.0, slope.y * 0.036, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => 'woodland-brook';
  return m;
}

export interface Stream { /** x, z, radius */ stones: readonly (readonly [number, number, number])[]; foot?: readonly [number, number, number] }
/** A lake at dusk: clear over its shallows, then dark; long swells and wind ripples, the sky on it and a thread of foam along the shore.
 *  `stream`: it runs south, drawn out into threads, white where it breaks on a stone and where a fall lands in it. */
export function lakeMaterial(sky: { zenith: string; horizon: string }, stream: Stream | null = null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a2a30, roughness: 0.26, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { aTime: air.time, aGlow: air.glow, uZen: { value: new THREE.Color(sky.zenith) }, uHor: { value: new THREE.Color(sky.horizon) }, ...(stream && { uStones: { value: stream.stones.map((s) => new THREE.Vector3(...s)) } }) });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float deep; varying float vDeep; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position; vDeep = deep;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float aTime; uniform vec3 uZen, uHor; ${stream ? `uniform vec3 uStones[${stream.stones.length}];` : ''} varying float vDeep; varying vec3 vWp; ${NOISE} ${FIRELIGHT}
      float swell(vec2 p) { ${stream ? 'p = vec2(p.x + sin(p.y * 0.5) * 0.35, p.y * 0.55 - aTime * 0.85); ' : ''}vec2 q = p + 0.8 * vec2(wn(vec3(p * 0.4, aTime * 0.05)), wn(vec3(p.yx * 0.4 + 9.0, aTime * 0.05)));
        return wn(vec3(q * vec2(0.55, 1.1) + aTime * vec2(0.10, 0.17), aTime * 0.12)) * 0.62 + wn(vec3(q * vec2(1.9, 3.4) - aTime * vec2(0.22, 0.31), aTime * 0.25)) * 0.27 + wn(vec3(q * 7.5 + aTime * 0.5, aTime * 0.5)) * 0.11; }
      vec2 lkSlope;`)
      .replace('#include <map_fragment>', `
        float e = 0.05, h0 = swell(vWp.xz), calm = 0.35 + 0.65 * smoothstep(0.05, 0.8, vDeep); lkSlope = vec2(swell(vWp.xz + vec2(e, 0.0)) - h0, swell(vWp.xz + vec2(0.0, e)) - h0) / e * calm;
        float rim = 1.0 - smoothstep(0.0, 0.10, vDeep), lap = sin(vDeep * 60.0 - aTime * 1.1 + wn(vec3(vWp.xz * 1.6, 2.0)) * 6.0) * 0.5 + 0.5;
        float foam = rim * smoothstep(0.45, 0.8, wn(vec3(vWp.xz * 9.0, aTime * 0.6)) * 0.55 + lap * 0.45);
        ${stream ? `{ vec2 p = vec2(vWp.x + sin(vWp.z * 0.5) * 0.35 + (wn(vec3(vWp.xz * 1.1, aTime * 0.15)) - 0.5) * 0.5, vWp.z - aTime * 1.5); float lace = wn(vec3(p * vec2(17.0, 8.0), aTime * 0.7)) * 0.6 + wn(vec3(p * vec2(34.0, 19.0), aTime)) * 0.4, white = 0.0;
          for (int i = 0; i < ${stream.stones.length}; i++) { vec3 s = uStones[i]; vec2 d = (vWp.xz - s.xy) / s.z; float l = length(d); white = max(white, smoothstep(1.75, 0.95, l) * (d.y < 0.2 ? 0.62 : 0.30)); float w = 0.75 + max(0.0, d.y) * 0.26; if (d.y > 0.0) white = max(white, exp(-pow((abs(d.x) - w) / 0.34, 2.0)) * smoothstep(6.0, 0.4, d.y) * 0.55); } // it parts round a stone and trails two white seams
          ${stream.foot ? `float b = length(vWp.xz - vec2(${stream.foot[0]}, ${stream.foot[1]})) / ${stream.foot[2].toFixed(2)}; white = max(white, smoothstep(1.25, 0.25, b)); white = max(white, 0.5 * smoothstep(2.6, 0.9, b));` : ''}
          float run = wn(vec3(p.x * 3.4, p.y * 0.55, aTime * 0.2)) * 0.55 + wn(vec3(p.x * 9.0, p.y * 1.7, 3.0)) * 0.45; white = max(white, smoothstep(0.62, 0.90, run) * 0.42 + 0.22 * smoothstep(0.30, 0.06, vDeep)); foam = max(foam, smoothstep(0.96 - white, 1.46 - white * 0.85, lace + 0.12) * 0.72); }` : ''}
        diffuseColor.rgb = mix(${stream ? 'vec3(0.018, 0.044, 0.042), vec3(0.009, 0.029, 0.034)' : 'vec3(0.045, 0.105, 0.095), vec3(0.006, 0.030, 0.040)'}, smoothstep(0.1, 1.5, vDeep)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.58), foam * 0.7);
        diffuseColor.a = max(mix(${stream ? '0.76' : '0.34'}, 0.97, smoothstep(0.02, ${stream ? '0.5' : '1.1'}, vDeep)), foam * 0.7) * smoothstep(0.0, 0.03, vDeep);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(-lkSlope.x * 0.11, 1.0, -lkSlope.y * 0.11, 0.0)).xyz);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular *= 0.05;
        { vec3 v = normalize(vWp - cameraPosition), r = reflect(v, normalize(vec3(-lkSlope.x * 0.30, 1.0, -lkSlope.y * 0.30))); float f = 0.03 + 0.97 * pow(1.0 - max(0.0, -dot(v, normalize(vec3(-lkSlope.x * 0.16, 1.0, -lkSlope.y * 0.16)))), 5.0);
          vec3 up = mix(uHor, uZen, pow(max(r.y, 0.0), 0.55)); up *= smoothstep(0.02, 0.42, r.y + (wn(vec3(r.xz * 7.0, 1.0)) - 0.5) * 0.16); // the trees round it stand in the way of the low sky
          reflectedLight.indirectSpecular += up * f * ${stream ? 'vec3(0.78, 0.90, 0.80)' : '1.5'} + firelight(vWp, normalize(vec3(-lkSlope.x * 0.9, 0.5, -lkSlope.y * 0.9))) * 0.05; diffuseColor.a = max(diffuseColor.a, f); }`);
  };
  m.customProgramCacheKey = () => `woodland-lake${stream ? JSON.stringify(stream.foot) + stream.stones.length : ''}`;
  return m;
}

/** A fire of real size: tongues on crossed cards, embers, a column of smoke and a light for the board's pool. */
export function fire(at: THREE.Vector3, seed: number, size: number, o: { smoke?: number; power?: number } = {}): Prop & { on: boolean } {
  const root = new THREE.Group(), power = o.power ?? 1; root.position.copy(at);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: { value: 0 }, s: { value: seed * 1.7 }, k: { value: power } },
    vertexShader: `attribute float aId; varying vec2 vUv; varying float vId; void main() { vUv = uv; vId = aId; float z = 0.5 + 0.6 * fract(aId * 0.618), o = ${(0.17 * size).toFixed(3)} * (1.15 - z); vec4 c = modelViewMatrix * vec4(sin(aId * 2.4) * o, 0.0, cos(aId * 2.4) * o, 1.0);
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), side = normalize(cross(up, vec3(0.0, 0.0, 1.0))); gl_Position = projectionMatrix * vec4(c.xyz + side * position.x * z + up * position.y * z, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vId; uniform float t, s, k;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vec2(vUv.x - 0.5, vUv.y); float q = s + vId * 5.3, w = n(vec2(p.x * 4.0 + q, p.y * 3.0 - t * 2.3 + q)) * 0.6 + n(vec2(p.x * 9.0 - q, p.y * 7.0 - t * 4.1)) * 0.4;
        p.x += (w - 0.5) * 0.42 * p.y; float body = 0.27 * pow(max(0.0, 1.0 - p.y), 0.8) * smoothstep(0.0, 0.2, p.y + 0.05);
        float f = pow(smoothstep(body * 1.25, 0.0, abs(p.x)), 1.4) * smoothstep(0.95, 0.35, p.y + (w - 0.5) * 0.9) * (0.7 + 0.3 * sin(t * 7.0 + q));
        gl_FragColor = vec4(mix(vec3(1.3, 0.2, 0.02), vec3(2.3, 1.25, 0.38), smoothstep(0.2, 0.95, f * (1.2 - p.y))) * f * 0.5 * k, f); }`,
  });
  const card = new THREE.PlaneGeometry(0.5 * size, 0.74 * size).translate(0, 0.33 * size, 0), n = 11, flames = new THREE.InstancedBufferGeometry();
  flames.index = card.index; flames.setAttribute('position', card.getAttribute('position')); flames.setAttribute('uv', card.getAttribute('uv')); flames.instanceCount = n;
  flames.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
  const blaze = new THREE.Mesh(flames, mat); blaze.renderOrder = 4; blaze.frustumCulled = false; root.add(blaze);
  const N = 16, pos = new Float32Array(N * 3), eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const em = new THREE.PointsMaterial({ color: new THREE.Color(2.6, 0.9, 0.22), map: softSprite(), size: 0.035 * size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), embers = new THREE.Points(eg, em); embers.frustumCulled = false; root.add(embers);
  const puffs: THREE.Sprite[] = [], S = Math.round(9 * (o.smoke ?? 1));
  for (let i = 0; i < S; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), color: 0x8d8a84, transparent: true, opacity: 0, depthWrite: false })); p.renderOrder = 5; p.raycast = () => {}; puffs.push(p); root.add(p); }
  const light = new THREE.PointLight(0xff8a3c, 1, 5.5 * size, 1.7); light.position.y = 0.5 * size; light.visible = false; root.add(light);
  const self: Prop & { on: boolean } = {
    kind: 'brazier', root, lights: [light], on: true,
    update(_dt, t) {
      root.visible = self.on; if (!self.on) { light.intensity = 0; return; }
      mat.uniforms['t']!.value = t;
      light.intensity = power * size * (4.6 + Math.sin(t * 11 + seed) * 0.4 + Math.sin(t * 23.7 + seed * 3) * 0.35 + Math.sin(t * 4.3 + seed) * 0.5);
      for (let i = 0; i < N; i++) { const k = (t * (0.24 + (i % 4) * 0.07) + i * 0.37 + seed) % 1, a = i * 2.4 + seed; pos[i * 3] = (Math.sin(a + k * 5) * 0.07 + Math.cos(a) * 0.14 * (0.4 + k)) * size; pos[i * 3 + 1] = (0.15 + k * 1.7) * size; pos[i * 3 + 2] = (Math.cos(a * 1.3 + k * 4) * 0.07 + Math.sin(a) * 0.14 * (0.4 + k)) * size; }
      (eg.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      puffs.forEach((p, i) => { const k = (t * 0.085 + i / S + seed * 0.13) % 1; p.position.set((k * 0.7 + Math.sin(t * 0.4 + i) * 0.12 * k) * size, (0.55 + k * 3.4) * size, (k * -0.35 + Math.cos(t * 0.3 + i * 2) * 0.1 * k) * size); p.scale.setScalar((0.3 + k * 1.5) * size); (p.material as THREE.SpriteMaterial).opacity = 0.17 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * (1 - k * 0.4); });
    },
    setState: async () => undefined, setHighlight: () => undefined,
    dispose() { root.removeFromParent(); card.dispose(); flames.dispose(); mat.dispose(); eg.dispose(); em.dispose(); puffs.forEach((p) => p.material.dispose()); },
  };
  return self;
}
