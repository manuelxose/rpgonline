/**
 * The loading screen's scene: the book of Gameria on an altar of the crypt we are about to see on the title. Everything that
 * happens after the click is a function of one clock, `pose(t)`, so any moment can be drawn on its own:
 *   0 the energy runs through the gilding · 1.25 BLAST: lock, strap and candles go · 1.8 the cover turns as the book rises
 *   2.3 the sheets · 4.15 the print comes alive · 4.45 into it · 5.9 END
 * Lengths are page widths. A book has its spine on x = 0, its pages on +x and its cover facing +z.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frame as framing } from '../menu-scene';

export const BLAST = 1.25, END = 5.9;

const H = 1.333, OVER = .03, THICK = .24, BOARD = .036, GUTTER = .05, HALF = 1 + THICK / 2;
const STRAP = { y: -.286 * H, tall: .185 }, LOCK = .172, TOP = THICK + BOARD, HEART = new THREE.Vector2(.483, .59);
const TILT = THREE.MathUtils.degToRad(47), AFLOAT = THREE.MathUtils.degToRad(24);
const FOV = 30, LENS = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const SHEETS = 18, COLUMNS = 26, ROWS = 6;
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const ramp = (t: number, a: number, b: number) => smooth(t, a, b);
const ease = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k < .5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2; };
/** Same numbers on every visit: the scene is composed, not thrown together. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }`;

/** Adds declarations and lines after a chunk of three's own fragment (or vertex) shader. */
function patch(material: THREE.Material, uniforms: Record<string, THREE.IUniform>, fragment: { head: string; after: Record<string, string> }, vertex?: { head: string; after: Record<string, string> }) {
  const insert = (source: string, by: { head: string; after: Record<string, string> }) =>
    by.head + '\n' + Object.entries(by.after).reduce((s, [chunk, lines]) => s.replace(`#include <${chunk}>`, `#include <${chunk}>\n${lines}`), source);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = insert(shader.fragmentShader, fragment);
    if (vertex) shader.vertexShader = insert(shader.vertexShader, vertex);
  };
  material.customProgramCacheKey = () => fragment.head + Object.values(fragment.after).join();
  return material;
}

/** Texture coordinates from where each face is, so that blocks of any size wear the same stone. */
function blockUv(g: THREE.BufferGeometry, scale: number) {
  const p = g.attributes['position']!, n = g.attributes['normal']!, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    uv[i * 2] = (x > y && x > z ? p.getZ(i) : p.getX(i)) * scale;
    uv[i * 2 + 1] = (y > x && y > z ? p.getZ(i) : p.getY(i)) * scale;
  }
  return g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Where the paper is, seen from the foot of the book: s goes from the spine to the fore edge. `open` bends it into the gutter. */
function surface(side: 1 | -1, s: number, height: number, open: number): [number, number] {
  const u = s * HALF;
  return [lerp(s, side * u - THICK / 2, open), lerp(height, height * (1 - Math.exp(-u / GUTTER)), open)];
}

