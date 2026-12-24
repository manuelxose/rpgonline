/**
 * What the fog looks like. Its body comes from MistField; here it is cut into slices that follow the ground, filled with moving noise,
 * eaten away as it thins and lit by whatever burns nearby. Slices are cheap where there is no fog: they leave after one texture read.
 */
import * as THREE from 'three';
import { finish, LAID } from './noise';
import { MistField, OPEN } from './mist-field';

export const GATES = 3, TORCHES = 4, TOP = .95;
export interface Gate { at: THREE.Vector4; tint: THREE.Vector3; shock: THREE.Vector4; omen: number; /** Height the fog keeps to beside the hero, and how strictly. */ lid: THREE.Vector2 }

const VERTEX = `attribute float slice; uniform sampler3D noise; uniform float time; varying vec3 vAt; varying float vHigh, vThick;
void main() {
  float s = (slice + .5) / float(SLICES); vHigh = ${TOP.toFixed(2)} * pow(s, 1.7) + .012; vThick = ${TOP.toFixed(2)} * 1.7 * pow(s, .7) / float(SLICES);
  vAt = position; vAt.y += vHigh + (textureLod(noise, vec3(position.xz * .21, time * .05), 0.).r - .5) * .22 * smoothstep(.03, .4, vHigh); // no slice is flat
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`;
const FRAGMENT = `uniform sampler2D field; uniform sampler3D noise; uniform vec4 box; uniform vec3 air; uniform float time;
uniform vec4 torch[${TORCHES}]; uniform vec3 torchTint[${TORCHES}]; uniform vec4 gate[${GATES}]; uniform vec3 gateTint[${GATES}]; uniform vec4 shock[${GATES}]; uniform vec2 lid[${GATES}]; uniform float omen[${GATES}], thin, slabs;
varying vec3 vAt; varying float vHigh, vThick;
void main() {
  // the edge of the fog is torn by the same air that moves it
  vec3 w0 = vec3(vAt.x, vAt.y * .8 - time * .11, vAt.z) * .31; vec2 torn = vec2(textureLod(noise, w0, 0.).r, textureLod(noise, w0 + .37, 0.).r) - .5;
  vec4 f = texture(field, (vAt.xz + torn * 1.25 - box.xy) / box.zw); f.a = min(f.a, texture(field, (vAt.xz - box.xy) / box.zw).a); f.rg *= f.a;
  float body = f.r * 1.5, quick = f.g * 1.5, low = exp(-vHigh * 9.), front = 0., under = 1.; vec3 glow = vec3(0.);
  float seam = min(abs(fract(vAt.x + .5) - .5), abs(fract(vAt.z + .5) - .5)), joint = exp(-seam * seam * 2200.) * slabs;
  for (int i = 0; i < ${GATES}; i++) {
    vec2 to = vAt.xz - gate[i].xz; float r = length(to);
    if (lid[i].y > .001) under *= mix(1., exp(-max(0., vHigh - lid[i].x) * 18.), lid[i].y * smoothstep(1.75, 1.05, r)); // as far as a long haft reaches
    if (omen[i] > .001 && vHigh < .05) { // light creeping between the slabs towards the point
      float crawl = smoothstep(.52, .9, textureLod(noise, vec3(vAt.xz * 1.3 + 3.7, time * .45), 0.).r * .7 + textureLod(noise, vec3(vAt.xz * 4.1, time * .6), 0.).r * .4);
      glow += gateTint[i] * omen[i] * exp(-r * r * .9) * crawl * (joint * .9 + crawl * mix(.42, .16, slabs)) * f.a;
    }
    if (shock[i].w > .001) { // the wall of air, broken by the ground it crosses
      float a = atan(to.y, to.x), lumps = textureLod(noise, vec3(cos(a) * .9, sin(a) * .9, shock[i].z * .35 + float(i) * .3), 0.).r, off = r - shock[i].z * (.82 + .36 * lumps);
      float wall = shock[i].w * exp(-off * off * (off > 0. ? 130. : 14.)) * smoothstep(.25, .7, lumps) * f.a;
      front += wall * low; glow += gateTint[i] * wall * exp(-vHigh * 16.) * (.1 + joint * .22) * step(vHigh, .12);
    }
  }
  if (body + quick + front < .012 && dot(glow, vec3(1.)) < .004) discard;
  // fast sheet on the slabs · heavy body · loose columns that rise from it
  float top = .2 + .46 * sqrt(body), sheet = (quick * (1. + joint * .55) + front * 1.1) * low, heavy = body * smoothstep(1.05, .2, vHigh / top);
  float column = smoothstep(.56, .86, textureLod(noise, vec3(vAt.xz * .62 + torn * .4, vHigh * .22 - time * .07), 0.).r) * sqrt(body) * exp(-vHigh * 1.9) * .75;
  float d = (sheet * .8 + heavy + column) * under * thin;
  if (d < .012 && dot(glow, vec3(1.)) < .004) discard; // most of the upper slices are empty: they leave before the costly noise
  float n = .5, n2 = .5;
  vec3 q = vec3(vAt.x, vAt.y * 1.5 - time * .09, vAt.z) * .36;
  vec3 warp = vec3(textureLod(noise, q * .8 + time * .021, 0.).r, textureLod(noise, q * .8 + .4 - time * .017, 0.).r, textureLod(noise, q * .8 + .7 + time * .013, 0.).r) - .5;
  q += warp * .55;
  n = textureLod(noise, q + vec3(0., 0., time * .025), 0.).r;
  n2 = textureLod(noise, q * 2.9 - vec3(time * .05, time * .08, 0.), 0.).r;
  float shape = n * .62 + n2 * .38;
  #if OCTAVES > 2
    shape += (textureLod(noise, q * 6.7 + vec3(0., -time * .13, time * .04), 0.).r - .5) * .2;
  #endif
  float bite = mix(.6, .02, clamp(d * 1.7, 0., 1.)); // thin fog breaks up, it does not fade evenly
  d *= smoothstep(bite, bite + .42, shape) * mix(.3, 1.6, smoothstep(.3, .72, shape));
  float alpha = 1. - exp(-d * vThick * 11.);
  float hollow = mix(.45 * thin, 1.25, smoothstep(.28, .75, shape)) * (.62 + .5 * clamp(vHigh / top, 0., 1.)); // the folds of the fog keep their own shade
  vec3 light = air * hollow;
  for (int i = 0; i < ${GATES}; i++) {
    if (gate[i].w < .01) continue;
    vec3 to = gate[i].xyz - vAt; float r2 = dot(to, to), lit = 1.;
    #if OCTAVES > 3
      lit = clamp(.75 + (shape - textureLod(noise, q + normalize(to) * .09, 0.).r) * 2.6, .25, 1.6); // the side turned to the light is brighter
    #endif
    light += gateTint[i] * gate[i].w * lit * hollow / (1. + r2 * 1.5);
  }
  for (int i = 0; i < ${TORCHES}; i++) { vec3 to = torch[i].xyz - vAt; float r2 = dot(to, to), w = max(0., 1. - r2 / (torch[i].w * torch[i].w + .01)); light += torchTint[i] * hollow * w * w / (1. + r2 * 1.1); }
  light *= mix(1., .3, f.b); // a scout brings its own dark
  light /= 1. + .45 * max(light.r, max(light.g, light.b)); // the flash never burns the fog white
  ${finish('light', 'alpha', 'glow')}
}`;

