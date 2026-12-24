/** What a rite (RiteDef, rite.ts of the rules) does to the room it is held in: red smoke climbing out of the cup, its light, and the stains it leaves on the floor. */
import * as THREE from 'three';

const VERT = /* glsl */ `
varying vec2 vUv; varying float vEdge; uniform float uTime, uTurn;
void main() {
  vUv = uv; vec3 p = position; float h = uv.y, t = uTime * 0.9; // it leans and coils more the higher it gets
  p.xz *= 1.0 + 0.22 * sin(h * 9.0 - t * 1.7 + uTurn) * h;
  p.xz += h * vec2(0.17 * sin(h * 4.2 - t + uTurn) + 0.07 * sin(h * 9.5 - t * 1.6), 0.15 * cos(h * 3.7 - t * 0.8 + uTurn * 2.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vEdge = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform float uTime, uShare, uSurge, uTurn; varying vec2 vUv; varying float vEdge;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float value(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 a = vec2(mod(i.x, w), i.y), b = vec2(mod(i.x + 1.0, w), i.y); return mix(mix(hash(a), hash(b), f.x), mix(hash(a + vec2(0.0, 1.0)), hash(b + vec2(0.0, 1.0)), f.x), f.y); }
void main() {
  float up = clamp(vUv.y, 0.0, 1.0), x = vUv.x + uTurn * (up * 0.55 - uTime * 0.045);
  float n = 0.6 * value(vec2(x * 6.0, up * 3.2 - uTime * 0.55), 6.0) + 0.3 * value(vec2(x * 13.0, up * 7.0 - uTime * 0.95), 13.0) + 0.1 * value(vec2(x * 29.0, up * 15.0 - uTime * 1.5), 29.0);
  float veil = smoothstep(0.43 - 0.08 * uShare, 0.74, n + 0.16 * (1.0 - up));
  float body = veil * smoothstep(0.0, 0.05, up) * pow(1.0 - up, 0.8) * smoothstep(0.05, 0.75, vEdge);
  vec3 tone = mix(vec3(0.30, 0.008, 0.028), vec3(0.95, 0.10, 0.14), n * n * (1.2 - up));
  float thick = body * (0.42 + 0.38 * uShare + 0.2 * uSurge);
  gl_FragColor = vec4(tone * thick * (0.75 + 0.35 * uShare + 1.2 * uSurge), thick * 0.8); // glows and hides: over pale stone light alone would not show
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The cup of a rite: how full the clock is shows in how high the smoke stands and how far its light reaches. */
export class RiteFont {
  readonly root = new THREE.Group();
  /** Borrowed by the board's light pool, like a torch's. */
  readonly lights: THREE.PointLight[];
  private readonly shells: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private share = 0; private goal = 0; private heat = 0;

  constructor(readonly at: THREE.Vector3) {
    this.root.position.copy(at);
    this.shells = [1, -1].map((turn, i) => {
      const geo = new THREE.CylinderGeometry(i ? 0.34 : 0.2, i ? 0.13 : 0.08, 1, 28, 28, true).translate(0, 0.5, 0);
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: i * 40 }, uShare: { value: 0 }, uSurge: { value: 0 }, uTurn: { value: turn } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true }));
      m.raycast = () => {}; m.renderOrder = 6; this.root.add(m); return m;
    });
    const light = new THREE.PointLight(0xff2f45, 1, 9, 2);
    light.position.y = 0.45; light.visible = false; this.root.add(light); this.lights = [light]; // only the board's pool shines
    this.update(0, 0);
  }

  /** `now`: a game picked up halfway shows at once what it had come to. */
  set(share: number, now = false) { this.goal = Math.max(0, Math.min(1, share)); if (now) this.share = this.goal; }
  /** An offering falls in. */
  surge(k: number) { this.heat = Math.max(this.heat, k); }

  update(dt: number, t: number) {
    this.share += (this.goal - this.share) * Math.min(1, dt * 1.6);
    this.heat = Math.max(0, this.heat - dt * 0.55);
    const s = this.share, h = this.heat, high = 1.5 + 2.3 * s + 1.2 * h, wide = 0.75 + 0.75 * s + 0.35 * h;
    for (const m of this.shells) {
      m.scale.set(wide, high, wide);
      const u = m.material.uniforms; u['uTime']!.value += dt; u['uShare']!.value = s; u['uSurge']!.value = h;
    }
    const l = this.lights[0]!; l.intensity = (5 + 15 * s + 26 * h) * (0.92 + 0.08 * Math.sin(t * 2.3) * Math.sin(t * 5.1 + 1)); l.distance = 7 + 5 * s;
  }

}

/** A stain: dark and wet in the middle, a bright rim, and threads that run out of it along the joints. Four on a sheet. */
let sheet: { map: THREE.Texture; glow: THREE.Texture } | undefined;
function stains() {
  if (sheet) return sheet;
  const N = 256, paint = document.createElement('canvas'), shine = document.createElement('canvas');
  for (const c of [paint, shine]) c.width = c.height = N * 2;
  const p = paint.getContext('2d')!, g = shine.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, N * 2, N * 2);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let q = 0; q < 4; q++) {
    const cx = (q % 2 + 0.5) * N, cy = ((q >> 1) + 0.5) * N, k = [0, 1, 2].map(() => rnd() * 6.283);
    const rim = (a: number) => N * (0.29 + 0.045 * Math.sin(2 * a + k[0]!) + 0.03 * Math.sin(5 * a + k[1]!) + 0.014 * Math.sin(11 * a + k[2]!));
    const outline = (c: CanvasRenderingContext2D, grow: number) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = rim(a) + grow; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.closePath(); };
    for (let i = 0; i < 15; i++) { // the threads
      let a = i / 15 * 6.283 + rnd() * 0.3, x = cx + Math.cos(a) * rim(a) * 0.9, y = cy + Math.sin(a) * rim(a) * 0.9; const n = 4 + Math.floor(rnd() * 4), far = 0.1 + rnd() * 0.05;
      for (let j = 0; j < n; j++) {
        const x1 = x + Math.cos(a) * N * far / n * 1.35, y1 = y + Math.sin(a) * N * far / n * 1.35; if (Math.max(Math.abs(x1 - cx), Math.abs(y1 - cy)) > N * 0.48) break;
        for (const [c, tone, w] of [[p, '#7c0c1a', 7], [g, '#c02036', 2.6]] as const) { c.strokeStyle = tone; c.lineCap = 'round'; c.lineWidth = w * (1 - j / n) + 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke(); }
        x = x1; y = y1; a += (rnd() - 0.5) * 1.3;
      }
    }
    const pool = p.createRadialGradient(cx - 14, cy - 18, 6, cx, cy, N * 0.36); pool.addColorStop(0, '#8a0f1e'); pool.addColorStop(0.62, '#6d0a17'); pool.addColorStop(1, '#a3182c');
    outline(p, 0); p.fillStyle = pool; p.fill();
    outline(g, 0); g.fillStyle = '#2b0509'; g.fill(); // never a black hole in the floor, however little light there is
    outline(g, -5); g.strokeStyle = 'rgba(255,44,66,.8)'; g.lineWidth = 4; g.shadowColor = '#ff2c42'; g.shadowBlur = 18; g.stroke(); g.shadowBlur = 0;
  }
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return (sheet = { map: tex(paint), glow: tex(shine) });
}

/** One instance per stained cell; `lay` puts it on its floor, or along its flight of steps. */
export function bloodStains(cells: { x: number; y: number }[], lay: (c: { x: number; y: number }, m: THREE.Matrix4) => THREE.Matrix4): THREE.InstancedMesh {
  const { map, glow } = stains(), geo = new THREE.PlaneGeometry(1.24, 1.24).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xff2238, emissiveIntensity: 1.1, roughness: 0.14, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const quarter = new THREE.InstancedBufferAttribute(new Float32Array(cells.flatMap((c) => { const q = (c.x * 7 + c.y * 13) % 4; return [(q % 2) * 0.5, q > 1 ? 0 : 0.5]; })), 2);
  geo.setAttribute('quarter', quarter);
  mat.onBeforeCompile = (s) => { // each instance takes its own of the four
    s.vertexShader = 'attribute vec2 quarter;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = uv * 0.5 + quarter; vEmissiveMapUv = vMapUv;');
  };
  const im = new THREE.InstancedMesh(geo, mat, cells.length), m = new THREE.Matrix4(), turn = new THREE.Matrix4();
  cells.forEach((c, i) => im.setMatrixAt(i, lay(c, m).multiply(turn.makeRotationY((c.x * 3 + c.y * 5) % 4 * Math.PI / 2))));
  im.frustumCulled = false; im.renderOrder = 4; im.raycast = () => {};
  im.userData['blood'] = true;
  return im;
}