/** One half of the block of pages, whose thickness changes as the sheets go by. Materials: paper, fore edge, head and tail. */
class Block {
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  private normal: THREE.BufferAttribute;
  constructor(private side: 1 | -1, printed: number, materials: THREE.Material[]) {
    const g = new THREE.BufferGeometry(), n = COLUMNS + 1, count = n * 2 + 4 + n * 4, uv: number[] = [], index: number[] = [];
    const strip = (from: number) => { for (let i = 0; i < COLUMNS; i++) { const a = from + i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
    for (let i = 0; i < n; i++) { const s = this.s(i); uv.push(s, 0, s, 1); }
    uv.push(0, 0, 0, 1, 1, 0, 1, 1);
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const s = this.s(i); uv.push(s, 0, s, 1); }
    strip(0); g.addGroup(0, index.length, 0);
    let from = index.length; index.push(n * 2, n * 2 + 2, n * 2 + 1, n * 2 + 1, n * 2 + 2, n * 2 + 3); g.addGroup(from, 6, 1);
    from = index.length; strip(n * 2 + 4); strip(n * 4 + 4); g.addGroup(from, index.length - from, 2);
    g.setIndex(index);
    g.setAttribute('position', this.at = new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('normal', this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('printed', new THREE.Float32BufferAttribute(new Float32Array(count).fill(printed), 1));
    this.mesh = new THREE.Mesh(g, materials);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  private s(i: number) { return (i / COLUMNS) ** 1.8; }
  set(height: number, open: number) {
    const n = COLUMNS + 1, { at, normal, side } = this, h = H / 2;
    this.mesh.visible = height > .002;
    for (let i = 0; i < n; i++) {
      const s = this.s(i), [x, z] = surface(side, s, height, open), [x2, z2] = surface(side, s + .01, height, open), l = Math.hypot(x2 - x, z2 - z) * side;
      for (const y of [0, 1]) {
        at.setXYZ(i * 2 + y, x, y ? h : -h, z); normal.setXYZ(i * 2 + y, -(z2 - z) / l, 0, (x2 - x) / l);
        const edge = n * 2 + 4 + y * n * 2 + i * 2;
        at.setXYZ(edge, x, y ? h : -h, 0); at.setXYZ(edge + 1, x, y ? h : -h, z);
        normal.setXYZ(edge, 0, y ? 1 : -1, 0); normal.setXYZ(edge + 1, 0, y ? 1 : -1, 0);
      }
      if (i === COLUMNS) for (let k = 0; k < 4; k++) { at.setXYZ(n * 2 + k, x, k % 2 ? h : -h, k > 1 ? z : 0); normal.setXYZ(n * 2 + k, side, 0, 0); }
    }
    at.needsUpdate = normal.needsUpdate = true;
  }
}

/** The loose sheets, each an arc that turns about the gutter. The last one carries the left half of the print on its back. */
class Sheets {
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  private normal: THREE.BufferAttribute;
  private temper: number[];
  constructor(material: THREE.Material) {
    const g = new THREE.BufferGeometry(), across = COLUMNS + 1, each = across * (ROWS + 1), uv: number[] = [], printed: number[] = [], index: number[] = [], random = dice(77);
    for (let k = 0; k < SHEETS; k++) for (let j = 0; j <= ROWS; j++) for (let i = 0; i < across; i++) {
      uv.push(i / COLUMNS, j / ROWS); printed.push(k === SHEETS - 1 ? -1 : 0);
      if (i < COLUMNS && j < ROWS) { const a = k * each + j * across + i; index.push(a, a + 1, a + across, a + across, a + 1, a + across + 1); }
    }
    g.setIndex(index);
    g.setAttribute('position', this.at = new THREE.BufferAttribute(new Float32Array(SHEETS * each * 3), 3));
    g.setAttribute('normal', this.normal = new THREE.BufferAttribute(new Float32Array(SHEETS * each * 3), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('printed', new THREE.Float32BufferAttribute(printed, 1));
    this.temper = Array.from({ length: SHEETS }, () => random() * 2 - 1);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** Sheet k is somewhere between lying on the right (0) and on the left (1). */
  static turned(k: number, t: number) { const from = 2.3 + k * .072 + (k === SHEETS - 1 ? .05 : 0); return ease(t, from, from + .8); }
  set(t: number, right: number, left: number) {
    let v = 0;
    for (let k = 0; k < SHEETS; k++) {
      const mood = this.temper[k]!, e = Sheets.turned(k, t), lift = .0012 * (e < .5 ? SHEETS - k : k + 1);
      for (let j = 0; j <= ROWS; j++) {
        // one corner goes first, as when a hand (or a gust) takes it
        const y = j / ROWS, turn = clamp(e + (y - .5) * .13 * mood * Math.sin(Math.PI * e), 0, 1);
        const bend = Math.sin(Math.PI * turn) * (1.5 * Math.cos(Math.PI * turn * .92) + .5 * mood), root = Math.PI * turn - bend * .5;
        const onRight = 1 - smooth(turn, 0, .22), onLeft = smooth(turn, .78, 1);
        for (let i = 0; i <= COLUMNS; i++, v++) {
          const s = i / COLUMNS, u = s * HALF, a = root + bend * s, straight = Math.abs(bend) < .01;
          let x = -THICK / 2 + (straight ? u * Math.cos(root) : (HALF / bend) * (Math.sin(a) - Math.sin(root)));
          let z = .02 + (straight ? u * Math.sin(root) : (HALF / bend) * (Math.cos(root) - Math.cos(a)));
          let nx = -Math.sin(a), nz = Math.cos(a);
          for (const [weight, side, height] of [[onRight, 1, right], [onLeft, -1, left]] as const) {
            if (!weight) continue;
            const [sx, sz] = surface(side, s, height, 1), [tx, tz] = surface(side, s + .01, height, 1), l = Math.hypot(tx - sx, tz - sz);
            x = lerp(x, sx, weight); z = lerp(z, sz + lift, weight);
            nx = lerp(nx, -(tz - sz) / l, weight); nz = lerp(nz, (tx - sx) / l, weight);
          }
          const beside = x + THICK / 2; // never under the paper already lying there
          z = Math.max(z, (beside > 0 ? right : left) * (1 - Math.exp(-Math.abs(beside) / GUTTER)) + lift);
          this.at.setXYZ(v, x, (y - .5) * H, z); this.normal.setXYZ(v, nx, 0, nz);
        }
      }
    }
    this.at.needsUpdate = this.normal.needsUpdate = true;
  }
}

/** Half of the strap: from its corner towards the lock over the cover, and down the side. Torn, it whips back and curls. */
class Strap {
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  private static N = 22;
  constructor(private side: 1 | -1, material: THREE.Material) {
    const g = new THREE.BufferGeometry(), N = Strap.N, uv: number[] = [], index: number[] = [];
    // rings of four: top and bottom of the face, top and bottom of the underside
    for (let i = 0; i <= N; i++) {
      const s = i / N, u = s < .25 ? .1 + s * .6 : .5 * (1 - (s - .25) / .75), real = s < .25 ? u : .5 - u, at = side > 0 ? 1 - real : real;
      uv.push(at, 1, at, 0, at, .96, at, .04);
      if (i < N) for (const [a, b] of [[0, 1], [3, 2], [2, 0], [1, 3]] as const) { const k = i * 4, [p, q] = side > 0 ? [b, a] : [a, b]; index.push(k + p, k + q, k + 4 + p, k + 4 + p, k + q, k + 4 + q); }
    }
    g.setIndex(index);
    g.setAttribute('position', this.at = new THREE.BufferAttribute(new Float32Array((N + 1) * 12), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.set(0);
  }
  /** `torn` seconds since it broke. */
  set(torn: number) {
    const { side, at } = this, N = Strap.N, thick = .016, corner = side > 0 ? 1 + OVER + .008 : -.055, reach = Math.abs(corner - .5), down = TOP + BOARD;
    const spring = torn > 0 ? 1 - Math.exp(-torn * 7) * Math.cos(torn * 16) : 0, root = Math.PI - spring * 1.75, curl = -spring * 2.6;
    let x = corner, z = TOP + .008;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      let px: number, pz: number, a: number;
      if (s < .25) { px = corner; pz = lerp(TOP - down, TOP - .012, s / .25); a = Math.PI / 2; }
      else {
        a = root + curl * (s - .25) / .75; const step = i === Math.ceil(N * .25) ? 0 : reach / (N * .75);
        x += Math.cos(a) * step * side; z += Math.sin(a) * step; px = x; pz = z;
      }
      const nx = Math.sin(a) * thick * side, nz = -Math.cos(a) * thick, sag = torn * torn * 4.6;
      for (let k = 0; k < 4; k++) at.setXYZ(i * 4 + k, px + (k < 2 ? nx : 0) + side * torn * .9, STRAP.y + (k % 2 ? -.5 : .5) * STRAP.tall - sag * Math.cos(TILT), pz + (k < 2 ? nz : 0) - sag * Math.sin(TILT) * .3);
    }
    at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.mesh.visible = torn < 1.6;
  }
}

/** Breaks a disc into cells round scattered points: each is the disc cut by the bisectors with the others. */
function fragments(radius: number, count: number) {
  const random = dice(4211), seeds = Array.from({ length: count }, (_, i) => { const a = i * 2.4 + random(), r = radius * Math.sqrt((i + .4) / count) * (.85 + random() * .2); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  return seeds.map((seed) => {
    let cell = Array.from({ length: 40 }, (_, i) => new THREE.Vector2(Math.cos(i * Math.PI / 20) * radius, Math.sin(i * Math.PI / 20) * radius));
    for (const other of seeds) {
      if (other === seed) continue;
      const normal = other.clone().sub(seed), limit = normal.dot(other.clone().add(seed).multiplyScalar(.5)), cut: THREE.Vector2[] = [];
      cell.forEach((a, i) => {
        const b = cell[(i + 1) % cell.length]!, da = normal.dot(a) - limit, db = normal.dot(b) - limit;
        if (da <= 0) cut.push(a);
        if (da * db < 0) cut.push(a.clone().lerp(b, da / (da - db)));
      });
      cell = cut;
    }
    return { seed, cell };
  });
}

/** A candle that has been burning for hours. Its colour attribute is how much of the flame shines through the wax. */
function candle(x: number, y: number, z: number, tall: number, radius: number, random: () => number) {
  const profile = [[2.1, 0], [1.9, .012], [1.35, .03], [1.08, .06]].map(([r, h]) => new THREE.Vector2(r! * radius, h!));
  for (let i = 1; i <= 16; i++) profile.push(new THREE.Vector2(radius * (1 - i * .004), lerp(.06, tall, i / 16)));
  profile.push(new THREE.Vector2(radius * .84, tall + .006), new THREE.Vector2(radius * .6, tall - .016), new THREE.Vector2(.0001, tall - .024));
  const g = new THREE.LatheGeometry(profile, 32), p = g.attributes['position']!, warm = new Float32Array(p.count * 3);
  const drips = Array.from({ length: 8 }, () => ({ a: random() * 6.283, end: tall * (.15 + random() * .75), wide: .1 + random() * .16 }));
  for (let i = 0; i < p.count; i++) {
    const py = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i));
    let grow = Math.sin(a * 3 + x * 9) * .03 + Math.sin(a * 5 + py * 14) * .02;
    for (const d of drips) {
      const off = Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a)), across = Math.exp(-((off / d.wide) ** 2));
      grow += across * (.13 * smooth(py, d.end - .03, d.end + .02) + .2 * Math.exp(-(((py - d.end) / .022) ** 2)));
    }
    if (r > radius * .8) { p.setX(i, p.getX(i) * (1 + grow)); p.setZ(i, p.getZ(i) * (1 + grow)); }
    warm[i * 3] = Math.exp(-Math.max(0, tall - py) / (.05 + radius * .9));
  }
  g.setAttribute('color', new THREE.BufferAttribute(warm, 3));
  g.computeVertexNormals();
  return g.translate(x, y, z);
}

const LENS_VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** What is not at the distance of the book blurs into discs, as in a camera. */
const FOCUS = `varying vec2 at; uniform sampler2D tScene, tDepth; uniform vec2 pixel; uniform float focus, near, far, strength;
float depth(vec2 p) { float z = texture2D(tDepth, p).r * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
float blur(float d) { return min(abs(d - focus) / d * strength, 15.); }
void main() {
  vec3 sum = min(texture2D(tScene, at).rgb, 24.); float mine = depth(at), own = blur(mine), total = 1., radius = 1.6, angle = 0.;
  for (int i = 0; i < 64; i++) {
    angle += 2.39996; radius += 1.6 / radius; if (radius > 15.) break;
    vec2 p = at + vec2(cos(angle), sin(angle)) * pixel * radius; float d = depth(p), size = blur(d);
    if (d > mine) size = min(size, own * 2.);
    sum += mix(sum / total, min(texture2D(tScene, p).rgb, 24.), smoothstep(radius - .8, radius + .8, size)); total += 1.;
  }
  gl_FragColor = vec4(sum / total, 1.);
}`;
/** The last glass: shafts from the book's light, the wave of the blast, coloured edges, vignette and grain. */
const GLASS = `varying vec2 at; uniform sampler2D tScene; uniform vec2 source; uniform float aspect, shafts, wave, kick, dark, time;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5453); }
void main() {
  vec2 away = (at - source) * vec2(aspect, 1.), q = at; float r = length(away);
  q -= normalize(away + 1e-5) / vec2(aspect, 1.) * exp(-pow((r - wave * 1.5) * 9., 2.)) * .045 * step(.001, wave) * (1. - wave);
  vec2 split = (q - .5) * (.0012 + kick * .009);
  vec3 c = vec3(texture2D(tScene, q + split).r, texture2D(tScene, q).g, texture2D(tScene, q - split).b);
  if (shafts > .001) {
    vec2 p = q, step_ = (source - q) / 34.; float left = 1.; vec3 beam = vec3(0.); p += step_ * hash(at * 931. + time);
    for (int i = 0; i < 30; i++) { beam += max(texture2D(tScene, p).rgb - .85, 0.) * left; left *= .94; p += step_; }
    c += min(beam / 30., 2.) * shafts;
  }
  vec2 v = (at - .5) * vec2(1.1, 1.); c *= mix(1., smoothstep(.86, .2, length(v)), .8 * dark);
  c += (hash(at * 517. + fract(time) * 61.) - .5) * .012;
  gl_FragColor = vec4(max(c, 0.), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class BookStage {
  /** Where the live title goes on screen while we fall into its print: how visible it is, and its size (1 fills the window). */
  title: (opacity: number, scale: number) => void = () => {};
  /** How much has loaded: the candles light one after another. */
  progress = 0;
  /** The book is awake and its mark beats. */
  awake = false;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, .2, 40);
  private world = new THREE.Group();
  /** Where the shut book lay: what breaks stays there. */
  private rest = new THREE.Group();
  private book = new THREE.Group();
  private cover = new THREE.Group();
  private spine = new THREE.Group();
  private right!: Block;
  private left!: Block;
  private sheets!: Sheets;
  private straps: Strap[] = [];
  private shards: { mesh: THREE.Mesh; way: THREE.Vector3; spin: THREE.Vector3; from: THREE.Vector3 }[] = [];
  private inner = new THREE.PointLight(0xffffff, 0, 9, 1.6);
  private candles: THREE.PointLight[] = [];
  private key = new THREE.SpotLight(0xffa55c, 0, 0, .42, .9, 2);
  private rim = new THREE.DirectionalLight(0x4fc4d6, 1.5);
  private u = { time: { value: 0 }, beat: { value: 0 }, vein: { value: 0 }, heat: { value: 0 }, inside: { value: 0 }, wake: { value: 0 }, lit: { value: 0 }, gust: { value: 0 }, spirit: { value: 0 }, since: { value: -1 },
    print: { value: null as THREE.Texture | null }, printSize: { value: new THREE.Vector2(1.9, 1.07) }, scale: { value: 900 } };
  private target?: THREE.WebGLRenderTarget;
  private soft?: THREE.WebGLRenderTarget;
  private bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .55, 1.1);
  private focus = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: LENS_VERTEX, fragmentShader: FOCUS, uniforms: { tScene: { value: null }, tDepth: { value: null }, pixel: { value: new THREE.Vector2() }, focus: { value: 3 }, near: { value: .2 }, far: { value: 40 }, strength: { value: 13 } } }));
  private glass = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: LENS_VERTEX, fragmentShader: GLASS, depthTest: false, uniforms: { tScene: { value: null }, source: { value: new THREE.Vector2(.5, .5) }, aspect: { value: 1 }, shafts: { value: 0 }, wave: { value: 0 }, kick: { value: 0 }, dark: { value: 1 }, time: { value: 0 } } }));
  private raf = 0;
  private last = 0;
  private slow = 0;
  private detail = 1;
  /** Seconds since the scene appeared and since the click (-1: not yet). */
  private time = 0;
  private opened = -1;
  private lit = 0;
  private pointer = new THREE.Vector2();
  private look = new THREE.Vector2();
  private finish = () => {};
  private picture?: HTMLImageElement;

  constructor(private canvas: HTMLCanvasElement, private fine: boolean, private scale: number) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(0x020304);
    this.scene.add(this.world);
  }

  /** Textures, scene and shaders, everything drawn once: nothing is left to prepare in the middle of the blast. */
  async build() {
    const loader = new THREE.TextureLoader(), sharp = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const load = async (path: string, colour = false, repeat = false) => {
      const t = await loader.loadAsync(`assets/${path}.webp`);
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = sharp;
      return t;
    };
    const part = async (name: string) => { const [map, normalMap, matter] = await Promise.all([load(`campaign/gameria-${name}`, true), load(`campaign/gameria-${name}-relief`), load(`campaign/gameria-${name}-matter`)]); return { map, normalMap, matter }; };
    const [cover, strap, lock, glow, back, spine, endpaper, paper, edge, edgeV, stone, stoneN, stoneR, crypt] = await Promise.all([
      part('cover'), part('strap'), part('lock'), load('campaign/gameria-glow', true), load('campaign/cover-back', true), load('campaign/spine', true), load('campaign/endpaper', true), load('campaign/page-right', true),
      load('campaign/page-edge', true, true), load('campaign/page-edge-v', true, true), load('textures/fortress/stone-color', true, true), load('textures/fortress/stone-normal', false, true), load('textures/fortress/stone-roughness', false, true),
      load('../art/citadel-plate', true),
    ]);
    this.light();
    this.altar(new THREE.MeshStandardMaterial({ map: stone, normalMap: stoneN, roughnessMap: stoneR, color: 0x6d7378, normalScale: new THREE.Vector2(.75, .75) }), crypt);
    this.bind({ cover, glow, back, spine, endpaper, paper, edge, edgeV });
    this.seal(strap, lock);
    this.air();
    this.fit();
    addEventListener('resize', this.fit);
    addEventListener('pointermove', this.point);
    this.lit = 1;
    this.renderer.setRenderTarget(this.target!); // the programs depend on what they draw to
    await this.renderer.compileAsync(this.scene, this.camera);
    for (const t of [-1, .8, BLAST + .15, 2.4, 3.4, 4.4]) { this.pose(t); this.draw(); }
    this.lit = 0;
    this.pose(-1);
  }

  // ------------------------------------------------------------------ the set
  private light() {
    const { key, rim, rest } = this;
    rest.position.set(0, .76, 0); rest.rotation.x = -TILT;
    key.position.set(-2.3, 3.1, 2.1); key.target = rest; key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = .012; key.shadow.camera.near = 1; key.shadow.camera.far = 9;
    rim.position.set(1.2, 2.6, -3.5);
    for (const [x, y, z] of [[-1.5, .95, .15], [1.55, 1.05, -.1]]) { const c = new THREE.PointLight(0xff7e33, 0, 7, 2); c.position.set(x!, y!, z!); this.candles.push(c); this.world.add(c); }
    this.world.add(rest, key, rim, new THREE.HemisphereLight(0x2c5560, 0x241109, .55));
    // what the metal reflects: the window behind, and candles on both sides
    const room = new THREE.Scene(), panel = (colour: number, power: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    panel(0x3fc7d8, 5, 1, 3, -5, 2, 4); panel(0xff8a3c, 9, -4, 2.4, 2, 1.2, 1.8); panel(0xff8a3c, 6, 4, 1.5, 1.5, 1, 1.4); panel(0x2a1a10, 1, 0, -4, 0, 9, 9); panel(0x0b1a20, 1, 0, 6, 0, 9, 9);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, .05).texture;
    this.scene.environmentIntensity = .55;
    pmrem.dispose();
    room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }

  private altar(stone: THREE.Material, crypt: THREE.Texture) {
    const random = dice(913), add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.world) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    const block = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, turn = 0) => blockUv(new RoundedBoxGeometry(w, h, d, 4, r), .8).rotateY(turn).translate(x, y, z);
    add(mergeGeometries([block(9, .4, 3.6, .05, 0, -.2, -.1), block(9, .22, 3.2, .04, 0, -.52, -.1), block(1.4, .6, .9, .03, 0, .28, -.5),
      block(.72, .34, .6, .03, -1.62, .17, -.62, .12), block(.8, .52, .62, .03, 1.68, .26, -.68, -.16)]), stone);
    // the lectern: a slab with a moulded frame, and the ledge that holds the book
    add(mergeGeometries([block(1.62, 1.72, .16, .025, 0, 0, -BOARD - .085), block(1.72, .1, .26, .025, 0, -H / 2 - OVER - .055, .02), block(1.72, .08, .2, .02, 0, .87, -BOARD - .06), block(.07, 1.7, .2, .02, -.84, 0, -BOARD - .06), block(.07, 1.7, .2, .02, .84, 0, -BOARD - .06)]), stone, this.rest);

    // candles in two groups that lead to the book, two out of focus near the camera
    const wax: THREE.BufferGeometry[] = [], flames: { x: number; y: number; z: number; size: number }[] = [];
    for (const [x, y, z, tall, r] of [[-1.24, 0, .12, .34, .062], [-1.46, 0, .36, .2, .07], [-1.62, .34, -.6, .62, .066], [-1.4, .34, -.52, .4, .05], [-1.86, .34, -.66, .36, .058], [-1.7, 0, -.02, .5, .06], [-1.22, 0, .52, .13, .055],
      [1.2, 0, .02, .46, .06], [1.42, 0, .3, .26, .072], [1.7, .52, -.66, .66, .064], [1.48, .52, -.58, .38, .054], [1.93, .52, -.7, .44, .056], [1.24, 0, .42, .15, .056], [1.72, 0, .08, .36, .05], [-1.02, 0, 1.18, .12, .06], [1.3, 0, 1.24, .17, .066]] as const) {
      wax.push(candle(x, y, z, tall, r, random)); flames.push({ x, y: y + tall - .012, z, size: .15 + random() * .05 });
    }
    add(mergeGeometries(wax), patch(new THREE.MeshPhysicalMaterial({ color: 0xcbb58e, roughness: .42, clearcoat: .25, clearcoatRoughness: .5 }), { uLit: this.u.lit, uTime: this.u.time, uSpirit: this.u.spirit },
      { head: 'varying float vWarm; uniform float uLit, uTime, uSpirit;', after: { emissivemap_fragment: 'totalEmissiveRadiance += mix((vec3(1., .3, .06) * vWarm * .55 + vec3(1., .62, .25) * pow(vWarm, 5.) * 1.3) * uLit, vec3(.05, .5, .52) * vWarm * uSpirit, uSpirit) * (.9 + .1 * sin(uTime * 11.));' } },
      { head: 'attribute vec3 color; varying float vWarm;', after: { begin_vertex: 'vWarm = color.r;' } }));
    this.world.add(this.flames(flames));

    // the crypt of the title behind, out of focus, and mist between
    const far = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.23), new THREE.ShaderMaterial({ uniforms: { map: { value: crypt }, dim: this.u.gust }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 at; uniform sampler2D map; uniform float dim; void main() { vec3 c = texture2D(map, vec2(.3 + at.x * .7, .5 + at.y * .5), 2.2).rgb; c *= smoothstep(0., .35, at.y) * smoothstep(0., .12, at.x) * smoothstep(1., .88, at.x); gl_FragColor = vec4(c * c * 1.5 + c * .5, 1.); }' }));
    far.position.set(-1.2, .55, -8);
    this.world.add(far);
  }

  private flames(list: { x: number; y: number; z: number; size: number }[]) {
    const at: number[] = [], corner: number[] = [], own: number[] = [], index: number[] = [];
    list.forEach((f, i) => { for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { at.push(f.x, f.y, f.z); corner.push(x!, y!); own.push(f.size, i / list.length, i * 1.7); } index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
    const g = new THREE.BufferGeometry().setIndex(index);
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, uniforms: { time: this.u.time, lit: this.u.lit, gust: this.u.gust, spirit: this.u.spirit },
      vertexShader: `attribute vec2 corner; attribute vec3 own; varying vec2 at; varying float on, seed; uniform float lit, gust, spirit;
        void main() { at = corner; seed = own.z; on = max(smoothstep(own.y * .9, own.y * .9 + .1, lit) * (1. - smoothstep(.75, 1., gust)), smoothstep(own.y * .7, own.y * .7 + .3, spirit));
          vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          gl_Position = projectionMatrix * viewMatrix * vec4(position + side * corner.x * own.x * .3 + vec3(sign(position.x) * corner.y * corner.y * gust * .16, corner.y * own.x * (.4 + .6 * on), 0.), 1.); }`,
      fragmentShader: `varying vec2 at; varying float on, seed; uniform float time, gust, spirit; ${NOISE}
        void main() { float y = at.y, sway = (noise(vec2(seed * 9., time * 1.6 - y)) - .5) * .9 * y + (noise(vec2(seed + 4., time * (6. + gust * 18.) - y * 2.)) - .5) * (.25 + gust) * y;
          float wide = .5 * pow(y + .02, .42) * pow(1. - y, .75) * 1.25, d = abs(at.x - sway) / max(wide, .001), body = smoothstep(1., .25, d) * smoothstep(1., .82, y);
          if (body * on < .12) discard;
          vec3 c = mix(vec3(1., .32, .05), vec3(1., .78, .38), smoothstep(.1, .8, body)); c = mix(vec3(.12, .25, 1.) * .35, c, smoothstep(.02, .24, y));
          c = mix(c, mix(vec3(.03, .5, .6), vec3(.55, 1., .95), smoothstep(.3, .95, body)), step(.001, spirit));
          gl_FragColor = vec4(c * body * on * (5. - 2.2 * y), 1.); }`,
    }));
    mesh.frustumCulled = false;
    return mesh;
  }

  // ------------------------------------------------------------------ the book
  private bind(t: { cover: { map: THREE.Texture; normalMap: THREE.Texture; matter: THREE.Texture }; glow: THREE.Texture; back: THREE.Texture; spine: THREE.Texture; endpaper: THREE.Texture; paper: THREE.Texture; edge: THREE.Texture; edgeV: THREE.Texture }) {
    const u = this.u, { book, cover, spine } = this;
    const leather = new THREE.MeshStandardMaterial({ color: 0x3a1c10, roughness: .72 }), shadowed = <T extends THREE.Object3D>(o: T) => { o.castShadow = o.receiveShadow = true; return o; };
    const face = patch(new THREE.MeshPhysicalMaterial({ map: t.cover.map, normalMap: t.cover.normalMap, normalScale: new THREE.Vector2(1.25, 1.25), color: 0xb9aba4, roughnessMap: t.cover.matter, metalnessMap: t.cover.matter, roughness: 1, metalness: .85, clearcoat: .12, clearcoatRoughness: .45 }),
      { uGlow: { value: t.glow }, uMatter: { value: t.cover.matter }, uBeat: u.beat, uVein: u.vein, uTime: u.time },
      { head: `uniform sampler2D uGlow, uMatter; uniform float uBeat, uVein, uTime; ${NOISE}`, after: { emissivemap_fragment: `
        vec4 mark = texture2D(uGlow, vMapUv); vec2 off = (vMapUv - vec2(${HEART.x}, ${HEART.y})) * vec2(1., ${H});
        float r = length(off) + (fbm(vMapUv * 9.) - .5) * .16, vein = texture2D(uMatter, vMapUv).r, front = uVein * 1.25;
        float run = smoothstep(front, front - .22, r) * step(.001, uVein), edge = exp(-pow((r - front + .04) * 13., 2.)) * step(.001, uVein);
        float flow = .55 + .7 * noise(vec2(r * 13. - uTime * 7., atan(off.y, off.x) * 5.));
        float inlay = dot(texture2D(map, vMapUv).rgb, vec3(1.));
        totalEmissiveRadiance += pow(mark.rgb, vec3(2.2)) * mark.a * mark.a * uBeat * (.12 + inlay * 1.5);
        totalEmissiveRadiance += vec3(.16, .95, .9) * vein * vein * (run * flow * 1.5 + edge * 4.);
        totalEmissiveRadiance += vec3(.05, .5, .5) * (run * .05 + edge * .3);` } });
    const plate = (g: THREE.BufferGeometry, m: THREE.Material) => shadowed(new THREE.Mesh(g, m)), wide = 1 + OVER, tall = H + OVER * 2;
    // a board: leather all round, the painting on its face and the marbled paper inside
    const board = (outside: THREE.Material, inside: THREE.Material) => {
      const g = new THREE.Group(), front = plate(new THREE.PlaneGeometry(wide, tall), outside), under = plate(new THREE.PlaneGeometry(wide - .05, tall - .05), inside);
      front.position.set(wide / 2, 0, BOARD + .0015); under.position.set(wide / 2 - .01, 0, -.0015); under.rotation.y = Math.PI;
      const core = plate(new RoundedBoxGeometry(wide, tall, BOARD, 3, .012), leather); core.position.set(wide / 2, 0, BOARD / 2);
      g.add(core, front, under);
      return g;
    };
    const lining = new THREE.MeshStandardMaterial({ map: t.endpaper, roughness: .85 });
    cover.add(board(face, lining));
    const behind = board(new THREE.MeshStandardMaterial({ map: t.back, roughness: .7 }), lining);
    behind.scale.z = -1; // its outside looks down
    // the spine: a shell that bulges, with the cords that sew the quires under the leather
    const shell = new THREE.PlaneGeometry(1, tall, 14, 90), p = shell.attributes['position']!;
    for (let i = 0; i < p.count; i++) {
      const s = p.getX(i) + .5, y = p.getY(i) / tall + .5, cord = [.17, .33, .46, .67, .815].reduce((sum, at) => sum + Math.exp(-(((y - at) / .011) ** 2)), 0);
      p.setX(i, lerp(-BOARD, THICK + BOARD, s)); p.setZ(i, Math.sin(Math.PI * s) * (.034 + cord * .012) + .004);
    }
    shell.computeVertexNormals();
    spine.add(plate(shell, new THREE.MeshStandardMaterial({ map: t.spine, roughness: .62, side: THREE.DoubleSide })));

    const paper = (map: THREE.Texture) => {
      const m = new THREE.MeshStandardMaterial({ map, roughness: .88, side: THREE.DoubleSide, color: 0xe9dcc2 });
      return patch(m, { uPrint: u.print, uPrintSize: u.printSize, uWake: u.wake, uInside: u.inside, uTime: u.time },
        { head: `varying float vPrinted; varying vec3 vBook; varying vec2 vLeaf; uniform sampler2D uPrint; uniform vec2 uPrintSize; uniform float uWake, uInside, uTime; ${NOISE}`, after: { emissivemap_fragment: `
          float gutter = exp(-abs(vBook.x + ${THICK / 2}) * 2.6);
          totalEmissiveRadiance += vec3(1., .86, .64) * uInside * (gutter * .75 + .05);
          diffuseColor.rgb *= 1. - .5 * exp(-vLeaf.x * 26.);
          vec2 q = vec2(vPrinted * vLeaf.x * ${HALF}, (vLeaf.y - .5) * ${H}), on = q / uPrintSize + .5;
          if (vPrinted != 0. && (vPrinted > 0.) == gl_FrontFacing && all(greaterThan(on, vec2(0.))) && all(lessThan(on, vec2(1.)))) {
            vec3 picture = texture2D(uPrint, on).rgb, ink = diffuseColor.rgb * mix(vec3(.05, .032, .02), vec3(1.), pow(clamp(dot(picture, vec3(.4, .5, .3)) * 2.4, 0., 1.), .6));
            float r = length(q - vec2(.42, .1)) + (fbm(q * 7.) - .5) * .34, front = uWake * 2.1, live = smoothstep(front, front - .16, r), burn = exp(-pow((r - front + .05) * 16., 2.)) * step(.001, uWake) * step(uWake, .995);
            diffuseColor.rgb = mix(ink, vec3(0.), live);
            totalEmissiveRadiance = mix(totalEmissiveRadiance, picture * 1.25, live) + mix(vec3(.2, 1., .9), vec3(1., .7, .3), noise(q * 15.)) * burn * 2.4;
          }` } },
        { head: 'attribute float printed; varying float vPrinted; varying vec3 vBook; varying vec2 vLeaf;', after: { begin_vertex: 'vPrinted = printed; vBook = position; vLeaf = uv;' } }) as THREE.MeshStandardMaterial;
    };
    const leaf = paper(t.paper), edge = new THREE.MeshStandardMaterial({ map: t.edge, roughness: .9, side: THREE.DoubleSide, color: 0xfff0d2 }), fore = new THREE.MeshStandardMaterial({ map: t.edgeV, roughness: .9, side: THREE.DoubleSide, color: 0xfff0d2 });
    this.right = new Block(1, 1, [leaf, fore, edge]); this.left = new Block(-1, 0, [leaf, fore, edge]); this.sheets = new Sheets(leaf);
    this.inner.position.set(-THICK / 2, 0, .5);
    book.add(cover, spine, behind, this.right.mesh, this.left.mesh, this.sheets.mesh, this.inner);
    this.world.add(book);
  }

  private seal(strap: { map: THREE.Texture; normalMap: THREE.Texture; matter: THREE.Texture }, lock: { map: THREE.Texture; normalMap: THREE.Texture; matter: THREE.Texture }) {
    const made = (t: typeof strap, bump: number) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(bump, bump), roughnessMap: t.matter, metalnessMap: t.matter, roughness: 1, metalness: .85 });
    const holder = new THREE.Group(); holder.position.set(-.5, 0, 0); this.rest.add(holder);
    const leather = made(strap, 1.2); leather.side = THREE.DoubleSide;
    this.straps = ([1, -1] as const).map((side) => { const s = new Strap(side, leather); holder.add(s.mesh); return s; });
    // broken iron is bright inside, and the spell shows between the pieces
    const iron = patch(new THREE.MeshStandardMaterial({ color: 0x4a423b, roughness: .55, metalness: .7 }), { uHeat: this.u.heat }, { head: 'uniform float uHeat;', after: { emissivemap_fragment: 'totalEmissiveRadiance += vec3(.2, 1., .94) * uHeat;' } });
    const random = dice(52), front = made(lock, 1.3);
    for (const { seed, cell } of fragments(LOCK, 19)) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(cell.map((c) => c.clone().sub(seed))), { depth: .034, bevelEnabled: true, bevelSize: -.0035, bevelOffset: 0, bevelThickness: .004, bevelSegments: 1 });
      const p = g.attributes['position']!, uv = g.attributes['uv']!;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + seed.x) / LOCK * .488 + .5, (p.getY(i) + seed.y) / LOCK * .488 + .5);
      const mesh = new THREE.Mesh(g, [front, iron]), from = new THREE.Vector3(.5 + seed.x, STRAP.y + seed.y, TOP + .03), out = seed.clone().normalize();
      mesh.castShadow = mesh.receiveShadow = true;
      holder.add(mesh);
      this.shards.push({ mesh, from, way: new THREE.Vector3(out.x * (1 + random() * 1.6), out.y * (.8 + random()) + .5 + random() * .9, 1.5 + random() * 2.6), spin: new THREE.Vector3(random() - .5, random() - .5, random() - .5).multiplyScalar(17) });
    }
  }

  /** Dust in the candlelight, mist, and the sparks of the blast. */
  private air() {
    const random = dice(31), N = this.fine ? 700 : 300, S = this.fine ? 900 : 350, soft = 'float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;';
    const dust = new Float32Array(N * 3), seed = new Float32Array(N), way = new Float32Array(S * 3), born = new Float32Array(S * 3);
    for (let i = 0; i < N; i++) { dust.set([(random() - .5) * 6, random() * 3.2, -2.4 + random() * 5], i * 3); seed[i] = random(); }
    for (let i = 0; i < S; i++) {
      const a = random() * 6.283, up = random(), speed = .5 + random() ** 2 * 5.2;
      way.set([Math.cos(a) * speed * .8, Math.sin(a) * speed * .8, (.15 + up) * speed * .8], i * 3); born.set([.5 + random() * 1.9, random(), random()], i * 3);
    }
    const points = (name: string, position: Float32Array, extra: Record<string, [Float32Array, number]>, vertexShader: string, fragmentShader: string, parent: THREE.Object3D) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      for (const [key, [data, size]] of Object.entries(extra)) g.setAttribute(key, new THREE.BufferAttribute(data, size));
      const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: this.u.time, lit: this.u.lit, inside: this.u.inside, since: this.u.since, vein: this.u.vein, scale: this.u.scale }, vertexShader, fragmentShader }));
      p.name = name; p.frustumCulled = false; parent.add(p);
    };
    points('dust', dust, { seed: [seed, 1] }, `attribute float seed; varying vec3 ink; uniform float time, lit, inside, vein, scale;
      void main() { vec3 p = position; p.y = mod(p.y + time * (.012 + seed * .03) + vein * vein * seed * .9, 3.2); p.x += sin(time * .21 + seed * 40.) * .16; p.z += cos(time * .17 + seed * 70.) * .16;
        float warm = exp(-pow(length(p - vec3(-1.4, .8, .2)) * 1.1, 2.)) + exp(-pow(length(p - vec3(1.5, .8, 0.)) * 1.1, 2.)), cold = exp(-length(p - vec3(0., 1.2, .3)) * 1.1);
        ink = (vec3(1., .55, .22) * (warm * 1.1 + .1) * lit + vec3(.2, .55, .6) * .09 + vec3(.3, 1., .93) * cold * (inside * .5 + vein * .7)) * (.4 + .6 * sin(time * (.5 + seed) + seed * 90.) * .5 + .3);
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = scale * (.0035 + seed * seed * .006) / -mv.z * 2.; }`,
      `varying vec3 ink; void main() { ${soft} gl_FragColor = vec4(ink * pow(1. - d, 1.6), 1.); }`, this.world);
    points('sparks', way.slice().fill(0), { way: [way, 3], born: [born, 3] }, `attribute vec3 way, born; varying vec3 ink; uniform float since, scale;
      void main() { float k = since / born.x, e = (1. - exp(-1.7 * since)) / 1.7; vec3 p = way * e + vec3(sin(since * 3. + born.y * 20.), cos(since * 2.6 + born.z * 20.), 0.) * .09 * since; p.y -= since * since * .22;
        ink = mix(vec3(.25, 1., .92), vec3(1., .66, .25), step(.72, born.z)) * (1. - k) * (1.4 + 4. * exp(-since * 3.)) * (.6 + .4 * sin(since * 30. * born.y + born.z * 50.));
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = since < 0. || k > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; gl_PointSize = scale * (.004 + .009 * born.y * born.y) / -mv.z * 2.; }`,
      `varying vec3 ink; void main() { ${soft} gl_FragColor = vec4(ink * (pow(1. - d, 2.) + .25 * (1. - d)), 1.); }`, this.rest);
    this.rest.getObjectByName('sparks')!.position.set(0, STRAP.y * .6, TOP + .05);
    for (const [x, y, z, w, h, a] of [[0, .9, -4.6, 13, 3, .55], [-1, .35, -1.9, 9, 1.3, .32], [.4, .02, 1.2, 7, .8, .16]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: this.u.time, inside: this.u.inside, lit: this.u.lit }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 at; uniform float time, inside, lit; ${NOISE} void main() { vec2 p = at * vec2(${w.toFixed(1)}, ${h.toFixed(1)}) * .8; float f = fbm(p + vec2(time * .05, -time * .02) + fbm(p * .7 - time * .03) * 1.4);
          float a = smoothstep(.35, .85, f) * smoothstep(0., .3, at.y) * smoothstep(1., .35, at.y) * smoothstep(0., .2, at.x) * smoothstep(1., .8, at.x) * ${a};
          gl_FragColor = vec4(mix(vec3(.045, .12, .14), vec3(.2, .095, .035), .45 * lit * smoothstep(.55, 0., at.y)) + vec3(.06, .3, .28) * inside * .3, a); }` }));
      m.position.set(x, y, z); this.world.add(m);
    }
  }

