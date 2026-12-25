import * as THREE from 'three';
import { lit } from './masonry';

/** Lava of the vault look: black crust that drifts and breaks over what is molten, painted by the shader from the place itself,
 *  so that no cell shows its edges. It shares the halls' light and clock (masonry.ts), and goes dark with the fog of war. */
export function moltenMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `
        vec2 lvHash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        float lvEdge(vec2 p) { // how far the nearest joint between two plates is
          vec2 n = floor(p), f = fract(p), near = vec2(0.); float best = 8., edge = 8.;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 r = vec2(i, j) + lvHash(n + vec2(i, j)) * .86 + .07 - f; float d = dot(r, r); if (d < best) { best = d; near = r; } }
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 r = vec2(i, j) + lvHash(n + vec2(i, j)) * .86 + .07 - f; if (dot(near - r, near - r) > 1e-4) edge = min(edge, dot(.5 * (near + r), normalize(r - near))); }
          return edge;
        }
        void main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 lvP = vLmP.xz, lvBend = vec2(lmNoise(lvP * .31 + lmTime * .011), lmNoise(lvP * .31 + 19. - lmTime * .009)) - .5;
        vec2 lvQ = lvP + lvBend * 2.4 - vec2(.03, .075) * lmTime; // the whole sheet creeps one way and bends as it goes
        float lvHot = smoothstep(.42, .74, lmNoise(lvP * .23 + lvBend + 5. + lmTime * .013) * .75 + lmNoise(lvQ * .7) * .25); // where the crust has torn open
        float lvFine = lmNoise(lvQ * 7.) * .6 + lmNoise(lvQ * 19.) * .4;
        float lvJoint = lvEdge(lvQ * vec2(.95, .72)) + (lvFine - .5) * .09, lvCrazed = lvEdge(lvQ * 2.9 + 3.) + (lvFine - .5) * .12;
        float lvWide = mix(.035, .24, lvHot), lvGlow = 1. - smoothstep(lvWide * .15, lvWide, lvJoint);
        lvGlow = max(lvGlow, (1. - smoothstep(.0, .05, lvCrazed)) * (.10 + .55 * lvHot));
        float lvRope = sin((lmNoise(lvQ * 1.1) * 5. + lvQ.y * 1.6) * 6.) * .5 + .5; // folds of skin that set as they were pushed
        float lvHigh = (smoothstep(.0, lvWide + .2, lvJoint) * .10 + lvRope * .018 + lvFine * .028) * (1. - lvGlow * .8);
        diffuseColor.rgb = mix(vec3(.0085, .0095, .011), vec3(.026, .027, .030), lvFine * .7 + lvRope * .3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.072, .098, .117), smoothstep(.6, .86, lmNoise(lvQ * .9 + 40.)) * .4 * (1. - lvHot)); // ash that has settled on it`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(.62, .95, lvFine);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(lvHigh) * r1 + dFdy(lvHigh) * r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lvHeat = lvGlow * (.62 + .38 * lvHot) * (.9 + .1 * sin(lmTime * .9 + lvBend.x * 9.));
        totalEmissiveRadiance += vec3(.30, .022, .003) * smoothstep(.0, .35, lvHeat) + vec3(.90, .184, .018) * 1.25 * smoothstep(.25, .7, lvHeat) + vec3(1., .64, .148) * 1.5 * smoothstep(.72, 1., lvHeat);
        totalEmissiveRadiance += vec3(.16, .018, .003) * (1. - smoothstep(.0, lvWide + .22, lvJoint)) * (.25 + lvHot); // the edge of a plate still glows a dull red`);
  };
  return lit(m, 'lava', 0);
}
