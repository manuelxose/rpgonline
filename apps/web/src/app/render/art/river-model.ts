/**
 * The river of a modelled castle: water followed drop by drop over its rock beforehand (art/scripts/celestial_river.py). What is
 * drawn are its threads, ribbons turned to the eye: glass where the water runs smooth, white where it has fallen and struck, each
 * point moved by the time the water takes to reach it, so it gathers speed, splits on the ledges and dies away. Under them lies the
 * standing water with its depth, its current and its foam, and from every blow fly drops and mist. Nothing is computed per frame.
 */
import * as THREE from 'three';
import type { Quality } from './contracts';
import { cascadeWater, parting, sprayPoints } from './cascade';
import { SECTION } from './fortress';
import { withHeightFog } from './outdoors';
import { riverMaterial } from './terrain';
import type { FallGate } from './waterfall';

interface Head { lo: number[]; hi: number[]; /** Columns along x and z, their side and the first one's shift. */ grid: [number, number, number, number]; parts: Record<string, [number, number]> }
/** The castle's section decides by the cell a drop stands over; what has left the lip of the aqueduct goes with the lip. */
const LIP = 22.9, ALOFT = 3, DUCT = [14, 18, 16.5, 25.4] as const;

export function buildModelledRiver(quality: Quality, light: number, sun: THREE.Vector3, door?: FallGate) {
  const group = new THREE.Group(), gone: { dispose(): void }[] = [], water = cascadeWater(), dir = new THREE.Vector3(0, 0, 1);
  group.name = 'modelled-river';
  const time = { value: 0 }, part = { value: 0 }, alpha = { value: 1 }, lit = { value: light };
  const uDoor = { value: door ? new THREE.Vector4(door.at.x, door.at.z, door.half + 0.12, door.at.y + door.rise) : new THREE.Vector4() };

  const threads = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uSun: { value: sun } }]),
    vertexShader: /* glsl */ `
      attribute vec3 along; attribute vec4 run; attribute vec3 kind; attribute vec2 stand;
      varying vec4 vRun; varying vec3 vKind; varying vec3 vStand; varying vec2 vDoor;
      #include <fog_pars_vertex>
      ${parting(dir)}
      void main() {
        vRun = run; vKind = kind; vStand = vec3(stand.x, position.y, stand.y);
        // an open gate shoulders the water aside: it crowds round the doorway and runs over the brow
        float near = kind.x * step(${LIP.toFixed(1)}, position.z) * step(position.z, 24.9), s = acrossDoor(position), gap = gapAt(position.y) * near, k = gap > 0. ? max(0., 1. - abs(s) / (uDoor.z * 2.7)) : 0.;
        vDoor = vec2(s + sign(s) * gap * k, gap);
        vec3 p = position + vec3(-1., 0., 0.) * (vDoor.x - s) + vec3(0., 0., 1.) * k * uPart * .3;
        vec3 eye = normalize(cameraPosition - p), flat_ = normalize(cross(along, vec3(0., 1., 0.)) + 1e-4), turned = normalize(cross(along, eye) + 1e-4);
        if (dot(flat_, turned) < 0.) flat_ = -flat_;
        // on the flat a thread lies on the water; in the air it turns to be looked at
        float up = max(kind.x, smoothstep(.35, .8, abs(along.y)));
        float wide = kind.z * mix(.05, .11, run.z) * (1. + 1.1 * up);
        p += normalize(mix(flat_, turned, up)) * run.x * wide + eye * .03;
        vec4 mvPosition = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight, uAlpha; uniform vec3 uSun; uniform sampler2D uWater, uCut; uniform vec2 uCutSize;
      varying vec4 vRun; varying vec3 vKind; varying vec3 vStand; varying vec2 vDoor;
      #include <fog_pars_fragment>
      void main() {
        float under = uCutSize.x > 0. ? texture2D(uCut, vStand.xz / uCutSize).r - vStand.y : 9.;
        if (under < 0.) discard;
        if (vDoor.y > .02 && abs(vDoor.x) < vDoor.y) discard;
        float u = vRun.x, born = uTime - vRun.y, foam = vRun.z;
        vec3 a = texture2D(uWater, vec2(vKind.y * 7.3 + u * .06, born * .33)).rgb, b = texture2D(uWater, vec2(vKind.y * 3.1 + u * .17, born * .71 + vKind.y)).rgb;
        float thick = texture2D(uWater, vec2((vStand.x + vStand.z) * .13 + vStand.y * .02, born * .11)).g; // the river does not come over even
        float torn = a.r * .75 + b.r * .55, body = mix(a.g * .8 + .3, torn, smoothstep(.1, .55, foam));
        float hem = 1. - smoothstep(.15 + b.g * .35, 1., abs(u));
        float al = hem * smoothstep(.14, .8, body * (.55 + .8 * thick)) * mix(.2, .82, smoothstep(.05, .7, foam)) * mix(.6, 1., vKind.x) * smoothstep(0., .5, vKind.z);
        al *= smoothstep(0., .25 + a.g * .9, under); // where the castle is cut open the water thins out instead of ending in a line
        if (al < .008) discard;
        vec3 col = mix(vec3(.12, .21, .26), vec3(.80, .88, .92), clamp(foam * .95 + (body - .5) * .7, 0., 1.));
        // the light that gets through the water before it; the side of a strand turned from the sky is blue
        col *= mix(vec3(.26, .36, .45), vec3(1.05), clamp(vRun.w * 1.25 - .2 + (a.r - .4) * .5 + u * uSun.x * .3, 0., 1.));
        gl_FragColor = vec4(col * uLight, al * uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  });
  Object.assign(threads.uniforms, { uTime: time, uLight: lit, uAlpha: alpha, uWater: { value: water }, uDoor, uPart: part, uCut: SECTION.uCut, uCutSize: SECTION.uCutSize });
  gone.push(threads);

  // the standing water: dark where it is deep, clear at its edge, foam carried by the current
  const still = withHeightFog(riverMaterial(false, false, true));
  const own = still.onBeforeCompile;
  still.onBeforeCompile = (s, r) => {
    own.call(still, s, r);
    Object.assign(s.uniforms, { uWater: { value: water }, uFade: alpha, uCut: SECTION.uCut, uCutSize: SECTION.uCutSize });
    s.vertexShader = 'attribute vec2 froth; varying vec2 vFroth; varying vec3 vOn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFroth = froth; vOn = position;');
    s.fragmentShader = 'uniform sampler2D uWater, uCut; uniform vec2 uCutSize; uniform float uFade; varying vec2 vFroth; varying vec3 vOn;\n' + s.fragmentShader
      .replace('void main() {', `void main() {
        vec2 cell = vOn.y > ${ALOFT.toFixed(1)} && vOn.x > ${DUCT[0].toFixed(1)} && vOn.x < ${DUCT[1].toFixed(1)} && vOn.z < ${DUCT[3].toFixed(1)} ? vec2(vOn.x, min(vOn.z, ${LIP.toFixed(1)})) : vOn.xz;
        if (uCutSize.x > 0. && vOn.y > texture2D(uCut, cell / uCutSize).r) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float p0 = fract(uFlowTime * .4), p1 = fract(uFlowTime * .4 + .5); vec2 go = vFlow * 2.5, on = vOn.xz;
        vec3 f0 = texture2D(uWater, (on - go * p0) * .31).rgb, f1 = texture2D(uWater, (on - go * p1) * .31 + .37).rgb, froth = mix(f0, f1, abs(1. - 2. * p0));
        vec3 g0 = texture2D(uWater, (on.yx - go.yx * p0) * .83).rgb, g1 = texture2D(uWater, (on.yx - go.yx * p1) * .83 + .37).rgb; froth = froth * .55 + mix(g0, g1, abs(1. - 2. * p0)) * .6;
        float white = smoothstep(1.02 - vFroth.x * 1.15, 1.34 - vFroth.x * .9, froth.r + froth.b * .35 + .12) * smoothstep(.03, .2, vFroth.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .82, .85), white * .9); diffuseColor.a = max(diffuseColor.a, white * .92) * vFroth.y * uFade;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .8, white);');
  };
  still.customProgramCacheKey = () => 'modelled-river';
  gone.push(still);

  const load = async () => {
    const raw = await (await fetch('/assets/models/environment/celestial_river.bin')).arrayBuffer(), size = new Uint32Array(raw, 0, 1)[0]!, h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size))) as Head;
    const u16 = (k: string) => new Uint16Array(raw, 4 + size + h.parts[k]![0], h.parts[k]![1]), u8 = (k: string) => new Uint8Array(raw, 4 + size + h.parts[k]![0], h.parts[k]![1]);
    const place = (a: Uint16Array, i: number, k: number) => h.lo[k]! + (a[i * 4 + k]! / 65535) * (h.hi[k]! - h.lo[k]!);

    // ---- threads, two vertices a point
    const pts = u16('points'), look = u8('look'), lengths = u16('lengths'), n = pts.length / 4, keep = { low: 0.4, medium: 0.7, high: 1, ultra: 1 }[quality];
    const pos = new Float32Array(n * 6), along = new Float32Array(n * 6), run = new Float32Array(n * 8), kind = new Float32Array(n * 6), stand = new Float32Array(n * 4), idx: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3();
    let at = 0;
    lengths.forEach((len, t) => {
      for (let i = 0; i < len; i++) {
        const q = at + i, before = at + Math.max(0, i - 1), after = at + Math.min(len - 1, i + 1), x = place(pts, q, 0), y = place(pts, q, 1), z = place(pts, q, 2);
        a.set(place(pts, before, 0), place(pts, before, 1), place(pts, before, 2)); b.set(place(pts, after, 0), place(pts, after, 1), place(pts, after, 2)).sub(a).normalize();
        const over = x > DUCT[0] && x < DUCT[1] && z > DUCT[2] && z < DUCT[3] && (look[q * 4 + 2]! > 0 || y > ALOFT); // over the hall or fallen from it
        for (const s of [0, 1]) {
          const v = q * 2 + s;
          pos.set([x, y, z], v * 3); along.set([b.x, b.y, b.z], v * 3); run.set([s * 2 - 1, (pts[q * 4 + 3]! / 65535) * 8, look[q * 4]! / 255, look[q * 4 + 1]! / 255], v * 4);
          kind.set([look[q * 4 + 2]! / 255, look[at * 4 + 3]! / 255, Math.min(1, i / 3, (len - 1 - i) / 3)], v * 3); stand.set([x, over ? Math.min(z, LIP) : z], v * 2);
        }
        if (i < len - 1 && t < lengths.length * keep) idx.push(q * 2, q * 2 + 1, q * 2 + 2, q * 2 + 2, q * 2 + 1, q * 2 + 3);
      }
      at += len;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.BufferAttribute(along, 3)); g.setAttribute('run', new THREE.BufferAttribute(run, 4)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 3)); g.setAttribute('stand', new THREE.BufferAttribute(stand, 2));
    g.setIndex(idx);
    const falls = new THREE.Mesh(g, threads);
    falls.name = 'river-threads';
    falls.renderOrder = 4;

    // ---- the standing water
    const [nx, nz, side, shift] = h.grid, level = u16('level'), w = u8('water'), wp = new Float32Array(nx * nz * 3), wc = new Float32Array(nx * nz * 4), wf = new Float32Array(nx * nz * 2), fr = new Float32Array(nx * nz * 2), uv = new Float32Array(nx * nz * 2), wi: number[] = [];
    const shallow = new THREE.Color(0x4f6c6c), deep = new THREE.Color(0x15323a), c = new THREE.Color();
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const v = i * nz + k, x = h.lo[0]! + shift + i * side, z = h.lo[2]! + shift + k * side, d = (w[v * 6]! / 255) * 0.8, t = THREE.MathUtils.smoothstep(d, 0.05, 0.5);
      c.copy(shallow).lerp(deep, t);
      wp.set([x, h.lo[1]! + (level[v]! / 65535) * (h.hi[1]! - h.lo[1]!), z], v * 3); wc.set([c.r, c.g, c.b, 0.55 + 0.4 * t], v * 4); uv.set([x * 0.25, z * 0.25], v * 2);
      wf.set([(w[v * 6 + 3]! / 255 - 0.5) * 5, (w[v * 6 + 4]! / 255 - 0.5) * 5], v * 2); fr.set([w[v * 6 + 1]! / 255, (w[v * 6 + 2]! / 255)], v * 2);
      if (i && k) { const q = [v - nz - 1, v - nz, v - 1, v]; if (q.every((o) => w[o * 6 + 2]! > 0) && q.some((o) => w[o * 6 + 5]!)) wi.push(q[0]!, q[1]!, q[2]!, q[2]!, q[1]!, q[3]!); }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.BufferAttribute(wc, 4)); wg.setAttribute('flow', new THREE.BufferAttribute(wf, 2)); wg.setAttribute('froth', new THREE.BufferAttribute(fr, 2)); wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    wg.setIndex(wi); wg.computeVertexNormals();
    const pool = new THREE.Mesh(wg, still);
    pool.name = 'river-water';
    pool.receiveShadow = true;
    pool.renderOrder = 2;
    for (const m of [falls, pool]) { m.raycast = () => {}; m.frustumCulled = false; group.add(m); }
    gone.push(g, wg);

    // ---- drops thrown up where it strikes, and the mist that stands over the hardest blows
    const hits = u16('blows'), many = { low: 0, medium: 0.5, high: 1, ultra: 1.6 }[quality], from: number[] = [], vel: number[] = [], sort: number[] = [];
    let seed = 9;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < hits.length / 4; i++) {
      const p = [place(hits, i, 0), place(hits, i, 1), place(hits, i, 2)], v = (hits[i * 4 + 3]! / 65535) * 10;
      for (let k = 0; k < v * 1.1 * many; k++) {
        const t = rand() * 6.28, out = (0.15 + rand() * 0.28) * v * 0.6;
        from.push(p[0]! + (rand() - 0.5) * 0.3, p[1]!, p[2]! + (rand() - 0.5) * 0.2); vel.push(Math.cos(t) * out, (0.15 + rand() * rand() * 0.5) * v, Math.sin(t) * out * 0.6 + out * 0.5); sort.push(0.4 + rand() * 0.6, rand(), 0.012 + rand() * 0.028, 0);
      }
      if (v > 3.2 && rand() < 0.3 * many) { from.push(p[0]!, p[1]! + 0.1, p[2]!); vel.push((rand() - 0.5) * 0.35, 0.1 + rand() * 0.35, 0.15 + rand() * 0.45); sort.push(4 + rand() * 4, rand(), 0.9 + rand() * 2 * Math.min(1, v / 6), 1); }
    }
    if (from.length) {
      const s = sprayPoints(from, vel, sort, dir, light, { uTime: time, uAlpha: alpha, uWater: { value: water }, uDoor, uPart: part });
      group.add(s.points);
      gone.push(s);
    }
  };
  return { group, part, door, load, alpha, update(t: number) { time.value = t; }, dispose() { gone.forEach((d) => d.dispose()); } };
}