  // ------------------------------------------------------------------ the clock
  /** The pieces hang in the air for a moment: seconds of flight at `since` seconds after the blast. */
  private flight(since: number) {
    let sum = 0;
    for (let x = 0; x < since; x += .01) sum += .01 * (1 - .82 * smooth(x, .07, .16) * (1 - smooth(x, .42, .75)));
    return sum;
  }

  /** Everything at `t` seconds after the click; negative while it waits. */
  private pose(t: number) {
    const { u, camera, book, rest, time } = this, open = t >= 0, since = t - BLAST, charge = open ? clamp(t / BLAST, 0, 1) : 0, after = open ? Math.max(0, since) : 0;
    const beatAt = (time % 1.9) / 1.9, pulse = Math.exp(-(((beatAt - .1) / .055) ** 2)) + .6 * Math.exp(-(((beatAt - .29) / .07) ** 2));
    u.time.value = time;
    u.beat.value = open ? (.9 + charge ** 2 * 3.4) * (since > 0 ? .16 + .84 * Math.exp(-since * 4) : 1) : this.awake ? .3 + pulse * 1.5 : this.progress * .3;
    u.vein.value = open ? charge ** 1.4 : 0; // where the energy has got to
    u.heat.value = open ? ramp(t, .75, BLAST) * 3 * Math.exp(-after * 13) : 0;
    u.lit.value = this.lit * (since > 0 ? Math.exp(-since * 14) : 1);
    u.gust.value = open ? (charge ** 3 * .7 + ramp(since, 0, .08) * .3) * (1 - ramp(since, .4, .5)) : 0;
    u.spirit.value = open ? ramp(t, 1.9, 3.1) : 0;
    u.since.value = since > 0 ? this.flight(since) * 1.1 : -1;

    // ---- the shut book on its lectern, then afloat with its spine in the middle
    const lift = open ? ease(t, BLAST + .2, 3) : 0, turned = open ? 9 * ramp(t, BLAST, BLAST + .16) + 171 * ease(t, 1.75, 2.95) : 0, angle = THREE.MathUtils.degToRad(turned), over = ease(turned / 180, .25, 1);
    const stay = new THREE.Vector3(-.5, 0, 0).applyQuaternion(rest.quaternion).add(rest.position), centre = new THREE.Vector3(0, 1.35 + Math.sin(time * 1.1) * .008, .55), afloat = centre.clone().add(new THREE.Vector3(THICK / 2, 0, 0));
    book.position.lerpVectors(stay, afloat, lift);
    book.rotation.set(-lerp(TILT, AFLOAT, lift), 0, Math.sin(Math.PI * lift) * .035);
    const bow = lerp(Math.PI / 2, Math.PI, smooth(turned / 180, .1, .95));
    this.spine.rotation.y = -bow;
    this.cover.position.set(THICK * Math.cos(bow), 0, THICK * Math.sin(bow));
    this.cover.rotation.y = -angle;
    let passed = 0;
    for (let k = 0; k < SHEETS; k++) passed += Sheets.turned(k, t) / SHEETS;
    const open_ = open ? over : 0, right = lerp(THICK, THICK / 2, passed), left = THICK / 2 * smooth(passed, .1, 1);
    this.right.set(right, open_); this.left.set(left, 1);
    this.sheets.mesh.visible = t > 2.28;
    if (this.sheets.mesh.visible) this.sheets.set(t, right, left);

    // ---- what held it shut
    const fly = since > 0 ? this.flight(since) : 0, part = open ? ramp(t, .7, BLAST) * .05 : 0;
    for (const s of this.straps) s.set(fly);
    for (const { mesh, from, way, spin } of this.shards) {
      mesh.visible = fly < 1.5;
      mesh.position.copy(from).addScaledVector(way, fly * 1.15).add(new THREE.Vector3((from.x - .5) * part * 2, (from.y - STRAP.y) * part * 2, part * .1));
      mesh.position.y -= fly * fly * 3.2 * Math.cos(TILT); mesh.position.z -= fly * fly * 3.2 * Math.sin(TILT);
      mesh.rotation.set(spin.x * fly, spin.y * fly, spin.z * fly);
    }

    // ---- light: from candles to the light inside the book
    const flash = since > 0 ? Math.exp(-since * 6) : 0, inside = open ? ramp(since, 0, .25) * (1 - ramp(t, 3.7, 4.7)) : 0, flicker = (k: number) => .86 + .09 * Math.sin(time * 9.1 + k * 4) + .05 * Math.sin(time * 23.7 + k);
    u.inside.value = inside * (.9 + .1 * Math.sin(time * 6)) * (1 - .6 * over);
    this.inner.intensity = (charge ** 3 * 1.1 + flash * 5 + inside * lerp(1.3, 3, over) + ramp(t, 4, 4.6) * .5) * (open ? 1 : 0) + pulse * (this.awake && !open ? .28 : 0);
    this.inner.position.set(lerp(.48, -THICK / 2, over), lerp(.1, 0, over), lerp(TOP + .34 + inside * .3, 1.6, over));
    this.inner.color.setHex(0xa4f0f4).lerp(new THREE.Color(0xffe3b8), over);
    this.candles.forEach((c, k) => { c.intensity = Math.max(u.lit.value * 4.2, u.spirit.value * 2.2) * flicker(k * 2); c.color.setHex(u.spirit.value ? 0x46d6de : 0xff7e33); });
    this.key.intensity = (u.lit.value * 84 * flicker(5) + 5) * (1 - .4 * charge) + ramp(t, 2.4, 3.4) * 24;
    this.key.color.setHex(0xffb67c).lerp(new THREE.Color(0xffe2c0), ramp(t, 2.4, 3.4));
    this.rim.intensity = 1.5 + inside * .8;
    u.wake.value = open ? ramp(t, 4.15, 4.95) : 0;

    // ---- camera: a slow orbit, closer as it fills, thrown back by the blast, then square over the spread and into the picture
    const narrow = Math.max(1, 1.18 / camera.aspect), arrive = 1 - Math.exp(-time * .55), yaw = .24 + Math.sin(time * .13) * .05 + this.look.x * .1 - charge * .1 - after * .06, rise = .37 + Math.sin(time * .17) * .02 - this.look.y * .06 - charge * .05;
    const far = (4.7 - arrive * .5 - ramp(t, 0, BLAST) * .75 + ramp(since, 0, .3) * .5) * narrow, aim = new THREE.Vector3(.02, .9 - ramp(t, 0, BLAST) * .12, .1);
    const from = new THREE.Vector3(Math.sin(yaw) * Math.cos(rise), Math.sin(rise), Math.cos(yaw) * Math.cos(rise)).multiplyScalar(far).add(aim);
    camera.position.copy(from); camera.lookAt(aim);
    const { y: tall } = u.printSize.value, full = tall / 2 / LENS, plane = right, wait = full / .6 * 1.04, fall = ease(t, 4.45, END - .05);
    const distance = lerp(wait - ramp(t, 2.6, 4.5) * full * .06, full, fall), square = ease(t, BLAST + .45, 3.45);
    if (square > 0) {
      const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-AFLOAT, 0, 0)), normal = new THREE.Vector3(0, 0, 1).applyQuaternion(flat);
      camera.position.lerp(centre.clone().addScaledVector(normal, distance + plane), square);
      camera.quaternion.slerp(flat, square);
    }
    const shake = open ? charge ** 3 * .006 * (since < 0 ? 1 : 0) + .05 * Math.exp(-after * 6) * (since > 0 ? 1 : 0) : 0;
    camera.position.x += Math.sin(t * 71) * shake; camera.position.y += Math.sin(t * 83 + 1) * shake;
    camera.updateMatrixWorld();
    // until then too faint to see, but there, and through every size while it loads: the GPU prepares it then and not in the middle of the fall
    this.title(Math.max(.001, ramp(t, 4.75, 5.35)), open || this.awake ? full / distance : .58 + time * 2 % 1 * .42);

    const f = (this.focus.material as THREE.ShaderMaterial).uniforms, g = (this.glass.material as THREE.ShaderMaterial).uniforms, source = new THREE.Vector3(lerp(HEART.x, -THICK / 2, over), lerp((HEART.y - .5) * H, 0, over), lerp(TOP, .1, over));
    f['focus']!.value = lerp(far - .25, distance, square);
    book.updateMatrixWorld();
    source.applyMatrix4(book.matrixWorld).project(camera);
    g['source']!.value.set(source.x * .5 + .5, source.y * .5 + .5);
    g['shafts']!.value = open ? (charge ** 2 * .22 + flash * .9 + inside * .17) * (1 - ramp(t, 3.6, 4.4) * .7) : 0;
    g['wave']!.value = since > 0 && since < .75 ? since / .75 : 0;
    g['kick']!.value = flash; g['dark']!.value = 1 - fall; g['time']!.value = time % 7;
  }

  private draw() {
    const { renderer: r, target, soft } = this;
    if (!target || !soft) return;
    const f = (this.focus.material as THREE.ShaderMaterial).uniforms, g = (this.glass.material as THREE.ShaderMaterial).uniforms;
    r.setRenderTarget(target); r.render(this.scene, this.camera);
    let seen = target;
    if (this.fine) { f['tScene']!.value = target.texture; f['tDepth']!.value = target.depthTexture; r.setRenderTarget(soft); this.focus.render(r); seen = soft; }
    this.bloom.render(r, seen, seen, 0, false);
    g['tScene']!.value = seen.texture;
    r.setRenderTarget(null); this.glass.render(r);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const gap = now - this.last, dt = Math.min(.1, gap / 1000);
    this.last = now;
    // a machine that cannot keep up gets fewer pixels, never fewer effects
    this.slow = gap > 26 && gap < 400 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 20 && this.detail > .45) { this.detail *= .8; this.slow = 0; this.fit(); }
    this.time += dt;
    this.lit += clamp(this.progress - this.lit, 0, dt * .75);
    this.look.lerp(this.pointer, 1 - Math.exp(-dt * 2.5));
    if (this.opened >= 0) this.opened += dt;
    this.pose(this.opened);
    this.draw();
    if (this.opened >= END) this.finish();
  };

  /** Starts the clock of the scene. */
  play() { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }

  /** One moment on its own, with time standing still: for reduced motion and for photographs. */
  still(t = -1) { cancelAnimationFrame(this.raf); this.lit = 1; this.time = Math.max(6, this.time); this.pose(t); this.draw(); }

  /** Opens the book; resolves when we are inside the title. */
  open() { return new Promise<void>((r) => { this.finish = r; this.opened = 0; }); }

  private point = (e: PointerEvent) => { this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };

  private fit = () => {
    const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, 2200 / w) * Math.min(1, this.scale) * this.detail, pw = Math.max(1, Math.round(w * k)), ph = Math.max(1, Math.round(h * k));
    this.renderer.setPixelRatio(1); this.renderer.setSize(pw, ph, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.target?.dispose(); this.target?.depthTexture?.dispose(); this.soft?.dispose();
    this.target = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(pw, ph) });
    this.soft = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, depthBuffer: false });
    this.bloom.setSize(pw, ph);
    const f = (this.focus.material as THREE.ShaderMaterial).uniforms;
    f['pixel']!.value.set(1 / pw, 1 / ph).multiplyScalar(ph / 900);
    (this.glass.material as THREE.ShaderMaterial).uniforms['aspect']!.value = w / h;
    this.u.scale.value = ph / 2 / LENS;
    const wide = Math.min(HALF * 2 * .9, H * .9 * (w / h));
    this.u.printSize.value.set(wide, wide / (w / h));
    this.print();
  };

  /** The title as it will look, printed: the same painting and shade as .menu-screen (styles.css). */
  print(picture = this.picture) {
    this.picture = picture;
    if (!picture) return;
    const w = 1920, h = Math.round(w * innerHeight / innerWidth), canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, [x, y, sw, sh] = framing(innerWidth, innerHeight);
    canvas.width = w; canvas.height = h;
    g.fillStyle = '#090a0d'; g.fillRect(0, 0, w, h);
    g.drawImage(picture, -x / sw * w, -y / sh * h, w / sw, h / sh);
    const shade = (x2: number, y2: number, y1: number, stops: [number, string][]) => { const s = g.createLinearGradient(0, y1, x2, y2); for (const [at, colour] of stops) s.addColorStop(at, colour); g.fillStyle = s; g.fillRect(0, 0, w, h); };
    shade(0, (1 - y) / sh * h, -y / sh * h, [[0, '#090a0d'], [.07, '#090a0d00'], [.93, '#090a0d00'], [1, '#090a0d']]);
    shade(w, 0, 0, [[0, '#040608f5'], [.24, '#08080bbd'], [.45, '#0405092b'], [.64, '#04050900']]);
    this.u.print.value?.dispose();
    const t = this.u.print.value = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.renderer.initTexture(t);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.fit); removeEventListener('pointermove', this.point);
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material].flat()) if (mat) { mat.dispose(); for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v); }
    });
    for (const t of textures) t.dispose();
    this.u.print.value?.dispose(); this.scene.environment?.dispose(); this.bloom.dispose(); this.focus.dispose(); this.glass.dispose(); this.target?.dispose(); this.soft?.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}