export class Mist {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly gates: Gate[] = Array.from({ length: GATES }, () => ({ at: new THREE.Vector4(0, 0, 0, 0), tint: new THREE.Vector3(), shock: new THREE.Vector4(0, 0, 0, 0), omen: 0, lid: new THREE.Vector2() }));
  readonly torches = { at: Array.from({ length: TORCHES }, () => new THREE.Vector4(0, -99, 0, 1)), tint: Array.from({ length: TORCHES }, () => new THREE.Vector3()) };
  private map: THREE.DataTexture;
  private tiles: { i: number; j: number; corners: number[] }[] = [];
  private step: number;
  private wet: Uint8Array;
  private u: Record<string, THREE.IUniform>;

  /** `x`, `z`: corner of the field in the world. `thin`: 1 in a closed room, less where the open air carries the fog away. `slabs`: the floor has joints for the light to run in; bare earth has none. */
  constructor(readonly field: MistField, readonly x: number, readonly z: number, floor: Float32Array, kind: Uint8Array, slices: number, octaves: number, air: THREE.Color, thin: number, slabs: boolean, noise: THREE.Texture) {
    const { nx, nz, res } = field;
    this.map = new THREE.DataTexture(field.bytes, nx, nz);
    this.map.minFilter = this.map.magFilter = THREE.LinearFilter; this.map.needsUpdate = true;
    // a sheet over the ground the fog can reach; steps stay steps
    const at: number[] = [], STEP = Math.max(1, Math.round(res / 4)), id = new Map<number, number>();
    const vertex = (i: number, j: number) => {
      const key = j * (nx + 1) + i; let v = id.get(key);
      if (v === undefined) {
        id.set(key, v = at.length / 3);
        let y = 0, n = 0; // ground of the open cells around this corner
        for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) { const c = i + a, d = j + b, k = d * nx + c; if (c >= 0 && d >= 0 && c < nx && d < nz && kind[k] === OPEN) { y += floor[k]!; n++; } }
        at.push(x + i / res, n ? y / n : NaN, z + j / res);
      }
      return v;
    };
    for (let j = 0; j + STEP <= nz; j += STEP) for (let i = 0; i + STEP <= nx; i += STEP) {
      let open = false;
      for (let b = 0; b < STEP && !open; b++) for (let a = 0; a < STEP; a++) if (kind[(j + b) * nx + i + a] === OPEN) open = true;
      if (!open) continue;
      const v = [vertex(i, j), vertex(i + STEP, j), vertex(i, j + STEP), vertex(i + STEP, j + STEP)], known = v.map((k) => at[k * 3 + 1]!).filter((y) => !Number.isNaN(y));
      const y = known.length ? known.reduce((a, b) => a + b) / known.length : floor[j * nx + i]!;
      for (const k of v) if (Number.isNaN(at[k * 3 + 1]!)) at[k * 3 + 1] = y;
      this.tiles.push({ i: i / STEP, j: j / STEP, corners: [v[0]!, v[2]!, v[1]!, v[1]!, v[2]!, v[3]!] });
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.tiles.length * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.step = STEP; this.wet = new Uint8Array(Math.ceil(nx / STEP) * Math.ceil(nz / STEP));
    g.setAttribute('slice', new THREE.InstancedBufferAttribute(Float32Array.from({ length: slices }, (_, i) => i), 1)); // bottom to top: seen from above they blend in order
    g.instanceCount = slices;
    this.u = {
      field: { value: this.map }, noise: { value: noise }, box: { value: new THREE.Vector4(x, z, field.width, field.depth) }, air: { value: air }, time: { value: 0 },
      torch: { value: this.torches.at }, torchTint: { value: this.torches.tint }, gate: { value: this.gates.map((s) => s.at) }, gateTint: { value: this.gates.map((s) => s.tint) }, shock: { value: this.gates.map((s) => s.shock) }, omen: { value: [0, 0, 0] }, lid: { value: this.gates.map((s) => s.lid) }, thin: { value: thin }, slabs: { value: +slabs },
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LAID, uniforms: this.u, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { SLICES: slices, OCTAVES: octaves } }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }

