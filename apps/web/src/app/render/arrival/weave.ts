/**
 * The body coming into being: an outline of the dark behind the tear, then its own surface breaking through in patches, then what it carries.
 * Works on copies of the hero's materials, which go back untouched when it is done.
 */
import * as THREE from 'three';
import type { ArrivalProfile } from './profiles';
import type { Beat } from './timeline';

type Hook = (shader: THREE.WebGLProgramParametersWithUniforms, renderer: THREE.WebGLRenderer) => void;

const VERTEX = 'varying vec3 vWeave; uniform vec3 weaveAt;\n';
const PLACE = '#include <skinning_vertex>\nvWeave = (modelMatrix * vec4(transformed, 1.)).xyz - weaveAt;';
const FRAGMENT = `varying vec3 vWeave; uniform sampler3D weaveNoise; uniform vec4 weave; uniform vec3 weaveHue, weaveCore, weaveAbyss; uniform float weaveTall, weaveTime;
float weaveOut, weaveIn;
void weaveFronts() {
  vec3 p = vWeave / weaveTall;
  float up = clamp(p.y, 0., 1.);
  // plates and folds: broad patches first, thin cracks between them
  float patches = texture(weaveNoise, p * 1.1).r * .7 + texture(weaveNoise, p * 3.1).r * .3, cracks = texture(weaveNoise, p * 2.3).g;
  weaveOut = weave.x * 1.3 - (up * .2 + patches * .8) - .02; // the whole outline at once, head and all
  weaveIn = weave.y * 1.42 - (up * .35 + patches * .5 + cracks * .3) - .06;
}
`;
const CUT = '#include <clipping_planes_fragment>\nweaveFronts(); if (weaveOut < 0.) discard;';
const GLOW = `#include <emissivemap_fragment>
{
  float whole = smoothstep(0., .035, weaveIn), rim = pow(max(0., 1. - abs(dot(normalize(vViewPosition), normal))), 2.2);
  vec3 q = vWeave * 1.4; q.y += weaveTime * .55;
  float veins = pow(texture(weaveNoise, q).g, 5.) + .35 * pow(texture(weaveNoise, q * 2.6).g, 7.);
  vec3 energy = weaveAbyss + weaveHue * (rim * 1.5 + veins * .9) + weaveCore * rim * rim * rim * .7;
  float edge = exp(-max(weaveOut, 0.) * 34.) * (1. - whole) * (.05 + .95 * smoothstep(.4, .9, weave.x)), /* the first threads are dim: all rim, they would blink */ seam = exp(-abs(weaveIn) * 26.) * step(.001, 1. - weave.y);
  diffuseColor.rgb = mix(weaveAbyss, diffuseColor.rgb, whole);
  totalEmissiveRadiance = mix(energy, totalEmissiveRadiance, whole) + (weaveCore * 1.5 + weaveHue * 1.4) * edge + (weaveCore * 1.1 + weaveHue * 1.6) * seam;
  totalEmissiveRadiance += weave.z * whole * (weaveHue * (veins * .3 + rim * .1) + weaveCore * veins * veins * .2);
}`;

// the light of the blow stands right behind a cape: cloth takes its share and no more, or red burns to pink
const SPARE = `{ outgoingLight = max(outgoingLight, vec3(0.)); /* ambient light can fall below zero, and the division would turn that into a flash */ float hot = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), most = min(hot, .4 + .2 * (1. - exp(-max(0., hot - .4) * 1.5))); outgoingLight *= mix(1., most / max(hot, 1e-4), weave.w * smoothstep(.04, .2, weaveIn)); }
#include <opaque_fragment>`;

export class Weave {
  private at = new THREE.Vector3();
  private body = { value: new THREE.Vector4() };
  private worn = { value: new THREE.Vector4() };
  private time = { value: 0 };
  private swaps: { mesh: THREE.Mesh; own: THREE.Material; copy: THREE.Material; shade: [THREE.Material | undefined, THREE.Material | undefined] }[] = [];
  private spare: THREE.Material[] = [];

  /** `carried` tells the pieces it wields (weapon, shield, flasks) from the body. */
  constructor(root: THREE.Object3D, carried: (o: THREE.Object3D) => boolean, tall: number, profile: ArrivalProfile, noise: THREE.Texture) {
    const shared = {
      weaveAt: { value: this.at }, weaveNoise: { value: noise }, weaveTall: { value: tall }, weaveTime: this.time,
      weaveHue: { value: new THREE.Color(profile.hue) }, weaveCore: { value: new THREE.Color(profile.core) }, weaveAbyss: { value: new THREE.Color(profile.abyss) },
    };
    const wire = (m: THREE.Material, own: THREE.Material | null, worn: boolean) => {
      const uniforms = { ...shared, weave: worn ? this.worn : this.body };
      const hook: Hook = (s, r) => {
        own?.onBeforeCompile.call(own, s, r);
        Object.assign(s.uniforms, uniforms);
        s.vertexShader = VERTEX + s.vertexShader.replace('#include <skinning_vertex>', PLACE);
        s.fragmentShader = FRAGMENT + s.fragmentShader.replace('#include <clipping_planes_fragment>', CUT).replace('#include <emissivemap_fragment>', GLOW).replace('#include <opaque_fragment>', SPARE);
      };
      m.onBeforeCompile = hook;
      m.customProgramCacheKey = () => 'arrival:' + (own?.customProgramCacheKey() ?? '');
      return m;
    };
    const copies = new Map<string, THREE.Material>();
    const shade = [false, true].map((worn) => [wire(new THREE.MeshDepthMaterial(), null, worn), wire(new THREE.MeshDistanceMaterial(), null, worn)] as const);
    this.spare.push(...shade.flat());
    root.traverse((o) => {
      const mesh = o as THREE.Mesh, own = mesh.material as THREE.MeshStandardMaterial;
      if (!mesh.isMesh || !own.isMeshStandardMaterial) return;
      const worn = carried(mesh), key = own.uuid + worn;
      let copy = copies.get(key);
      if (!copy) { copies.set(key, copy = wire(own.clone(), own, worn)); this.spare.push(copy); }
      this.swaps.push({ mesh, own, copy, shade: [mesh.customDepthMaterial, mesh.customDistanceMaterial] });
      mesh.customDepthMaterial = shade[+worn]![0]; mesh.customDistanceMaterial = shade[+worn]![1];
    });
  }

  wear() { for (const s of this.swaps) s.mesh.material = s.copy; }
  set(b: Beat, at: THREE.Vector3, time: number) {
    this.at.copy(at); this.time.value = time;
    const spare = b.drop > 0 ? 1 : b.lid;
    this.body.value.set(b.outline, b.surface, b.veins, spare); this.worn.value.set(b.carriedOutline, b.carried, b.veins * .6, spare);
  }
  /** Gives the hero its own materials back. */
  end() {
    for (const { mesh, own, copy, shade: [depth, far] } of this.swaps) {
      if (mesh.material === copy) mesh.material = own;
      if (depth) mesh.customDepthMaterial = depth; else delete mesh.customDepthMaterial; // the shadow of its cloth
      if (far) mesh.customDistanceMaterial = far; else delete mesh.customDistanceMaterial;
    }
    this.spare.forEach((m) => m.dispose());
    this.swaps = []; this.spare = [];
  }
}
