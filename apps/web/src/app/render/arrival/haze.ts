/** Air bending round an open tear, and the lens of a landing. Only on boards with a composer (High, Ultra), and only while someone arrives. */
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export class Haze extends ShaderPass {
  constructor(noise: THREE.Texture) {
    super(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, noise: { value: noise }, time: { value: 0 }, aspect: { value: 1 }, tear: { value: [new THREE.Vector4(), new THREE.Vector4()] }, wave: { value: [new THREE.Vector4(), new THREE.Vector4()] } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      // tear: centre, half height, strength · wave: centre, radius, strength (all in screen heights)
      fragmentShader: `uniform sampler2D tDiffuse; uniform sampler3D noise; uniform float time, aspect; uniform vec4 tear[2], wave[2]; varying vec2 vUv;
void main() {
  vec2 off = vec2(0.);
  for (int i = 0; i < 2; i++) {
    vec2 p = (vUv - tear[i].xy) * vec2(aspect, 1.) / max(tear[i].z, .001);
    float near = tear[i].w * exp(-p.x * p.x * 2.6 - p.y * p.y * .9);
    if (near > .002) { vec3 q = vec3(p * .33, time * .22); q.y -= time * .3; off += (vec2(textureLod(noise, q, 0.).r, textureLod(noise, q + .43, 0.).r) - .5) * near * tear[i].z * .13 + vec2(-p.x * exp(-p.x * p.x * 14.) * near * tear[i].z * .16, 0.); } // in the tear's own size: a small one pulled as hard as a big one smears into lines
    vec2 w = (vUv - wave[i].xy) * vec2(aspect, 1.45); // the ground seen at an angle
    float r = length(w), d = (r - wave[i].z) / .035;
    if (wave[i].w > .002) off -= normalize(w + 1e-5) * exp(-d * d) * wave[i].w * .011;
  }
  gl_FragColor = texture2D(tDiffuse, vUv + off * vec2(1. / aspect, 1.));
}` }));
    this.enabled = false;
  }
  override dispose() { super.dispose(); this.material.dispose(); }
}
