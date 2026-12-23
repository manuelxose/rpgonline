import * as THREE from 'three';
import type { Character } from './character';
import { houndClips } from './hound-clips';

let clips: THREE.AnimationClip[] | undefined; // one rig, one set for the whole pack

/** An Ash Hound: the barghest a size smaller, on all fours, its coat gone to ash and embers still alive under it. */
export function asHound(figure: Character) {
  figure.restage(clips ??= houndClips(figure.root));
  figure.root.scale.multiplyScalar(0.86);
  figure.root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m?.map) return;
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float coat = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.9) * coat * 1.5, 0.75);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float cinder = smoothstep(0.011, 0.002, coat); // the deepest creases of the coat still burn
        totalEmissiveRadiance += vec3(1.1, 0.2, 0.03) * cinder * (0.65 + 0.35 * sin(vViewPosition.x * 9.0 + vViewPosition.y * 13.0));
        totalEmissiveRadiance += vec3(0.16, 0.22, 0.32) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * (0.4 + 0.6 * smoothstep(-0.2, 0.7, normal.y)); // moonlight on its back: a pack has to read as five beasts`);
    };
    m.customProgramCacheKey = () => 'ash-hound';
  });
}

/** The barghests of the wood: dark coats on dark earth. A colder coat and sky light along their backs let each read from the map view. */
export function skylit(figure: Character) {
  figure.root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m?.map) return;
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 1.0) * dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), 0.3) * 1.35;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.26, 0.28, 0.3) * mix(0.45, 1.0, smoothstep(9.0, 18.0, length(vViewPosition))) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0) * (0.3 + 0.7 * smoothstep(-0.2, 0.7, normal.y)); // for the map view: from close by it would be a ghost's halo`);
    };
    m.customProgramCacheKey = () => 'barghest';
  });
}
