/**
 * Waterfalls (Hito 06). A map paints `|` where a fall lands; the water comes from the nearest higher water cell behind it
 * (up to three cells back, so a fall can arc over a ledge and leave a dry path behind its curtain). Each run of landing cells
 * gets a sheet (a back layer and a front one: glassy at the curl, torn and white lower down, streaks accelerating as they
 * drop), a churning foam field on the pool that spreads foam drift and ripple rings and dies away with distance (the still
 * pool), spray rising and drifting downstream, and lily pads on the calm shallows. Where the river enters the board from
 * higher up, a rock headwall stands off the edge and a tall veil pours from it into the board. Built once per map.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import { buildCascade } from './cascade';
import { rockSurface, sliced, SOAKED } from './fortress';
import { castlePlan } from './modelled-castle';
import { buildModelledRiver } from './river-model';
import { fbm, softSprite } from './textures';

const WET = new Set(['water', 'deep', 'falls']);
const surface = (map: GameMap, x: number, y: number) => map.groundY(x, y) - 0.05;

/** Where a river enters the board from above (its edge cells sit well above the board's lowest water): north or south only. */
export function riverSource(map: GameMap): { edge: 'N' | 'S'; x: number; width: number; y: number } | null {
  const W = map.width, H = map.height;
  let low = Infinity;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (WET.has(map.terrainAt(x, y).kind)) low = Math.min(low, map.levelAt(x, y));
  const edge = (row: number) => {
    const xs: number[] = [];
    for (let x = 0; x < W; x++) if (WET.has(map.terrainAt(x, row).kind)) xs.push(x);
    if (!xs.length) return null;
    const lv = Math.max(...xs.map((x) => map.levelAt(x, row)));
    return { x: (xs[0]! + xs[xs.length - 1]! + 1) / 2, width: xs[xs.length - 1]! - xs[0]! + 1, level: lv, y: lv * 0.5 - 0.05 };
  };
  const n = edge(0), s = edge(H - 1);
  const hi = n && (!s || n.level > s.level) ? { ...n, edge: 'N' as const } : s ? { ...s, edge: 'S' as const } : null;
  return hi && hi.level - low >= 2 ? hi : null;
}

/** Where the water of a `falls` cell comes from: the nearest higher water behind it, up to three cells back (`k`). */
function fallSource(map: GameMap, x: number, y: number) {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) for (let k = 1; k <= 3; k++) {
    const sx = x - dx * k, sy = y - dy * k;
    if (!map.inBounds(sx, sy)) break;
    if (WET.has(map.terrainAt(sx, sy).kind) && map.levelAt(sx, sy) > map.levelAt(x, y)) return { dx, dy, k };
  }
  return null;
}

/** Every cell a fall passes over (as y * width + x): its source, the ledge behind its curtain and where it lands. Nothing
 *  solid may be laid there: the sheet and the way behind it are the map's. */
export function fallPaths(map: GameMap): Set<number> {
  const out = new Set<number>();
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const s = map.terrainAt(x, y).kind === 'falls' && fallSource(map, x, y);
    if (s) for (let i = 0; i <= s.k; i++) out.add((y - s.dy * i) * map.width + x - s.dx * i);
  }
  return out;
}

