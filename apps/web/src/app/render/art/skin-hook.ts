/** Moves the vertices of a skinned mesh after its bones have, in the picture and in every shadow. Several may do so on one mesh: each adds its own lines. */
import * as THREE from 'three';

type Uniforms = Record<string, THREE.IUniform>;
type Hook = (s: THREE.WebGLProgramParametersWithUniforms, r: THREE.WebGLRenderer) => void;
const own = (m: THREE.Material) => m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? m.onBeforeCompile.toString() : m.customProgramCacheKey();

/** What a hook adds only to the picture: `drawn` once the vertex is on the screen, and lines before `main` and after the normal map in the fragments. */
export interface Seen { drawn?: string; head?: string; relief?: string }

/** `place` runs on `transformed`, `tilt` on `objectNormal`, both in the space of the mesh. Gives back what lets the shadow materials go. */
export function onSkin(mesh: THREE.Mesh, name: string, head: string, place: string, tilt: string, uniforms: Uniforms, seen: Seen = {}): () => void {
  const wrap = (m: THREE.Material) => {
    const was = m.onBeforeCompile as Hook, key = name + ':' + own(m);
    m.onBeforeCompile = (s: Parameters<Hook>[0], r: THREE.WebGLRenderer) => {
      was.call(m, s, r); Object.assign(s.uniforms, uniforms);
      s.vertexShader = head + s.vertexShader.replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n' + tilt).replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + place);
      if (seen.drawn) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#if defined(STANDARD)\n' + seen.drawn + '\n#endif\n');
      if (seen.relief && s.fragmentShader.includes('#include <normal_fragment_maps>')) s.fragmentShader = seen.head + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + seen.relief);
    };
    m.customProgramCacheKey = () => key;
  };
  wrap(mesh.material as THREE.Material); const made: THREE.Material[] = [];
  if (!mesh.customDepthMaterial) made.push(mesh.customDepthMaterial = new THREE.MeshDepthMaterial()); if (!mesh.customDistanceMaterial) made.push(mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial());
  wrap(mesh.customDepthMaterial); wrap(mesh.customDistanceMaterial);
  return () => made.forEach((m) => m.dispose());
}