  /** Only the tiles with fog on them, near them (its torn edge reaches further) or under a live tear are drawn: empty air costs as much as fog. */
  private lay() {
    const { step, wet, tiles, field: { nx, nz, res, bytes } } = this, w = Math.ceil(nx / step), h = Math.ceil(nz / step), side = step / res, reach = Math.ceil(.65 / side);
    wet.fill(0);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 4; if (bytes[k]! + bytes[k + 1]! > 1) wet[(j / step | 0) * w + (i / step | 0)] = 1; }
    const near = (i: number, j: number) => {
      for (let b = Math.max(0, j - reach); b <= Math.min(h - 1, j + reach); b++) for (let a = Math.max(0, i - reach); a <= Math.min(w - 1, i + reach); a++) if (wet[b * w + a]) return true;
      return this.gates.some(({ omen, shock }) => Math.hypot(this.x + (i + .5) * side - shock.x, this.z + (j + .5) * side - shock.y) < side + Math.max(omen > .001 ? 2.6 : -9, shock.w > .001 ? shock.z * 1.2 + .5 : -9));
    };
    const index = this.mesh.geometry.index!, to = index.array as Uint32Array;
    let n = 0;
    for (const t of tiles) if (near(t.i, t.j)) { to.set(t.corners, n); n += 6; }
    this.mesh.geometry.setDrawRange(0, n); index.needsUpdate = true;
  }

  /** `live`: a tear is open or about to be, so the floor may glow even without fog. */
  update(dt: number, time: number, live: boolean) {
    const before = this.field.still;
    this.field.advance(dt);
    if (!before || !this.field.still) this.map.needsUpdate = true;
    this.u['time']!.value = time;
    this.gates.forEach((g, i) => { this.u['omen']!.value[i] = g.omen; });
    this.mesh.visible = live || !this.field.still;
    if (this.mesh.visible) this.lay();
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.map.dispose(); }
}
