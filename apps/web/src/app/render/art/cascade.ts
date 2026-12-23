/**
 * A great fall (six metres of drop or more): several streams that leave the lip together, break on ledges of wet rock and land
 * in a boiling pool under a standing mist. The water's look is a particle simulation baked in Blender (waterfall_bake.py),
 * scrolled by time of flight, so it speeds up and stretches as it drops; droplets and mist fly by formula in the vertex shader.
 * Nothing here is computed per frame on the CPU.
 */
import * as THREE from 'three';
import type { Quality } from './contracts';
import { rockSurface, sliced } from './fortress';
import { withHeightFog } from './outdoors';

const G = 5.2; // gentler than the world's: a figure is a unit and a half tall, and water that size falls slower to the eye

export interface CascadeSpec { lip: THREE.Vector3; dir: THREE.Vector3; width: number; drop: number; reach: number; rand: () => number }
interface Strand { at: number; width: number; ledges: number[]; back: number; layer: 0 | 1 | 2; tongue: number }
interface Splash { p: THREE.Vector3; width: number; force: number }

/** The line a strand follows, from the upper water over its ledges to the pool: distance out, height, seconds of flight. */
function course(drop: number, reach: number, ledges: number[], tongue: number, back: number) {
  const path: { d: number; y: number; t: number; hit: number }[] = [], hits: number[] = [];
  let d = -tongue, y = 0.02, t = 0;
  for (let i = 0; i <= 3 && tongue; i++) path.push({ d: d + (tongue * i) / 3, y, t: (tongue * i) / 3 / 1.3, hit: 0 });
  d = 0; t = tongue / 1.3;
  const stops = [...ledges, 1], out = (reach - back) / stops.length;
  stops.forEach((stop, k) => {
    const from = y, to = -drop * stop, T = Math.sqrt((2 * (from - to)) / G), n = Math.max(5, Math.ceil((from - to) * 3));
    for (let i = 1; i <= n; i++) { const s = (i / n) * T; path.push({ d: d + out * (i / n), y: from - 0.5 * G * s * s, t: t + s, hit: i / n > 0.86 ? 1 : i < 2 && k ? 1 : 0 }); }
    d += out; y = to; t += T;
    hits.push(path.length - 1);
    // it runs over the ledge before the next drop
    if (k < stops.length - 1) { d += 0.16; t += 0.12; path.push({ d, y: y + 0.03, t, hit: 1 }); }
  });
  return { path, hits };
}

function strandGeometry(spec: CascadeSpec, s: Strand) {
  const { path, hits } = course(spec.drop, spec.reach, s.ledges, s.tongue, s.back);
  const side = new THREE.Vector3(-spec.dir.z, 0, spec.dir.x), nc = Math.max(4, Math.round(s.width * 9));
  const pos: number[] = [], uv: number[] = [], air: number[] = [], idx: number[] = [], end = path[path.length - 1]!.t;
  path.forEach(({ d, y, t, hit }) => {
    const f = Math.max(0, -y / spec.drop);
    for (let j = 0; j <= nc; j++) {
      const u = j / nc, x = s.at + (u - 0.5) * s.width * (1 + 0.3 * f * f + hit * 0.12);
      pos.push(spec.lip.x + spec.dir.x * (d - s.back * f) + side.x * x, spec.lip.y + y, spec.lip.z + spec.dir.z * (d - s.back * f) + side.z * x);
      uv.push(u, f);
      air.push(t, hit, end);
    }
  });
  for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < nc; j++) { const a = i * (nc + 1) + j, b = a + nc + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('air', new THREE.Float32BufferAttribute(air, 3));
  g.setIndex(idx);
  const splashes = hits.map((i): Splash => {
    const { d, y } = path[i]!, f = -y / spec.drop;
    return { p: spec.lip.clone().addScaledVector(spec.dir, d - s.back * f).addScaledVector(side, s.at).setY(spec.lip.y + y), width: s.width, force: y <= -spec.drop + 0.01 ? 1 : 0.55 };
  });
  return { g, splashes };
}

