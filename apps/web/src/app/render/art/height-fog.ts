import * as THREE from 'three';

/**
 * Low-lying fog shared by every material of an outdoor board, and the dark that closes over the ground while a lower floor
 * is on view (`under`): the hill above the rooms and everything round them sinks into slow teal mist, never into black.
 */
export const heightFog = {
  color: { value: new THREE.Color(0xb8b3a3) },
  base: { value: 0 },
  falloff: { value: 1.2 },
  density: { value: 0 },
  /** 0 the ground on view, 1 the lower floor on view (only maps with the twilight look raise it). */
  under: { value: 0 },
  /** Cells the lower floor spans: x0, z0, x1, z1. */
  rooms: { value: new THREE.Vector4() },
  /** Where that dark begins: over a height, under another, and how far out of the rooms it closes. */
  ceiling: { value: 0.68 },
  deep: { value: -1e3 },
  spread: { value: 0.9 },
  /** What that mist is made of round an open vault, in its folds and where it catches light. */
  smoke: { value: new THREE.Color(0.008, 0.027, 0.033) },
  smokeLit: { value: new THREE.Color(0.017, 0.055, 0.064) },
  time: { value: 0 },
};
/** GLSL: how deep a world point lies in that dark, and the mist's colour there. */
export const UNDER_GLSL = /* glsl */ `
  uniform float hfUnder; uniform vec4 hfRooms; uniform float hfTime; uniform float hfCeiling; uniform float hfDeep; uniform float hfSpread; uniform vec3 hfSmoke; uniform vec3 hfSmokeLit;
  float hfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float hfNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hfHash(i), hfHash(i + vec2(1, 0)), f.x), mix(hfHash(i + vec2(0, 1)), hfHash(i + 1.), f.x), f.y); }
  float hfDark(vec3 w) {
    vec2 d = max(max(hfRooms.xy - w.xz, w.xz - hfRooms.zw), 0.);
    float out_ = length(d) + (hfSpread > 1. ? (hfNoise(w.xz * .55) - .5) * 2.4 : 0.);
    return hfUnder * max(max(smoothstep(hfCeiling, hfCeiling + .32, w.y), 1. - smoothstep(hfDeep - 2.4, hfDeep, w.y)), smoothstep(0., hfSpread, out_));
  }
  vec3 hfMist(vec3 w) {
    vec2 p = w.xz * .3 + vec2(hfTime * .03, hfTime * -.018);
    p += vec2(hfNoise(p * 1.1 + 3.), hfNoise(p * 1.1 + 11.)) * (hfSpread > 1. ? .5 : 1.3); // it curls like smoke; seen whole, from far off, it must not marble
    float n = hfNoise(p) * .5 + hfNoise(p * 2.1 + 7.) * .27 + hfNoise(p * 4.3) * .15 + hfNoise(p * 8.9) * .08;
    if (hfSpread > 1.) return mix(hfSmoke, hfSmokeLit, smoothstep(.15, 1., n)); // round an open vault it is smoke, not veins nor waves
    return mix(vec3(.0045, .017, .0215), vec3(.026, .088, .1), smoothstep(.4, .84, n));
  }`;
export const underUniforms = { hfUnder: heightFog.under, hfRooms: heightFog.rooms, hfTime: heightFog.time, hfCeiling: heightFog.ceiling, hfDeep: heightFog.deep, hfSpread: heightFog.spread, hfSmoke: heightFog.smoke, hfSmokeLit: heightFog.smokeLit };

/** Adds that fog to a material: densest at `base`, thinning with height, none right at the camera. */
export function withHeightFog<T extends THREE.Material>(m: T): T {
  // shared materials come round once per mesh; a material's own shader tweak (e.g. the headwall's see-through) runs first
  if (m.userData['hfog']) return m;
  m.userData['hfog'] = true;
  const own = m.onBeforeCompile, ownKey = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    Object.assign(sh.uniforms, { hfColor: heightFog.color, hfBase: heightFog.base, hfFalloff: heightFog.falloff, hfDensity: heightFog.density }, underUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHfP;\nvarying float vHfD;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 hfW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          hfW = instanceMatrix * hfW;
        #endif
        hfW = modelMatrix * hfW;
        vHfP = hfW.xyz;
        vHfD = length((viewMatrix * hfW).xyz);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 hfColor; uniform float hfBase; uniform float hfFalloff; uniform float hfDensity;\nvarying vec3 vHfP;\nvarying float vHfD;' + UNDER_GLSL)
      // before the tone mapping, in light and not in display colours
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        if (hfUnder > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, hfMist(vHfP), hfDark(vHfP));`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        float hf = hfDensity * (1.0 - hfUnder) * exp(-max(vHfP.y - hfBase, 0.0) * hfFalloff) * (1.0 - exp(-vHfD * 0.035));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, hfColor, clamp(hf, 0.0, 0.85));`);
  };
  m.customProgramCacheKey = () => 'hfog' + ownKey;
  return m;
}
