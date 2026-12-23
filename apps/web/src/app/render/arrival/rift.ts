/** The tear in the air: a jagged slit onto the dark, its burning lips, the threads that leave it and the line it draws down to the slab. */
import * as THREE from 'three';
import { finish, LAID } from './noise';
import type { ArrivalProfile } from './profiles';

const HALF = 1.35; // reach to each side, world units
const VERTEX = `varying vec2 vP; uniform float tall;
void main() {
  vP = vec2(position.x * ${HALF.toFixed(2)}, uv.y * tall);
  vec4 base = modelMatrix * vec4(0., 0., 0., 1.);
  vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); // turns to the camera, but stays upright
  vec4 seen = viewMatrix * vec4(base.xyz + side * vP.x + vec3(0., vP.y, 0.), 1.);
  gl_Position = projectionMatrix * seen;
  // same place on the screen, but as deep as the back of the body: seen from above, a tear through its axis would swallow the head
  vec4 back = projectionMatrix * vec4(seen.xyz + normalize(seen.xyz) * min(.85, vP.y * .9), 1.);
  gl_Position.z = back.z / back.w * gl_Position.w;
}`;
const FRAGMENT = `varying vec2 vP; uniform float tall, mid, open, burn, time, seed, wander; uniform vec2 gash; uniform vec3 hue, core, abyss; uniform sampler3D noise;
float n(float a, float b, float c) { return textureLod(noise, vec3(a, b, c) + seed, 0.).r - .5; }
/** Lightning runs in straight pieces: the same noise, held between knots. */
float crack(float y, float k, float c) { float a = floor(y * k), f = fract(y * k); return mix(n(a * .137, c, .3), n((a + 1.) * .137, c, .3), f); }
void main() {
  float x = vP.x, y = vP.y, k = (y - mid) / (tall - mid), under = clamp(1. - y / mid, 0., 1.);
  float ends = k > 0. ? 1. - k : 1.; // a point above, a long thread below
  float slow = floor(time * 11.) * .071;
  float sway = n(y * .3, time * .11, .8) * .1, line = (crack(y, 3.2, slow * .15) * .34 + crack(y, 8., slow) * .13) * (.35 + .65 * gash.y) * ends * (1. - under * .55) + sway;
  float d = x - line, soft = max(0., abs(x - sway) - open * .3 * gash.x * (1. - under)); // the wide glow follows the tear, not its teeth
  // aperture: widest at the middle, each lip with its own teeth
  float lens = k > 0. ? pow(max(0., 1. - k * k), 1.3) : pow(max(0., 1. - under), 2.6);
  float teeth = .72 + (1.1 * crack(y, 11., d > 0. ? .21 : .67) + .5 * n(y * 1.3, d > 0. ? .1 : .6, time * .35)) * gash.y;
  float gap = open * (.4 * gash.x * lens * teeth + .003), out_ = abs(d) - gap;
  float reach = smoothstep(0., .22, ends) * smoothstep(-.02, .12, y), alive = burn * reach;
  // behind the tear: slow dark cloud with far lights
  float depth = textureLod(noise, vec3(x * .5, y * .35 - time * .05, time * .04 + seed), 0.).r, far = pow(textureLod(noise, vec3(x * .9 + time * .02, y * .6, .37 - time * .06), 0.).g, 6.);
  vec3 inside = abyss * (.4 + depth) + hue * (depth * depth * .055 + far * .3);
  float in_ = smoothstep(.012, -.012, out_) * smoothstep(.01, .05, gap);
  // lips
  float a = out_ > 0. ? out_ : -out_ * 1.7, calm = .8 + .5 * n(y * .3, time * .5, .1), halo = a / (.45 + 1.5 * smoothstep(-.25, .3, n(y * .4, d > 0. ? .33 : .81, time * .2))), beat_ = .75 + .5 * n(y * .9, time * .9, .1) + .3 * n(y * 4., time * 2.3, .5);
  a /= .45 + 1.5 * smoothstep(-.25, .3, n(y * 1.1, d > 0. ? .33 : .81, time * .2) + .4 * n(y * 5., d > 0. ? .5 : .2, time * .5)); // here a hair, there a wound
  // the fine grain stays on the edge itself: carried out into the glow it rules it with level lines
  vec3 light = core * exp(-a * 95.) * 1.5 * beat_ + hue * (exp(-halo * 26.) * 1.1 + exp(-soft * 7.) * (out_ > 0. ? .16 : .05)) * calm;
  light *= mix(1., .3, under); // the thread to the slab is thinner than the tear
  // threads: each leaves the tear, wanders and comes back; broken along its length, never a tube
  for (int i = 0; i < THREADS; i++) {
    float f = float(i), h = fract(f * .618 + seed), swing = sin(y * (1.6 + h * 2.2) - time * (2.2 + h * 2.) + f * 2.4);
    float at = line + (swing * .5 + n(y * .42 + f, time * .33, h) * 1.5) * wander * (.22 + .5 * h) * (.35 + .65 * lens) * open;
    float t = abs(x - at), live = smoothstep(.5, .78, textureLod(noise, vec3(y * .3 - time * .8, h, f * .13), 0.).r);
    light += (core * exp(-t * 170.) * .55 + hue * exp(-t * 48.) * .5) * live * (.35 + .65 * lens);
  }
  // dust hanging in the light, and rays of it sliding down
  float beam = textureLod(noise, vec3(x * 2.4, time * .12, seed), 0.).r, dust = textureLod(noise, vec3(x * 1.1, y * .5 + time * .22, time * .07), 0.).r;
  light += hue * smoothstep(.42, .9, beam) * dust * exp(-abs(d) * 2.6) * .16 * open;
  float veil = smoothstep(${HALF.toFixed(2)}, .55, abs(x));
  float deep = in_ * alive * .94;
  ${finish('inside / .94', 'deep', 'light * alive * veil')}
}`;

export class Rift {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private u: Record<string, THREE.IUniform>;
  constructor(profile: ArrivalProfile, noise: THREE.Texture, at: THREE.Vector3, readonly tall: number, seed: number) {
    this.u = {
      noise: { value: noise }, tall: { value: tall }, mid: { value: tall * .62 }, open: { value: 0 }, burn: { value: 0 }, time: { value: 0 }, seed: { value: seed }, wander: { value: profile.wander }, gash: { value: new THREE.Vector2(...profile.gash) },
      hue: { value: new THREE.Color(profile.hue) }, core: { value: new THREE.Color(profile.core) }, abyss: { value: new THREE.Color(profile.abyss) },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.ShaderMaterial({ ...LAID, uniforms: this.u, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { THREADS: profile.threads }, side: THREE.DoubleSide }));
    this.mesh.position.copy(at); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  set(open: number, burn: number, time: number) { this.mesh.visible = burn > .002; this.u['open']!.value = open; this.u['burn']!.value = burn; this.u['time']!.value = time; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