export interface FallGate { gate: string; /** Middle of the gateway, on the outer face of its wall at the height of its floor. */ at: THREE.Vector3; dir: THREE.Vector3; half: number; rise: number; /** Height of the water over it. */ lip: number }
/** Gates behind a fall: a tunnel from the pool, through the curtain, to the room behind the gate. While it is open the water parts before it. */
export function fallGates(map: GameMap): FallGate[] {
  const out: FallGate[] = [];
  for (const l of map.def.links ?? []) {
    if (l.kind !== 'tunnel' || !l.gate) continue;
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      let k = 1;
      // from the pool back through the falling water to the gate
      const feet = l.cells.filter((c) => {
        let n = 1;
        while (map.inBounds(c.x - dx * n, c.y - dy * n) && map.terrainAt(c.x - dx * n, c.y - dy * n).kind === 'falls') n++;
        const found = n > 1 && map.char(c.x - dx * n, c.y - dy * n) === 'G';
        if (found) k = n;
        return found;
      });
      if (!feet.length) continue;
      const mean = (v: 'x' | 'y') => feet.reduce((a, c) => a + c[v], 0) / feet.length, g = { x: feet[0]!.x - dx * k, y: feet[0]!.y - dy * k };
      out.push({ gate: l.gate, at: new THREE.Vector3(mean('x') + 0.5 - dx * (k - 0.5), map.groundY(g.x, g.y), mean('y') + 0.5 - dy * (k - 0.5)), dir: new THREE.Vector3(dx, 0, dy), half: feet.length / 2, rise: 2.4, lip: map.surfaceY(g.x, g.y, 1) });
    }
  }
  return out;
}

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= .5; } return s; }`;

interface SheetSpec { lip: THREE.Vector3; dir: THREE.Vector3; width: number; drop: number; reach: number; seed: number; bare?: boolean; channel?: number; led?: boolean; /** Out of a wall, not of the river. */ spout?: boolean }

/** A falling sheet: a flat tongue on the upper water, then a parabola from the lip to the landing; uv.x across, `fall` 0→1 down. */
function sheetGeometry({ lip, dir, width, drop, reach, seed }: SheetSpec, tongue = 0.7) {
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const path: { d: number; y: number }[] = [];
  for (let i = 0; i <= 4; i++) path.push({ d: -tongue * (1 - i / 4), y: 0.015 });
  for (let i = 1; i <= 24; i++) { const t = i / 24; path.push({ d: reach * t, y: -drop * t * t }); }
  const len = [0];
  for (let i = 1; i < path.length; i++) len.push(len[i - 1]! + Math.hypot(path[i]!.d - path[i - 1]!.d, path[i]!.y - path[i - 1]!.y));
  const total = len[len.length - 1]!, nc = Math.max(6, Math.round(width * 7));
  const pos: number[] = [], uv: number[] = [], fall: number[] = [], idx: number[] = [];
  const wob = (u: number) => Math.sin(u * width * 4.1 + seed) * 0.5 + Math.sin(u * width * 9.7 + seed * 2.3) * 0.25;
  path.forEach(({ d, y }, i) => {
    const t = Math.max(0, d / Math.max(reach, 0.01)), f = len[i]! / total;
    for (let j = 0; j <= nc; j++) {
      const u = j / nc, spread = (u - 0.5) * width * (1 + 0.14 * t * t);
      // separate streams bulge forward as they fall
      const out = d + wob(u) * 0.16 * t * t;
      pos.push(lip.x + dir.x * out + side.x * spread, lip.y + y, lip.z + dir.z * out + side.z * spread);
      uv.push(u, f);
      fall.push(f);
    }
  });
  for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < nc; j++) {
    const a = i * (nc + 1) + j, b = a + nc + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 1));
  g.setIndex(idx);
  return { geometry: g, lipAt: len[4]! / total, length: total };
}

function sheetMaterial(light: number, width: number, lipAt: number, length: number, back: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uLight: { value: light * (back ? 0.62 : 1) }, uWidth: { value: width }, uLip: { value: lipAt }, uLen: { value: length },
      uDeep: { value: new THREE.Color(back ? 0x2c4a4c : 0x5f8584) }, uFoam: { value: new THREE.Color(0xe9efec) }, uAlpha: { value: back ? 0.7 : 1 },
    }]),
    vertexShader: /* glsl */ `
      attribute float fall;
      varying vec2 vUv; varying float vFall;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vFall = fall;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight, uWidth, uLip, uLen, uAlpha; uniform vec3 uDeep, uFoam;
      varying vec2 vUv; varying float vFall;
      #include <fog_pars_fragment>
      ${NOISE}
      void main() {
        float across = vUv.x * uWidth, s = vUv.y * uLen;
        float down = smoothstep(uLip, 1., vFall), speed = 1.1 + down * 3.2;
        float ribbons = fbm(vec2(across * 2.4, s * .1 - uTime * .2));        // where the water runs thicker, shifting slowly
        float st = fbm(vec2(across * 7., s * .26 - uTime * speed));          // long streaks, faster the further they fall
        float clumps = noise(vec2(across * 3., s * 1.1 - uTime * (2. + down * 3.))); // torn clumps lower down
        float aer = clamp(down * .62 + (st - .5) * 1.1 * (.35 + down) + (clumps - .5) * .55 * down + (ribbons - .5) * .7, 0., 1.);
        vec3 col = mix(uDeep, uFoam, smoothstep(.12, .88, aer));
        col += uFoam * .45 * exp(-pow((vFall - uLip) * 26., 2.)); // the glassy curl catches the light
        col *= uLight;
        float edge = min(across, uWidth - across);
        float rag = noise(vec2(s * .9 - uTime * 1.5, across * .7));
        float a = mix(.34, .96, smoothstep(.05, .75, aer)) * smoothstep(0., .12 + rag * .38, edge);
        a *= smoothstep(0., uLip * .8, vFall) * (1. - smoothstep(.975, 1., vFall));
        gl_FragColor = vec4(col, a * uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  });
}

