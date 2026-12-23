/** Every particle of the arrival in one draw call. Each is born once and the graphics card works out the rest of its life. */
import * as THREE from 'three';
import { finish, LAID } from './noise';

/** drawn in along a spiral · circling an axis · thrown, with drag and weight · thrown and glowing, splintered */
export const INHALE = 0, ORBIT = 1, DUST = 2, SHARD = 3;

const VERTEX = `attribute vec3 way, tint; attribute vec4 life; attribute float kind; // life: birth, length, size, floor or axis height
uniform float time, scale; varying vec4 vInk; varying float vKind, vTurn;
void main() {
  float t = time - life.x, k = t / life.y;
  vec3 p = position; float a = 0., size = life.z;
  if (k >= 0. && k < 1.) {
    if (kind < .5) { // way: axis x, height it goes to, axis z
      float s = k * k * (1.6 - .6 * k), turn = s * 2.4 + position.x * 3.; vec2 r = (position.xz - way.xz) * (1. - s), c = vec2(cos(turn - position.x * 3.), sin(turn - position.x * 3.));
      p = vec3(way.x + r.x * c.x - r.y * c.y, mix(position.y, way.y, s * s), way.z + r.x * c.y + r.y * c.x); a = smoothstep(0., .25, k) * (1. - smoothstep(.8, 1., k));
    } else if (kind < 1.5) { // way: radius, turns per second, fall
      float w = life.w + t * way.y * 6.2832, r = way.x * (1. - .55 * k) * (.8 + .2 * sin(t * 5. + position.y * 9.));
      p = vec3(position.x + cos(w) * r, position.y - way.z * t, position.z + sin(w) * r); a = smoothstep(0., .2, k) * (1. - k);
    } else {
      float drag = kind < 2.5 ? 2.6 : 1.5, g = kind < 2.5 ? .7 : 5.; float e = (1. - exp(-drag * t)) / drag;
      p = position + way * e; p.y -= g * t * t * .5; p.y = max(p.y, life.w + .015);
      if (kind < 2.5) { size *= 1. + 1.9 * k; a = smoothstep(0., .08, k) * pow(1. - k, 1.6); } else a = pow(1. - k, .7);
    }
  }
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = a > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
  gl_PointSize = min(90., size * scale / -mv.z);
  vInk = vec4(tint, a); vKind = kind; vTurn = life.x * 91. + t * 5.;
}`;
const FRAGMENT = `varying vec4 vInk; varying float vKind, vTurn;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q), a = 0.; vec3 glow = vec3(0.);
  if (vKind > 2.5) { float c = cos(vTurn), s = sin(vTurn); q = mat2(c, -s, s, c) * q; float d = q.x * q.x * 26. + q.y * q.y * 3.2; glow = vInk.rgb * vInk.a * exp(-d) * smoothstep(1., .7, r) * 1.25; }
  else if (vKind > 1.5) a = vInk.a * exp(-r * 3.) * smoothstep(1., .6, r) * .34;
  else { if (r > 1.) discard; glow = vInk.rgb * vInk.a * (exp(-r * 14.) * 1.6 + exp(-r * 3.) * .22 * (1. - r)); }
  ${finish('vInk.rgb', 'a', 'glow')}
}`;

export class Motes {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private at: THREE.BufferAttribute;
  private way: THREE.BufferAttribute;
  private tint: THREE.BufferAttribute;
  private life: THREE.BufferAttribute;
  private kind: THREE.BufferAttribute;
  private next = 0;
  private first = -1;
  private count = 0;
  private until = 0;
  constructor(readonly size: number) {
    const g = new THREE.BufferGeometry(), add = (name: string, n: number) => { const a = new THREE.BufferAttribute(new Float32Array(size * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.at = add('position', 3); this.way = add('way', 3); this.tint = add('tint', 3); this.life = add('life', 4); this.kind = add('kind', 1);
    (this.life.array as Float32Array).fill(-99);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...LAID, uniforms: { time: { value: 0 }, scale: { value: 1 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT }));
    this.points.frustumCulled = false; this.points.renderOrder = 7; this.points.visible = false;
  }
  add(kind: number, x: number, y: number, z: number, wx: number, wy: number, wz: number, tint: THREE.Color, light: number, birth: number, life: number, size: number, floor = 0) {
    const n = this.next; this.next = (n + 1) % this.size;
    this.at.setXYZ(n, x, y, z); this.way.setXYZ(n, wx, wy, wz); this.tint.setXYZ(n, tint.r * light, tint.g * light, tint.b * light); this.life.setXYZW(n, birth, life, size, floor); this.kind.setX(n, kind);
    if (this.first < 0) this.first = n;
    this.count++; this.until = Math.max(this.until, birth + life);
  }
  update(time: number, scale: number) {
    if (this.count) {
      for (const a of [this.at, this.way, this.tint, this.life, this.kind]) {
        a.clearUpdateRanges();
        if (this.first + this.count <= this.size) a.addUpdateRange(this.first * a.itemSize, this.count * a.itemSize); // a batch that wraps round sends it all
        a.needsUpdate = true;
      }
      this.first = -1; this.count = 0;
    }
    const u = this.points.material.uniforms;
    u['time']!.value = time; u['scale']!.value = scale;
    this.points.visible = time < this.until;
  }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.points.material.dispose(); }
}