export function buildCascade(spec: CascadeSpec, quality: Quality, light: number, sunward: THREE.Vector3) {
  const group = new THREE.Group(), gone: { dispose(): void }[] = [], { width: w, drop, rand, lip, dir } = spec;
  group.name = 'cascade';
  const water = new THREE.TextureLoader().load('/assets/textures/fortress/cascade.webp');
  water.wrapS = water.wrapT = THREE.RepeatWrapping;
  water.anisotropy = 8;
  gone.push(water);
  const time = { value: 0 }, view = { value: 1 };
  const strand = (layer: 0 | 1 | 2) => {
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uLight: { value: light }, uSun: { value: sunward.clone() }, uAlpha: { value: 1 }, uLayer: { value: layer },
      }]),
      vertexShader: /* glsl */ `
        attribute vec3 air; uniform float uTime; uniform sampler2D uWater; uniform float uLayer;
        varying vec2 vUv; varying vec3 vAir; varying vec3 vAt; varying float vLong;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv; vAir = air; vAt = position;
          // lumps of water travel down the sheet and stand out from it
          float lump = texture2D(uWater, vec2(position.x * .21 + position.z * .21 + uLayer * .37, (uTime - air.x) * .42)).g - .4;
          vec4 mvPosition = modelViewMatrix * vec4(position + vec3(${dir.x.toFixed(1)}, 0., ${dir.z.toFixed(1)}) * lump * .42 * smoothstep(0., .5, uv.y + .1), 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uLight, uAlpha, uLayer; uniform vec3 uSun; uniform sampler2D uWater;
        varying vec2 vUv; varying vec3 vAir; varying vec3 vAt;
        #include <fog_pars_fragment>
        void main() {
          float across = vAt.x + vAt.z + uLayer * 1.7, born = uTime - vAir.x, fall = clamp(vUv.y, 0., 1.);
          vec3 a = texture2D(uWater, vec2(across * .31, born * .62)).rgb;
          vec3 b = texture2D(uWater, vec2(across * .67 + .43, born * 1.05 + .2)).rgb;
          float sheet = a.g * .6 + b.g * .4, threads = max(a.r, b.r * .85), torn = smoothstep(.04, .55, fall);
          float body = mix(sheet * .75 + .28, threads * 1.25 + a.g * .22, torn);
          // relief across the threads, lit by the sun
          float e = .012, slope = texture2D(uWater, vec2((across + e * 3.) * .31, born * .62)).r - a.r;
          float lit = .74 + clamp(slope * uSun.x * 2.2, -.22, .3) + .22 * uSun.y * body;
          float white = clamp(smoothstep(.12, .75, body) * (.35 + torn * .75) + vAir.y * .55 + b.b * torn * .8, 0., 1.);
          vec3 col = mix(vec3(.17, .33, .36), vec3(.93, .97, .98), white) * lit;
          col += vec3(.5, .56, .55) * exp(-pow((fall - .012) * 60., 2.)) * step(.0001, fall) * .5; // the glassy curl at the lip
          col *= uLight * (uLayer < .5 ? .55 : 1.);
          float edge = min(vUv.x, 1. - vUv.x) * 2., hole = mix(.02, .2, torn) * (uLayer < .5 ? .5 : 1.);
          float al = smoothstep(hole, hole + .34, body * (.55 + .45 * smoothstep(0., .5, edge)) + vAir.y * .25);
          al *= smoothstep(0., .1 + a.g * .32, edge) * mix(.72, .97, max(torn, vAir.y)) * smoothstep(0., .35, vAir.x);
          if (al < .01) discard;
          gl_FragColor = vec4(col, al * uAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    });
    m.uniforms['uTime'] = time;
    m.uniforms['uWater'] = { value: water };
    gone.push(m);
    return m;
  };
  const mats = [strand(0), strand(1), strand(2)];

  const strands: Strand[] = [
    { at: 0, width: w * 1.04, ledges: [], back: 0.3, layer: 0, tongue: 0 }, // the dark water that clings to the rock
    { at: -w * 0.06, width: w * 0.5, ledges: [], back: 0, layer: 1, tongue: 0.9 },
    { at: w * 0.36, width: w * 0.27, ledges: [0.36], back: 0.04, layer: 2, tongue: 0.8 },
    { at: -w * 0.42, width: w * 0.2, ledges: [0.22, 0.61], back: 0.06, layer: 2, tongue: 0.7 },
    // seeps out of the cliff on both sides
    { at: w * 0.66, width: 0.2, ledges: [0.3, 0.52, 0.8], back: 0.3, layer: 2, tongue: 0 },
    { at: -w * 0.7, width: 0.16, ledges: [0.42, 0.7], back: 0.3, layer: 2, tongue: 0 },
  ];
  const splashes: Splash[] = [];
  for (const s of strands) {
    const { g, splashes: at } = strandGeometry(spec, s), mesh = new THREE.Mesh(g, mats[s.layer]);
    mesh.name = `cascade-${s.layer}`;
    mesh.renderOrder = 3 + s.layer * 0.1;
    mesh.raycast = () => {};
    group.add(mesh);
    gone.push(g);
    if (s.layer) splashes.push(...at);
  }

  // ledges the streams break on, and boulders in the pool: soaked, dark and shining
  const rock = sliced(withHeightFog(rockSurface(new THREE.MeshStandardMaterial({ vertexColors: true }))));
  rock.roughness = 0.28;
  const lump = new THREE.IcosahedronGeometry(1, 3), lp = lump.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  const cuts = Array.from({ length: 14 }, () => ({ n: new THREE.Vector3(rand() - 0.5, rand() - 0.4, rand() - 0.5).normalize(), k: 0.62 + rand() * 0.25 }));
  for (let i = 0; i < lp.count; i++) { v.fromBufferAttribute(lp, i); let k = 1; for (const c of cuts) { const f = v.dot(c.n); if (f > 0) k = Math.min(k, c.k / f); } lp.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  lump.computeVertexNormals();
  lump.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lp.count * 3).fill(0.5), 3));
  const stones: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(-dir.z, 0, dir.x);
  const stone = (p: THREE.Vector3, sx: number, sy: number, sz: number) => stones.push(new THREE.Matrix4().compose(p, q.setFromAxisAngle(up, rand() * 6.28), new THREE.Vector3(sx, sy, sz)));
  const pool = lip.clone().addScaledVector(dir, spec.reach).setY(lip.y - drop);
  for (const s of splashes) {
    if (s.force < 1) stone(s.p.clone().addScaledVector(dir, -0.16).setY(s.p.y - 0.17), s.width * 0.5 + 0.16, 0.22, 0.36);
    else if (s.width < w * 0.5) stone(s.p.clone().addScaledVector(side, (rand() - 0.5) * 0.4).setY(pool.y + 0.02), 0.34 + rand() * 0.16, 0.3, 0.3);
  }
  for (const k of [-0.55, 0.12, 0.5]) stone(pool.clone().addScaledVector(side, k * w).addScaledVector(dir, 0.35 + rand() * 0.45), 0.24 + rand() * 0.2, 0.2 + rand() * 0.12, 0.26);
  const rocks = new THREE.InstancedMesh(lump, rock, stones.length);
  stones.forEach((m, i) => rocks.setMatrixAt(i, m));
  rocks.name = 'cascade-rocks';
  rocks.castShadow = rocks.receiveShadow = true;
  rocks.raycast = () => {};
  group.add(rocks);
  gone.push(lump, rock, rocks);

  // droplets thrown up by every impact, drips off the cliff, and the mist that stands over the pool and drifts down the gorge
  const many = { low: 0, medium: 0.45, high: 1, ultra: 1.7 }[quality];
  const from: number[] = [], vel: number[] = [], kind: number[] = [];
  const throwOff = (p: THREE.Vector3, vx: number, vy: number, vz: number, life: number, size: number, mist: number) => { from.push(p.x, p.y, p.z); vel.push(vx, vy, vz); kind.push(life, rand(), size, mist); };
  for (const s of splashes) for (let i = 0; i < 90 * many * s.width * (s.force === 1 ? 2.2 : 1); i++) {
    const p = s.p.clone().addScaledVector(side, (rand() - 0.5) * s.width), out = 0.3 + rand() * 1.5 * s.force, lat = (rand() - 0.5) * 1.6;
    throwOff(p, dir.x * out + side.x * lat, 0.6 + rand() * rand() * 3 * s.force, dir.z * out + side.z * lat, 0.5 + rand() * 0.6, 0.035 + rand() * 0.06, 0);
  }
  for (let i = 0; i < 26 * many; i++) {
    const p = lip.clone().addScaledVector(side, (rand() < 0.5 ? -1 : 1) * w * (0.58 + rand() * 0.5)).setY(lip.y - drop * (0.05 + rand() * 0.5));
    throwOff(p, 0, 0, 0, 0.9 + rand(), 0.035, 0);
  }
  for (let i = 0; i < 46 * many; i++) {
    const far = rand(), p = pool.clone().addScaledVector(side, (rand() - 0.5) * w * 1.3).addScaledVector(dir, far * 1.6);
    throwOff(p, dir.x * (0.25 + rand() * 0.7) + side.x * (rand() - 0.5) * 0.4, 0.22 + rand() * 0.6, dir.z * (0.25 + rand() * 0.7) + side.z * (rand() - 0.5) * 0.4, 4 + rand() * 5, 1.5 + rand() * 2.2, 1);
  }
  let spray: THREE.Points | null = null;
  if (from.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(from, 3));
    g.setAttribute('vel', new THREE.Float32BufferAttribute(vel, 3));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 4));
    const m = new THREE.ShaderMaterial({
      uniforms: { uLight: { value: light }, uAlpha: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec3 vel; attribute vec4 kind; uniform float uTime, uView; varying vec3 vP;
        void main() {
          float age = fract(uTime / kind.x + kind.y), s = age * kind.x;
          vec3 p = position + vel * s + vec3(0., (kind.w > .5 ? -.02 : -${(G / 2).toFixed(2)}) * s * s, 0.);
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          float size = kind.z * (kind.w > .5 ? .6 + age * 1.5 : 1.);
          gl_PointSize = clamp(size * uView * projectionMatrix[1][1] / -mv.z, 1.2, 380.);
          vP = vec3(kind.w > .5 ? .105 * smoothstep(0., .18, age) * (1. - smoothstep(.35, 1., age)) : .8 * (1. - age * age), kind.w, kind.y);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLight, uAlpha, uTime; uniform sampler2D uWater; varying vec3 vP;
        void main() {
          vec2 c = gl_PointCoord - .5; float r = length(c) * 2., a = vP.x * smoothstep(1., vP.y > .5 ? 0. : .35, r);
          if (vP.y > .5) a *= .45 + texture2D(uWater, gl_PointCoord * vec2(.22, .1) + vP.z * 7. + uTime * .012).g * 1.3; // ragged, never a disc
          if (a < .004) discard;
          gl_FragColor = vec4(vec3(.9, .95, .97) * uLight, a * uAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    m.uniforms['uTime'] = time; m.uniforms['uView'] = view; m.uniforms['uWater'] = { value: water };
    spray = new THREE.Points(g, m);
    spray.frustumCulled = false;
    spray.renderOrder = 6;
    spray.raycast = () => {};
    const size = new THREE.Vector2();
    spray.onBeforeRender = (r) => { view.value = (r.getRenderTarget()?.height ?? r.getDrawingBufferSize(size).y) / 2; };
    group.add(spray);
    gone.push(g, m);
    mats.push(m);
  }
  return {
    group, mats,
    /** Where it lands: the pool's foam field takes it from here. */
    foot: { pool, side, width: w * 1.15 },
    update(t: number) { time.value = t; },
    dispose() { gone.forEach((d) => d.dispose()); },
  };
}