/** The pool's foam: boiling where the water lands, drifting downstream, rings spreading out and fading (the still pool). */
function foamMaterial(segs: THREE.Vector4[], dirs: THREE.Vector2[], light: number, great: number[], feet: number[]) {
  const N = 12, pad = <T>(a: T[], fill: T) => [...a, ...Array(N).fill(fill)].slice(0, N); // shortcut: the first twelve falls of a map foam, raise N if one has more
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uLight: { value: light }, uGreat: { value: pad(great, 0) }, uCount: { value: Math.min(N, segs.length) }, uFoot: { value: pad(feet, 0) },
      uSeg: { value: pad(segs, new THREE.Vector4()) }, uDir: { value: pad(dirs, new THREE.Vector2(0, 1)) }, uFoam: { value: new THREE.Color(0xe6ece8) },
    }]),
    vertexShader: /* glsl */ `
      varying vec2 vW; varying float vH;
      #include <fog_pars_vertex>
      void main() {
        vW = position.xz; vH = position.y;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight; uniform int uCount; uniform float uGreat[${N}], uFoot[${N}]; uniform vec4 uSeg[${N}]; uniform vec2 uDir[${N}]; uniform vec3 uFoam;
      varying vec2 vW; varying float vH;
      #include <fog_pars_fragment>
      ${NOISE}
      void main() {
        float boil = 0., ring = 0., drift = 0.;
        for (int i = 0; i < ${N}; i++) {
          if (i >= uCount) break;
          if (abs(vH - uFoot[i]) > .7) continue; // the river above does not boil for the pool below
          vec2 a = uSeg[i].xy, ab = uSeg[i].zw - a, dir = uDir[i];
          vec2 dp = vW - (a + ab * clamp(dot(vW - a, ab) / dot(ab, ab), 0., 1.));
          float down = dot(dp, dir), lat = dot(vW, vec2(dir.y, -dir.x));
          float d = length(dp) + max(0., -down) * 1.5; // behind the curtain the foam dies at once
          float n = fbm(vec2(lat * 2.2, d * 1.6 - uTime * .9)), n2 = noise(vW * 5. + vec2(uTime * .7, -uTime * .5));
          boil = max(boil, exp(-d * 1.5) * smoothstep(.3, .72, n * .8 + n2 * .4 + exp(-d * 2.) * .6) + exp(-d * 5.) * .5);
          ring += exp(-d * .5) * pow(.5 + .5 * sin(d * 6. - uTime * 2.2 + n * 2.), 8.) * .35;
          drift += step(0., down) * exp(-d * .45) * smoothstep(.66, .84, fbm(vec2(lat * 2.2, down * .5 - uTime * .3)));
          if (uGreat[i] > 0.) { // a great fall: the pool seethes, and rafts of foam ride the current down the gorge
            float churn = fbm(vW * 2.6 + vec2(n2, n) * 1.6 - dir * uTime * 1.3), web = abs(fbm(vW * 1.7 - dir * uTime * .75 + n * .6) - .47);
            boil = max(boil, smoothstep(.25, .75, churn + exp(-d * .75) * .85 - .32) * exp(-d * .28) * step(-.6, down));
            drift += 2.2 * step(0., down) * exp(-d * .16) * smoothstep(.075, .0, web) * smoothstep(.3, .6, fbm(vW * .6 - dir * uTime * .4));
          }
        }
        boil *= .5 + .7 * smoothstep(.3, .75, fbm(vW * 4.2 + uTime * .5)); // lace, never a white slab
        float a = clamp(boil * .85 + ring * .22 + drift * .3, 0., .88);
        gl_FragColor = vec4(uFoam * uLight, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2,
  });
}

/** The headwall stands above the board: dissolve (dithered) whatever of it sits on the line from the camera to the board. */
function seeThrough(mat: THREE.MeshStandardMaterial) {
  const own = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => 'headwall' + key;
  mat.onBeforeCompile = (shader, r) => {
    own.call(mat, shader, r);
    shader.vertexShader = 'varying vec3 vWorldP;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vWorldP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = 'varying vec3 vWorldP;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
      vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
      vec3 seg = fwd * (1. - cameraPosition.y) / min(fwd.y, -.05);
      float h = clamp(dot(vWorldP - cameraPosition, seg) / dot(seg, seg), 0., 1.);
      float cut = (1. - smoothstep(2.5, 4.5, length(vWorldP - cameraPosition - seg * h))) * step(h, .92);
      if (cut > fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;
      #include <clipping_planes_fragment>`);
  };
}

/** A rock spire rising from far below: wide foot, stratified, faceted; height 1 (scaled per instance). */
function spireGeometry(seed: number) {
  const g = new THREE.CylinderGeometry(0.5, 0.62, 1, 9, 12, false).translate(0, 0.5, 0);
  const p = g.getAttribute('position') as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
  const light = new THREE.Color(0x77695a), dark = new THREE.Color(0x443a31), moss = new THREE.Color(0x56603a), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r0 = Math.hypot(x, z);
    const band = Math.floor(y * 8 + fbm(a * 0.6 + seed, seed, 64, seed, 2) * 2);
    const r = r0 > 0.01 ? (1 - Math.pow(y, 2.2) * 0.55) * (0.8 + fbm(a * 1.7 + seed * 3, y * 5, 64, seed + 1, 4) * 0.5) * (1 + (band % 2) * 0.08) : 0;
    const k = r / Math.max(r0, 1e-6);
    p.setXYZ(i, x * k, y, z * k);
    c.copy(band % 3 === 1 ? dark : light).lerp(dark, 0.25);
    if (y > 0.985) c.copy(dark).lerp(moss, 0.5);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** From this drop on a fall is a great one (cascade.ts). */
const GREAT = 6;

export function buildWaterfalls(map: GameMap, quality: Quality) {
  const W = map.width, H = map.height, group = new THREE.Group();
  group.name = 'waterfalls';
  const env = map.def.environment;
  const light = env ? THREE.MathUtils.clamp(0.35 + (env.sun.intensity / 3.2) * 0.45 + env.ambient.intensity * 0.25, 0.3, 1.15) : 0.8;
  const mats: THREE.ShaderMaterial[] = [], disposables: { dispose(): void }[] = [];
  const segs: THREE.Vector4[] = [], dirs: THREE.Vector2[] = [], drops: number[] = [], feet: number[] = [];
  let seed = 31;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cascades: ReturnType<typeof buildCascade>[] = [], doors = fallGates(map);
  const sunward = () => { const az = THREE.MathUtils.degToRad(env?.sun.azimuth ?? 200), el = THREE.MathUtils.degToRad(env?.sun.elevation ?? 45); return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); };
  // a modelled castle has its river modelled too: here only where it falls is noted, for its roar
  const river = castlePlan(map)?.land ? buildModelledRiver(quality, light, sunward(), doors[0]) : null;
  // where a passage lies behind the water every fall is of the great one's make
  const addSheet = (spec: SheetSpec, great = spec.drop >= GREAT || (doors.length > 0 && spec.drop > 0.8)) => {
    if (great && quality !== 'low' && (!river || spec.spout)) {
      const c = buildCascade({ ...spec, bare: spec.bare ?? spec.drop < GREAT, rand, door: spec.channel ? undefined : doors.find((g) => g.dir.dot(spec.dir) > 0.9 && Math.abs(g.at.clone().sub(spec.lip).dot(spec.dir)) < 2 && Math.hypot(g.at.x - spec.lip.x, g.at.z - spec.lip.z) < spec.width / 2 + 1) }, quality, light, sunward());
      const { pool, side, width } = c.foot, a = pool.clone().addScaledVector(side, -width / 2), b = pool.clone().addScaledVector(side, width / 2);
      if (spec.drop >= GREAT && !SOAKED.value.w) { SOAKED.value.set(pool.x, pool.z, 9, spec.lip.y); disposables.push({ dispose: () => SOAKED.value.set(0, 0, 0, 0) }); }
      cascades.push(c);
      group.add(c.group);
      mats.push(...c.mats);
      disposables.push(c);
      segs.push(new THREE.Vector4(a.x, a.z, b.x, b.z));
      dirs.push(new THREE.Vector2(spec.dir.x, spec.dir.z));
      drops.push(spec.drop); feet.push(pool.y);
      return;
    }
    if (!river || spec.spout) for (const back of [true, false]) {
      const s = back ? { ...spec, width: spec.width * 0.86, lip: spec.lip.clone().addScaledVector(spec.dir, -0.12), reach: spec.reach * 0.9 } : spec;
      const { geometry, lipAt, length } = sheetGeometry(s);
      const m = sheetMaterial(light, s.width, lipAt, length, back);
      const mesh = new THREE.Mesh(geometry, m);
      mesh.renderOrder = back ? 3 : 4;
      mesh.raycast = () => {};
      group.add(mesh);
      mats.push(m);
      disposables.push(geometry, m);
    }
    const end = spec.lip.clone().addScaledVector(spec.dir, spec.reach), side = new THREE.Vector3(-spec.dir.z, 0, spec.dir.x).multiplyScalar(spec.width / 2);
    segs.push(new THREE.Vector4(end.x - side.x, end.z - side.z, end.x + side.x, end.z + side.z));
    dirs.push(new THREE.Vector2(spec.dir.x, spec.dir.z));
    drops.push(spec.drop); feet.push(spec.lip.y - spec.drop);
  };

  // runs of landing cells, each fed from the nearest higher water behind it
  const runs = new Map<string, { x: number; y: number; dx: number; dy: number; k: number }[]>();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = map.terrainAt(x, y).kind === 'falls' && fallSource(map, x, y);
    if (!s) continue;
    const { dx, dy, k } = s, key = `${dx},${dy},${k},${map.levelAt(x - dx * k, y - dy * k)},${dx ? x : y}`;
    (runs.get(key) ?? runs.set(key, []).get(key)!).push({ x, y, dx, dy, k });
  }
  for (const cells of runs.values()) {
    cells.sort((a, b) => a.x + a.y - b.x - b.y);
    // split where the run breaks
    let start = 0;
    for (let i = 1; i <= cells.length; i++) {
      if (i < cells.length && cells[i]!.x + cells[i]!.y === cells[i - 1]!.x + cells[i - 1]!.y + 1) continue;
      const a = cells[start]!, b = cells[i - 1]!, { dx, dy, k } = a;
      const dir = new THREE.Vector3(dx, 0, dy), n = i - start;
      const sx = a.x - dx * k, sy = a.y - dy * k, top = surface(map, sx, sy), bottom = surface(map, a.x, a.y);
      const mid = new THREE.Vector3((a.x + b.x) / 2 + 0.5, top, (a.y + b.y) / 2 + 0.5);
      const lip = mid.clone().addScaledVector(dir, -(k - 0.5));
      addSheet({ lip, dir, width: n - 0.1, drop: top - bottom, reach: k - 0.5, seed: rand() * 10 });
      start = i;
    }
  }

  // water the builders led (decor): a `spout` is a mouth in a wall (what is behind it pours out; a dry wall is fed under its walk)
  // or a spring in the rock; a `flume` carries the river along the decks before it and pours it off the last one
  for (const d of map.def.decor) {
    if (d.kind !== 'spout' && d.kind !== 'flume') continue;
    const [dx, dy] = ({ S: [0, 1], E: [1, 0], N: [0, -1], W: [-1, 0] } as const)[d.face], x = Math.floor(d.x), y = Math.floor(d.y), dir = new THREE.Vector3(dx, 0, dy), width = d.scale ?? 0.8, seed = rand() * 10;
    const kind = (k: number) => (map.inBounds(x + dx * k, y + dy * k) ? map.terrainAt(x + dx * k, y + dy * k).kind : null), spot = (k: number, h: number) => new THREE.Vector3(d.x + 0.5 + dx * k, h, d.y + 0.5 + dy * k);
    if (d.kind === 'flume') {
      let n = 0;
      while (map.hasDeck(x + dx * n, y + dy * n)) n++;
      if (!n || !kind(n)) continue;
      const top = map.surfaceY(x, y, 1) + 0.07;
      addSheet({ lip: spot(n - 1.2, top), dir, width, drop: 0.04, reach: 0.05, seed, bare: true, led: true, channel: n - 0.3 }, true);
      addSheet({ lip: spot(n - 0.42, top), dir, width, drop: top - surface(map, x + dx * n, y + dy * n), reach: 0.62, seed: seed + 3, bare: true, led: true }, true);
      continue;
    }
    if (!kind(1)) continue;
    const wall = kind(0) === 'wall', top = !wall ? surface(map, x, y) : WET.has(kind(-1) ?? '') ? surface(map, x - dx, y - dy) : map.surfaceY(x, y, 1) - 0.92, drop = top - surface(map, x + dx, y + dy);
    if (drop > 0.3) addSheet({ lip: spot(wall ? 0.82 : 0.5, top), dir, width, drop, reach: 0.4, seed, bare: wall, spout: true }, true);
  }

  // where the river comes in from above: a rock headwall off the edge and a tall veil pouring from it
  const src = river ? null : riverSource(map);
  if (src) {
    const out = src.edge === 'N' ? -1 : 1, z0 = src.edge === 'N' ? 0 : H, dir = new THREE.Vector3(0, 0, -out);
    const rise = 5.2, foot = -10;
    const spires = [spireGeometry(3), spireGeometry(17)], rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
    // over a great fall the headwall is of the same rock as the cliffs
    const great = cascades.length > 0;
    if (great) { sliced(rockSurface(rockMat)); rockMat.flatShading = false; } // and it opens with them over the caves
    seeThrough(rockMat);
    const placed: THREE.Matrix4[][] = [[], []], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    // a spire over a cave stands on the cave's roof: down to the usual foot it would fill the passage
    const footAt = (x: number, z: number) => {
      let y = foot;
      for (let cy = Math.floor(z) - 2; cy <= z + 2; cy++) for (let cx = Math.floor(x) - 2; cx <= x + 2; cx++) if (map.hasRoof(cx, cy)) y = Math.max(y, map.surfaceY(cx, cy, 1) - 1);
      return y;
    };
    const put = (x: number, z: number, top: number, w: number): void => {
      // beside a great fall the rock is basalt: each spire a sheaf of thin columns broken at different heights
      if (great && w > 1) { for (let i = 0; i < 11; i++) { const a = i * 2.4, r = w * 0.17 * Math.sqrt(i); put(x + Math.cos(a) * r, z + Math.sin(a) * r, top - (i ? 0.3 + rand() * 0.55 * i * 0.6 : 0), w * (0.3 + rand() * 0.12)); } return; }
      const y = footAt(x, z);
      placed[Math.floor(rand() * 2)]!.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, rand() * 6.28), new THREE.Vector3(w, top - y, w * (0.8 + rand() * 0.4))));
    };
    // the back mass the stream pours over, two horns flanking the notch, then the wall stepping down along the edge
    put(src.x, z0 + out * 2.4, src.y + rise + 0.15, 3.2);
    // the horns stand on the board's own rock beside the basin, so its flanks read as crags, not as cliff pillars
    put(src.x - src.width / 2 - 0.5, z0 - out * 0.9, src.y + rise + 2.2, 1.9);
    put(src.x + src.width / 2 + 0.5, z0 - out * 0.9, src.y + rise + 1.6, 1.9);
    put(src.x - src.width / 2 - 1.3, z0 + out * 1.4, src.y + rise + 1.2, 2.2);
    put(src.x + src.width / 2 + 1.3, z0 + out * 1.5, src.y + rise + 0.8, 2.2);
    // under a mountain of the board's own no wall is needed along the edge
    for (const side of [-1, 1]) for (let i = 1; i <= (src.y > 8 ? 0 : 5); i++) {
      put(src.x + side * (src.width / 2 + 1.4 + i * 1.7), z0 + out * (1.0 + rand() * 1.6), src.y + rise + 1.2 - i * 1.15 + rand() * 0.8, 1.7 + rand() * 1.2);
    }
    spires.forEach((g, i) => {
      const inst = new THREE.InstancedMesh(g, rockMat, placed[i]!.length);
      placed[i]!.forEach((m, k) => inst.setMatrixAt(k, m));
      inst.castShadow = inst.receiveShadow = true;
      inst.raycast = () => {};
      group.add(inst);
    });
    disposables.push(...spires, rockMat);
    const reach = 1.5, lip = new THREE.Vector3(src.x, src.y + rise, z0 + out * reach);
    addSheet({ lip, dir, width: Math.max(1.6, src.width * 0.62), drop: rise, reach: reach + 0.4, seed: rand() * 10 }, great);
  }
  // how loud the falls are for a view centred on `at`, from `dist` away: nearer and taller is louder
  const roarAt = (at: THREE.Vector3, dist: number, yaw = 0) => {
    let r = 0, pan = 0;
    segs.forEach((s, i) => {
      const d = Math.hypot(at.x - (s.x + s.z) / 2, at.z - (s.y + s.w) / 2);
      // a great fall carries further
      const own = Math.pow(THREE.MathUtils.clamp(1 - d / (drops[i]! >= GREAT ? 34 : 16), 0, 1), 1.6) * Math.min(1, drops[i]! / 4);
      if (own <= r) return;
      r = own;
      // to the camera's right is the right ear
      pan = (((s.x + s.z) / 2 - at.x) * Math.cos(yaw) - ((s.y + s.w) / 2 - at.z) * Math.sin(yaw)) / 14;
    });
    return { level: r * (0.55 + 0.45 * THREE.MathUtils.clamp((40 - dist) / 30, 0, 1)), pan: THREE.MathUtils.clamp(pan, -0.8, 0.8) };
  };
  /** Thins the curtains to see through them (the lower floor on view under the falls); 1 is as painted. */
  const fade = (k: number) => {
    if (river) river.alpha.value = k;
    for (const m of mats) { const a = m.uniforms['uAlpha']; if (a) a.value = (m.userData['alpha'] ??= a.value) * k; }
    group.traverse((o) => { if ((o as THREE.Points).isPoints) o.visible = k > 0.5; });
  };
  /** Parts the water before a gate behind a fall: 0 the curtain is whole, 1 the doorway is clear. */
  const part = (gate: string, k: number) => { for (const c of river ? [river] : cascades) if (c.door?.gate === gate) c.part.value = k; };
  if (!segs.length) return { group, roarAt, fade, part, update() {}, dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };

  if (river) {
    group.add(river.group);
    disposables.push(river);
    river.load().catch((e) => console.warn('river', e));
    return { group, roarAt, fade, part, update(t: number) { river.update(t); for (const c of cascades) c.update(t); }, dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };
  }

  // foam and ripples over the water near every landing
  const dist = (x: number, z: number) => Math.min(...segs.map((s) => {
    const ax = s.x, az = s.y, bx = s.z - ax, bz = s.w - az, h = THREE.MathUtils.clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    return Math.hypot(x - ax - bx * h, z - az - bz * h);
  }));
  const fp: number[] = [], pads: THREE.Matrix4[] = [], padCol: number[] = [], blooms: THREE.Matrix4[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const kind = map.terrainAt(x, y).kind;
    if (!WET.has(kind)) continue;
    const d = dist(x + 0.5, y + 0.5);
    if (d > (cascades.length ? 16 : 7)) continue;
    const s = surface(map, x, y) + 0.012;
    fp.push(x, s, y, x, s, y + 1, x + 1, s, y + 1, x, s, y, x + 1, s, y + 1, x + 1, s, y);
    // lily pads where the water has calmed: on the shallows, away from the churn
    if (kind !== 'water' || d < (cascades.length ? 7 : 2.6)) continue;
    const n = 1 + Math.floor(rand() * (quality === 'low' ? 2 : 4));
    for (let i = 0; i < n; i++) {
      const r = 0.11 + rand() * 0.1, px = x + 0.15 + rand() * 0.7, pz = y + 0.15 + rand() * 0.7;
      pads.push(new THREE.Matrix4().compose(new THREE.Vector3(px, s + 0.004 + i * 0.002, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28), new THREE.Vector3(r, 1, r)));
      const g = 0.75 + rand() * 0.35;
      padCol.push(0.2 * g, 0.34 * g, 0.14 * g);
      if (rand() < 0.22) blooms.push(new THREE.Matrix4().makeTranslation(px + (rand() - 0.5) * r, s + 0.03, pz + (rand() - 0.5) * r));
    }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  const foam = foamMaterial(segs, dirs, light, drops.map((d) => (d >= GREAT && quality !== 'low' ? 1 : 0)), feet);
  const foamMesh = new THREE.Mesh(fg, foam);
  foamMesh.renderOrder = 3;
  foamMesh.raycast = () => {};
  group.add(foamMesh);
  mats.push(foam);
  disposables.push(fg, foam);
  if (pads.length) {
    const pg = new THREE.CircleGeometry(1, 14, 0.35, Math.PI * 2 - 0.7).rotateX(-Math.PI / 2);
    const pm = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
    const inst = new THREE.InstancedMesh(pg, pm, pads.length);
    pads.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(padCol), 3);
    inst.receiveShadow = true;
    inst.raycast = () => {};
    group.add(inst);
    disposables.push(pg, pm);
    if (blooms.length) {
      const bg = new THREE.IcosahedronGeometry(0.035, 0), bm = new THREE.MeshStandardMaterial({ color: 0xf0dfe4, roughness: 0.6 });
      const bi = new THREE.InstancedMesh(bg, bm, blooms.length);
      blooms.forEach((m, i) => bi.setMatrixAt(i, m));
      bi.raycast = () => {};
      group.add(bi);
      disposables.push(bg, bm);
    }
  }

  // spray: soft puffs rising from every landing, drifting downstream and thinning out (normal blending: never bloom discs)
  const N = { low: 40, medium: 80, high: 120, ultra: 170 }[quality];
  const spray = new THREE.BufferGeometry(), sp = new Float32Array(N * 3), sc = new Float32Array(N * 4);
  spray.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  spray.setAttribute('color', new THREE.BufferAttribute(sc, 4));
  const parts = Array.from({ length: N }, () => ({ age: 0, life: 1, x: 0, y: 0, z: 0, up: 0, vx: 0, vz: 0 }));
  const lens = segs.map((s) => Math.hypot(s.z - s.x, s.w - s.y)), sum = lens.reduce((a, b) => a + b, 0);
  const respawn = (p: (typeof parts)[number], age: number) => {
    let r = rand() * sum, i = 0;
    while (i < segs.length - 1 && r > lens[i]!) r -= lens[i++]!;
    const s = segs[i]!, t = rand(), d = dirs[i]!;
    const cx = Math.min(W - 1, Math.max(0, Math.floor(s.x + (s.z - s.x) * t))), cz = Math.min(H - 1, Math.max(0, Math.floor(s.y + (s.w - s.y) * t)));
    Object.assign(p, {
      age, life: 1.6 + rand() * 1.6, x: s.x + (s.z - s.x) * t, z: s.y + (s.w - s.y) * t, y: surface(map, cx, cz) + 0.05,
      up: 0.5 + rand() * 0.8, vx: d.x * (0.25 + rand() * 0.5) + (rand() - 0.5) * 0.35, vz: d.y * (0.25 + rand() * 0.5) + (rand() - 0.5) * 0.35,
    });
  };
  parts.forEach((p) => { respawn(p, 0); p.age = rand() * p.life; });
  const sprayMat = new THREE.PointsMaterial({ map: softSprite(), size: 1.1, transparent: true, depthWrite: false, vertexColors: true, color: new THREE.Color(0xe8eeee).multiplyScalar(light) });
  const points = new THREE.Points(spray, sprayMat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.raycast = () => {};
  group.add(points);
  disposables.push(spray, sprayMat);

  let last = 0;
  return {
    group,
    roarAt,
    fade,
    part,
    update(t: number) {
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      for (const m of mats) m.uniforms['uTime']!.value = t; // a cascade's materials share one clock
      parts.forEach((p, i) => {
        p.age += dt;
        if (p.age > p.life) respawn(p, 0);
        const a = p.age;
        sp[i * 3] = p.x + p.vx * a;
        sp[i * 3 + 1] = p.y + p.up * a - 0.18 * a * a;
        sp[i * 3 + 2] = p.z + p.vz * a;
        sc.set([1, 1, 1, 0.2 * Math.sin(Math.PI * Math.min(1, a / p.life))], i * 4);
      });
      spray.attributes['position']!.needsUpdate = true;
      spray.attributes['color']!.needsUpdate = true;
    },
    dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}
