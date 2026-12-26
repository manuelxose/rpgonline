/**
 * Everything around an outdoor playfield (Hito 06): the valley that continues past the board's edge, its forest,
 * the river leaving the map, distant mountains, the sky, height fog, falling leaves and fireflies, and the colour grade.
 * Configured by MapDef.environment; every effect can be turned down without touching the tactical board.
 */
import * as THREE from 'three';
import { loadKit } from './kit-props';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { Atmosphere, Quality } from './contracts';
import { coniferGeometry, boulderGeometry, groundDetail, riverMaterial, rockDetail, type TerrainShape } from './terrain';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { waterTint } from './water-dressing';
import { plainGeometry, rockSurface, sliced } from './fortress';
import { fbm, mistTexture, softSprite } from './textures';
import { fireless, withHeightFog } from './height-fog';
import { riverSource } from './waterfall';
import { buildOutflowFalls, waterEnds } from './outflows';
import { buildIsland } from './outdoor-island';
import { buildIsletProps } from './islet-props';
import { buildSkyTower } from './sky-tower';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- height fog (shared uniforms, injected into lit materials)
export { heightFog, withHeightFog } from './height-fog';

// ---------------------------------------------------------------- sky dome
export function buildSky(env: EnvironmentDef): THREE.Mesh {
  const sun = sunDirection(env);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(env.sky.zenith) }, horizon: { value: new THREE.Color(env.sky.horizon) },
      sunDir: { value: sun }, sunColor: { value: new THREE.Color(env.sun.color) }, time: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform vec3 zenith, horizon, sunDir, sunColor; uniform float time; varying vec3 vDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 col = mix(horizon, zenith, pow(y, 0.55));
        float s = max(dot(d, sunDir), 0.0);
        col += sunColor * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.35 + pow(s, 3.0) * 0.12);
        // thin high cloud, lit from the sun's side
        vec2 uv = d.xz / (y + 0.12) * 1.6 + vec2(time * 0.004, 0.0);
        float c = smoothstep(0.55, 0.9, n(uv) * 0.6 + n(uv * 2.7) * 0.3 + n(uv * 6.1) * 0.1) * smoothstep(0.02, 0.25, y);
        col = mix(col, mix(horizon * 1.08, sunColor, pow(s, 4.0) * 0.6), c * 0.55);
        // below the horizon: the fog colour, so the far valley melts into it
        col = mix(col, horizon * 0.92, smoothstep(0.0, -0.08, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.name = 'sky';
  return sky;
}
export function sunDirection(env: EnvironmentDef): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(env.sun.azimuth), el = THREE.MathUtils.degToRad(env.sun.elevation);
  // azimuth: 0 north (-z), 90 east (+x)
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

// ---------------------------------------------------------------- the valley beyond the board
export interface Surroundings { group: THREE.Group; update(t: number, eye: THREE.Vector3, watch?: THREE.Vector3[]): void; dispose(): void }

/** The board's own trees, in light versions (tools: gltf-transform simplify), for the slopes around it. Those that come between
 *  the camera and what it looks at dissolve. */
function farForest(trees: THREE.Matrix4[], cx: number, cz: number, hash: (a: number, b: number, k: number) => number) {
  const group = new THREE.Group(), made: { dispose(): void }[] = [];
  const eye = { value: new THREE.Vector3(0, 1e4, 0) }, look = { value: new THREE.Vector3() };
  let gone = false;
  const kinds = [['conifer_a', 0.45], ['conifer_b', 0.4], ['broadleaf_b', 0.15]] as const;
  const lists: THREE.Matrix4[][] = kinds.map(() => []);
  trees.forEach((m, i) => { const h = hash(i, 5, 2); lists[h < kinds[0][1] ? 0 : h < kinds[0][1] + kinds[1][1] ? 1 : 2]!.push(m); });
  kinds.forEach(([name], k) => {
    const list = lists[k]!;
    if (!list.length) return;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/assets/models/environment/forest/${name}_far.glb`).then((gltf) => {
      let src: THREE.Mesh | undefined;
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) src ??= o as THREE.Mesh; });
      if (!src || gone) return;
      const geo = plainGeometry(src), mat = withHeightFog(src.material as THREE.MeshStandardMaterial);
      mat.roughness = 0.95; mat.metalness = 0;
      const own = mat.onBeforeCompile;
      mat.onBeforeCompile = (s, r) => {
        own.call(mat, s, r);
        s.uniforms['uEye'] = eye; s.uniforms['uLook'] = look;
        s.vertexShader = 'varying vec3 vTreeAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTreeAt = (instanceMatrix * vec4(position, 1.)).xyz;');
        s.fragmentShader = 'uniform vec3 uEye; uniform vec3 uLook; varying vec3 vTreeAt;\n' + s.fragmentShader.replace('void main() {', `void main() {
          { vec3 ray = uLook - uEye; float k = dot(vTreeAt - uEye, ray) / dot(ray, ray);
            float off = length(vTreeAt - uEye - ray * k), wide = mix(3., 8., clamp(k, 0., 1.));
            float n = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
            if (k < .98 && off < wide * (.8 + n * .4)) discard; }`);
      };
      mat.customProgramCacheKey = () => 'far-tree';
      fireless(mat);
      made.push(geo, mat);
      // eight slices around the board, so the ones behind the camera are not drawn
      const slices: THREE.Matrix4[][] = Array.from({ length: 8 }, () => []);
      for (const m of list) slices[Math.floor((Math.atan2(m.elements[14]! - cz, m.elements[12]! - cx) / Math.PI + 1) * 4) % 8]!.push(m);
      const c = new THREE.Color();
      slices.forEach((slice, s) => {
        if (!slice.length) return;
        const mesh = new THREE.InstancedMesh(geo, mat, slice.length);
        slice.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setScalar(0.7 + hash(i, k + s * 3, 6) * 0.45)); });
        mesh.name = `tree-${name}`;
        mesh.receiveShadow = true;
        mesh.renderOrder = 1; // board, crags, land, forest: what the nearer one hides is not shaded
        made.push(mesh);
        group.add(mesh);
      });
    }).catch((e) => console.error('[forest]', name, e));
  });
  return {
    group,
    look(from: THREE.Vector3, at?: THREE.Vector3) { eye.value.copy(from); look.value.copy(at ?? from); if (!at) eye.value.y = 1e4; },
    dispose() { gone = true; made.forEach((d) => d.dispose()); },
  };
}

export function buildSurroundings(map: GameMap, shape: TerrainShape, env: EnvironmentDef, quality: Quality, renderer: THREE.WebGLRenderer): Surroundings {
  const W = map.width, H = map.height, cx = W / 2, cz = H / 2;
  const group = new THREE.Group();
  group.name = 'surroundings';
  const disposables: { dispose(): void }[] = [];
  // where the river leaves the board, on any side: the middle of its water along that edge and half its width. The edge a
  // river comes in from above has a headwall and its own fall (waterfall.ts): no channel, no fall off the board there
  const src = riverSource(map)?.edge, crags = env.surroundings.terrain === 'mountain';
  const exits = (['N', 'S', 'W', 'E'] as const).flatMap((side) => {
    const across = side === 'N' || side === 'S', at: number[] = [];
    for (let i = 0; i < (across ? W : H); i++) {
      const [x, y] = across ? [i, side === 'N' ? 0 : H - 1] : [side === 'W' ? 0 : W - 1, i];
      if (['water', 'deep'].includes(map.terrainAt(x, y).kind)) at.push(i + 0.5);
    }
    if (side === src || !at.length) return [];
    const mid = at.reduce((a, v) => a + v, 0) / at.length, [ex, ey] = across ? [Math.floor(mid), side === 'N' ? 0 : H - 1] : [side === 'W' ? 0 : W - 1, Math.floor(mid)];
    // in mountain land the river leaves at the level it runs at on the board
    return [{ side, across, mid, half: Math.max(1.5, at.length / 2), level: crags ? map.groundY(ex, ey) - 0.05 : -0.05 }];
  });
  type Exit = (typeof exits)[number];
  /** How far out along a river a point lies, and how far from its winding middle. */
  const along = (e: Exit, wx: number, wz: number) => ({ N: -wz, S: wz - H, W: -wx, E: wx - W })[e.side];
  const bend = (e: Exit, out: number) => e.mid + Math.sin(out * 0.07) * 4 * smooth(0, 20, out);
  const edgeH = (wx: number, wz: number) => shape.heightAt(Math.min(W - 1, Math.max(0, Math.floor(wx))), Math.min(H - 1, Math.max(0, Math.floor(wz))));
  const outside = (wx: number, wz: number) => Math.max(0, -wx, wx - W, -wz, wz - H);
  /** Distance to the nearest river bank out there: 0 or less in the water. */
  const channel = (wx: number, wz: number) => exits.reduce((d, e) => {
    const out = along(e, wx, wz);
    return out < 0 ? d : Math.min(d, Math.abs((e.across ? wx : wz) - bend(e, out)) - e.half);
  }, 99);
  // with a painted backdrop the board floats like a diorama over the painting: no 3D valley, only the river falling off its edges
  const plateau = !!env.backdrop;
  const sill = (wx: number, wz: number) => (exits.find((e) => along(e, wx, wz) > 0) ?? exits[0]!).level;
  const heightOut = (wx: number, wz: number) => {
    const d = outside(wx, wz);
    if (d <= 0) return -3;
    const e = edgeH(wx, wz);
    const hills = smooth(3, 55, d) * (10 + fbm(wx * 0.02, wz * 0.02, 64, 5, 3) * 12) + (fbm(wx * 0.08, wz * 0.08, 64, 11, 4) - 0.5) * 2.2 * smooth(1, 8, d);
    let y = e * (1 - smooth(4, 20, d)) + 0.4 * smooth(4, 20, d) + hills;
    if (crags) {
      // the land breaks up at once: ledges and ridges climbing away, never so steep that they come between the camera and the board
      const ridge = (f: number, k: number) => 1 - Math.abs(fbm(wx * f + k, wz * f - k, 64, 7 + k, 4) - 0.5) * 4;
      const shelf = fbm(wx * 0.05, wz * 0.05, 64, 41, 3), terraces = Math.round((shelf - 0.5) * 9) * 1.5;
      const wild = terraces * 0.5 + (fbm(wx * 0.3, wz * 0.3, 64, 13, 3) - 0.5) * 2.4 + Math.max(0, ridge(0.018, 3)) * Math.min(46, d * 0.55) * smooth(8, 45, d);
      y = e * (1 - smooth(1.5, 26, d)) + wild * smooth(0.4, 9, d) - 2.5 * smooth(2, 14, d) * (1 - smooth(20, 40, d));
    }
    const ch = channel(wx, wz);
    if (crags) { if (ch < 3) y = THREE.MathUtils.lerp(sill(wx, wz) - 0.9, y, smooth(-0.3, 3, ch)); }
    else if (ch < 5.5) y = THREE.MathUtils.lerp(-0.45, y, smooth(-0.2, 5.5, ch));
    return y;
  };
  const S = 340, SEG = quality === 'low' ? 80 : crags ? 190 : 120;
  const geo = new THREE.PlaneGeometry(S, S, SEG, SEG).rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    // crags need their detail beside the board: the grid is packed there and opens out with distance
    const pack = (v: number) => { const t = v / (S / 2); return crags ? (t * 0.3 + t * Math.abs(t) ** 2.2 * 0.7) * S / 2 : v; };
    const wx = pack(pos.getX(i)) + cx, wz = pack(pos.getZ(i)) + cz;
    pos.setXYZ(i, wx, heightOut(wx, wz) - (crags ? 0 : 0.25 * (1 - smooth(5, 9, outside(wx, wz)))), wz); // under the fine rim below
  }
  const twilight = env.look === 'twilight'; // its grass is painted in its own colour: the land only darkens it
  const [grass, forest, rock, bank] = (twilight ? [0x96a0a0, 0x68787c, 0x7c7c88, 0x6a6a72] : [0x5f7a3c, 0x45532e, 0x6e6a60, 0x4a4636]).map((h) => new THREE.Color(h)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color], c = new THREE.Color();
  const dress = (geo: THREE.BufferGeometry) => {
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), col = new Float32Array(pos.count * 3), uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i), wz = pos.getZ(i), slope = 1 - nor.getY(i), n = fbm(wx * 0.05, wz * 0.05, 64, 21, 3);
    c.copy(grass).lerp(forest, smooth(0.35, 0.7, n)).lerp(rock, smooth(0.18, 0.42, slope)).lerp(bank, 1 - smooth(0, 3.5, channel(wx, wz)));
    c.multiplyScalar(0.85 + fbm(wx * 0.3, wz * 0.3, 64, 2, 2) * 0.3);
    col.set([c.r, c.g, c.b], i * 3);
    uv.set([wx / 4, wz / 4], i * 2);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
  };
  dress(geo);
  // the first cells out, in one-cell steps from the board's own edge, so no gap shows between the two
  const RIM = 9, rim: number[] = [], rimIndex: number[] = [], RW = W + RIM * 2 + 1, RH = H + RIM * 2 + 1;
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) {
    const wx = i - RIM, wz = j - RIM;
    rim.push(wx, outside(wx, wz) > 0 ? heightOut(wx, wz) : edgeH(wx, wz) - 0.06, wz);
    if (i < RW - 1 && j < RH - 1 && outside(wx + 0.5, wz + 0.5) > 0) { const a = j * RW + i; rimIndex.push(a, a + RW, a + 1, a + 1, a + RW, a + RW + 1); }
  }
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3));
  rimGeo.setIndex(rimIndex);
  dress(rimGeo);
  const litter = plateau || crags ? null : new THREE.TextureLoader().load(`/assets/textures/${twilight ? 'valley/woodland-color' : 'ground/grass'}.webp`);
  if (litter) { litter.wrapS = litter.wrapT = THREE.RepeatWrapping; litter.colorSpace = THREE.SRGBColorSpace; disposables.push(litter); }
  const groundMat = crags ? fireless(withHeightFog(quality === 'low' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 }) : sliced(rockSurface(new THREE.MeshStandardMaterial({ vertexColors: true }), groundDetail().map))))
    : withHeightFog(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, map: litter, color: litter ? new THREE.Color().setScalar(3.4) : 0xffffff }));
  const land = new THREE.Mesh(geo, groundMat), shore = new THREE.Mesh(rimGeo, groundMat);
  if (crags) { land.name = 'land'; land.renderOrder = 0.75; shore.visible = false; } // its own grid is fine enough beside the board
  land.receiveShadow = shore.receiveShadow = true;
  if (!plateau) group.add(land, shore); // shortcut: the land is still built (a few ms) when a painting replaces it; skip it if load time matters
  disposables.push(geo, rimGeo, groundMat);

  // the river continues past the map, in its channel
  const riverMat = riverMaterial(!!env.water, twilight), shallow = new THREE.Color(env.water?.shallow ?? 0x46646c), deep = new THREE.Color(env.water?.deep ?? 0x0e2a30);
  if (!plateau) for (const e of exits) {
    const g = new THREE.PlaneGeometry(1, 1, 8, 60).rotateX(-Math.PI / 2), flip = e.side === 'N' || e.side === 'E' ? -1 : 1;
    const p = g.getAttribute('position') as THREE.BufferAttribute, tint = new Float32Array(p.count * 4), flow = new Float32Array(p.count * 2), uv = g.getAttribute('uv'), c = new THREE.Color();
    const wet = (x: number, y: number) => map.inBounds(x, y) && ['water', 'deep', 'falls'].includes(map.terrainAt(x, y).kind);
    for (let i = 0; i < p.count; i++) {
      const out = (p.getZ(i) + 0.5) * 170 - 0.02, side = p.getX(i) * 2, at = bend(e, out) + side * (e.half + (crags ? THREE.MathUtils.lerp(0.1, 2, smooth(0, 20, out)) : 1.4)) * flip;
      const wx = e.across ? at : e.side === 'W' ? -out : W + out, wz = e.across ? (e.side === 'N' ? -out : H + out) : at;
      p.setXYZ(i, wx, e.level, wz);
      uv.setXY(i, wx * 0.25, wz * 0.25);
      const t = smooth(0.1, twilight ? 0.3 : 0.8, 1 - Math.abs(side));
      c.copy(shallow).lerp(deep, t);
      tint.set([c.r, c.g, c.b, twilight ? smooth(0, 0.14, 1 - Math.abs(side)) * 0.42 + t * 0.5 : 0.55 + t * 0.35], i * 4); // the valley's thins out to nothing at its banks, like the board's (riverTint)
      flow.set(e.across ? [0, e.side === 'N' ? -0.4 : 0.4] : [e.side === 'W' ? -0.4 : 0.4, 0], i * 2);
      if (!crags) continue;
      // a mountain river: the colours it leaves the board with, and its run
      const edge = e.mid + side * (e.half - 0.05), [r, gr, b, a] = waterTint(map, wet, e.across ? edge : e.side === 'W' ? 0.5 : W - 0.5, e.across ? (e.side === 'N' ? 0.5 : H - 0.5) : edge, true, false);
      tint.set([r * 0.6, gr * 0.6, b * 0.6, Math.min(1, a + 0.08)], i * 4);
      flow.set(e.across ? [0, e.side === 'N' ? -1.1 : 1.1] : [e.side === 'W' ? -1.1 : 1.1, 0], i * 2);
    }
    g.setAttribute('color', new THREE.BufferAttribute(tint, 4));
    g.setAttribute('flow', new THREE.BufferAttribute(flow, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, riverMat);
    m.name = 'river';
    m.renderOrder = 2;
    group.add(m);
    disposables.push(g);
  }

  // where water leaves a floating board, over its rim or into the air between islets, it falls (outflows.ts); the river's source edge is waterfall.ts's
  const outflow = plateau ? buildOutflowFalls(map, waterEnds(map, src).flows) : null;
  if (outflow) { group.add(outflow.group); disposables.push(outflow); }

  if (plateau && !map.def.id.startsWith('raven_tower_')) {
    const island = buildIsland(map, shape, env, quality, renderer);
    group.add(island.group);
    disposables.push(island);
  }
  // Blender set pieces on the islets: the ruin, the camp, the wreck, the bridge in (islet-props.ts)
  const props = plateau ? buildIsletProps(map, shape, env) : null;
  if (props) { group.add(props.group); disposables.push(props); }
  // a way up off the board's edge: the rope bridge and La Torre del Cuervo beyond it (sky-tower.ts)
  const tower = buildSkyTower(map, env, quality, rockDetail().map, groundDetail().map);
  group.add(tower.group);
  disposables.push(tower);
  if (plateau) return { group, update(t, eye, watch) { outflow?.update(t); props?.update(t, eye, watch); }, dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };

  // the forest: a thick rim round the board, dense on the valley sides, thinning on the far ridges, never in the river. Planted
  // from the board outwards, so whatever the quality can afford stands where it is seen
  const trees: { m: THREE.Matrix4; d: number }[] = [], rocks: THREE.Matrix4[] = [];
  const cap = { low: 450, medium: 900, high: 1500, ultra: 2400 }[quality];
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const hash = (a: number, b: number, k: number) => { const s = Math.sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
  for (let gz = -70; gz < H + 70; gz += 1.45) for (let gx = -70; gx < W + 70; gx += 1.45) {
    const wx = gx + (hash(gx, gz, 1) - 0.5) * 1.5, wz = gz + (hash(gx, gz, 2) - 0.5) * 1.5;
    const d = outside(wx, wz);
    if (d < 0.6 || channel(wx, wz) < (crags ? 3 : 1.5)) continue;
    if (map.def.upper && (wx > W || wz > H)) continue; // nothing tall between the camera and a castle
    if (crags && Math.abs(heightOut(wx + 0.7, wz) - heightOut(wx - 0.7, wz)) + Math.abs(heightOut(wx, wz + 0.7) - heightOut(wx, wz - 0.7)) > 2.2) continue; // too steep to root
    const cluster = fbm(wx * 0.06, wz * 0.06, 64, 33, 3);
    const p = env.surroundings.trees * (d < 12 && !crags ? 1 : smooth(0.3, 0.6, cluster)) * (1 - smooth(45, 70, d));
    if (hash(gx, gz, 3) > p) { if (hash(gx, gz, 4) < 0.012 * (1 - smooth(20, 40, d))) rocks.push(new THREE.Matrix4().compose(new THREE.Vector3(wx, heightOut(wx, wz) - 0.1, wz), q.setFromAxisAngle(up, hash(gx, gz, 5) * 6), new THREE.Vector3().setScalar(1 + hash(gx, gz, 6) * 2))); continue; }
    const s = 1.1 + hash(gx, gz, 7) * 0.8 + smooth(0, 30, d) * 0.5;
    trees.push({ d, m: new THREE.Matrix4().compose(new THREE.Vector3(wx, heightOut(wx, wz) - 0.05, wz), q.setFromAxisAngle(up, hash(gx, gz, 8) * 6.28), new THREE.Vector3(s, s * (0.9 + hash(gx, gz, 9) * 0.4), s)) });
  }
  trees.sort((a, b) => a.d - b.d).splice(cap);
  const stands = crags && quality !== 'low' ? farForest(trees.map((t) => t.m), cx, cz, hash) : null;
  if (stands) { group.add(stands.group); disposables.push(stands); trees.length = 0; }
  const treeGeo = coniferGeometry(7, 0), vegMat = withHeightFog(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  const tc = new THREE.Color(), crowns: { mesh: THREE.InstancedMesh; base: THREE.Matrix4[]; fold: Float32Array }[] = [];
  const plant = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shade = 1) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, tc.setRGB(0.85 + hash(i, 1, 1) * 0.3, 0.85 + hash(i, 2, 1) * 0.3, 0.85 + hash(i, 3, 1) * 0.2).multiplyScalar(shade)); });
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    group.add(mesh);
    disposables.push(mesh);
    if (twilight) crowns.push({ mesh, base: list, fold: new Float32Array(list.length).fill(1) });
    return mesh;
  };
  // the nearest wear the board's own species, in their far version (art/scripts/forest-lod.mjs); the procedural tree stands in
  // for them until they load, and for the rest for good
  const close = twilight ? cap : { low: 0, medium: 420, high: 900, ultra: 1200 }[quality], species = twilight ? ['far_tree', 'far_tree_b', 'far_tree', 'far_tree'] : ['conifer_a', 'conifer_b', 'conifer_a', 'broadleaf_b'];
  for (const [i, name] of [...new Set(species)].entries()) {
    const mine = trees.slice(0, close).filter((_, k) => species[Math.floor(hash(k, 5, 2) * species.length)] === name).map((t) => t.m);
    if (!mine.length) continue;
    const mesh = plant(treeGeo, vegMat, mine, twilight ? 0.62 : 1);
    loadKit(twilight ? `rellegar_${name}` : `forest/far_${name}`).then(([part]) => {
      if (!part || !mesh.parent) return;
      mesh.geometry = part.geometry;
      // its normals round the crown (forest_lod.py): the back of a leaf is lit like its face
      if (!twilight) part.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
      mesh.material = part.material;
      mesh.boundingSphere = null;
    }).catch(() => console.warn('[forest] far', name, i));
  }
  plant(treeGeo, vegMat, trees.slice(close).map((t) => t.m), 0.5);
  const rockGeo = boulderGeometry(9), stones = new THREE.InstancedMesh(rockGeo, vegMat, rocks.length);
  rocks.forEach((m, i) => stones.setMatrixAt(i, m));
  group.add(stones);
  disposables.push(treeGeo, rockGeo, vegMat);

  // distant mountains: ridged cones that the fog turns into blue silhouettes
  if (env.surroundings.mountains) {
    const mm = new THREE.MeshStandardMaterial({ color: 0x4a4f58, roughness: 1, flatShading: true });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + hash(i, 0, 1) * 0.4, r = 150 + hash(i, 1, 1) * 70;
      const g = new THREE.ConeGeometry(45 + hash(i, 2, 1) * 40, 38 + hash(i, 3, 1) * 34, 22, 8);
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = fbm(x * 0.04 + i, z * 0.04, 64, i, 4);
        const ridge = 1 - Math.abs(n - 0.5) * 2;
        p.setXYZ(k, x * (0.75 + n * 0.5), y + ridge * 7 * (1 - Math.abs(y) / 40), z * (0.75 + n * 0.5));
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mm);
      m.position.set(cx + Math.cos(a) * r, 8, cz + Math.sin(a) * r);
      group.add(m);
      disposables.push(g);
    }
    disposables.push(mm);
  }
  // ruins on the hillsides: the old watch line the fort belonged to
  if (env.surroundings.ruins) {
    const sm = withHeightFog(new THREE.MeshStandardMaterial({ color: 0x8a8476, roughness: 0.95, flatShading: true }));
    const spots = [[W + 9, -6], [-8, H * 0.35], [W * 0.55, H + 10], [-14, -10]];
    spots.forEach(([x, z], i) => {
      const parts = new THREE.Group();
      const tower = new THREE.CylinderGeometry(1.1, 1.3, 3.2 + i, 10, 1, true);
      const tp = tower.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < tp.count; k++) if (tp.getY(k) > 0) tp.setY(k, tp.getY(k) - hash(k % 11, i, 3) * 1.4);
      tower.computeVertexNormals();
      parts.add(new THREE.Mesh(tower, sm));
      const wall = new THREE.BoxGeometry(4, 1.2 + hash(i, 5, 2), 0.6).translate(2.6, -0.8, 0);
      parts.add(new THREE.Mesh(wall, sm));
      parts.position.set(x!, heightOut(x!, z!) + 1.2, z!);
      parts.rotation.y = i * 1.3;
      group.add(parts);
      disposables.push(tower, wall);
    });
    disposables.push(sm);
  }
  return {
    group,
    update(t, eye, watch) {
      outflow?.update(t);
      stands?.look(eye, watch?.[0]);
      // round crowns are wider than conifers: those between the eye and what is watched fold down, like the board's own
      if (!watch) return;
      const at = new THREE.Vector3(), rel = new THREE.Vector3(), low = new THREE.Matrix4();
      const rays = watch.map((w) => { const d = w.clone().sub(eye), len = d.length(); return { d: d.divideScalar(len), len }; });
      for (const { mesh, base, fold } of crowns) for (let i = 0; i < base.length; i++) {
        at.setFromMatrixPosition(base[i]!);
        if (outside(at.x, at.z) > 14) continue; // farther out the hill hides nothing on the board
        at.y += 2.4;
        const hides = rays.some(({ d, len }) => { const along = rel.copy(at).sub(eye).dot(d); return along > 0 && along < len - 0.8 && rel.addScaledVector(d, -along).length() < 3; });
        const want = hides ? 0.12 : 1, cur = fold[i]!;
        if (Math.abs(cur - want) < 0.01) continue;
        fold[i] = cur + (want - cur) * 0.2;
        mesh.setMatrixAt(i, low.copy(base[i]!).scale(rel.set(1, fold[i]!, 1)));
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}

// ---------------------------------------------------------------- particles: falling leaves, fireflies
interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

export function createLeaves(b: Bounds, count: number, groundAt: (x: number, z: number) => number): Atmosphere {
  const geo = new THREE.BufferGeometry().setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]); // pointed, and curled along the midrib
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.042, 0, 0.012, -0.012, -0.017, 0, 0.016, -0.013, 0, 0.042, 0, 0.012, 0.016, 0.013, 0.006, -0.012, 0.017, 0.006], 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  const st = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), r: new THREE.Euler(), spin: new THREE.Vector3(), phase: Math.random() * 6, fall: 0.18 + Math.random() * 0.2 }));
  const reset = (s: typeof st[number], any: boolean) => {
    s.p.set(b.minX + Math.random() * (b.maxX - b.minX), 0, b.minZ + Math.random() * (b.maxZ - b.minZ));
    s.p.y = groundAt(s.p.x, s.p.z) + (any ? Math.random() * 5 : 5 + Math.random());
    s.spin.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  };
  const palette = [0x9a5a22, 0xb07a2a, 0x7a4a1c, 0x8a8a30, 0x6a3a18].map((c) => new THREE.Color(c));
  st.forEach((s, i) => { reset(s, true); mesh.setColorAt(i, palette[i % palette.length]!); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  return {
    object: mesh,
    update(dt, t) {
      st.forEach((s, i) => {
        s.p.y -= s.fall * dt;
        s.p.x += Math.sin(t * 0.9 + s.phase) * 0.25 * dt + 0.08 * dt;
        s.p.z += Math.cos(t * 0.7 + s.phase) * 0.18 * dt;
        s.r.set(s.r.x + s.spin.x * dt, s.r.y + s.spin.y * dt, s.r.z + s.spin.z * dt);
        if (s.p.y < groundAt(s.p.x, s.p.z) + 0.02 || s.p.x > b.maxX) reset(s, false);
        mesh.setMatrixAt(i, m.compose(s.p, q.setFromEuler(s.r), one));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.removeFromParent(); },
  };
}

export function createFireflies(b: Bounds, count: number, groundAt: (x: number, z: number) => number, hue: [number, number, number] = [0.75, 0.62, 0.25]): Atmosphere {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const seeds = Array.from({ length: count }, () => ({ x: b.minX + Math.random() * (b.maxX - b.minX), z: b.minZ + Math.random() * (b.maxZ - b.minZ), h: 0.4 + Math.random() * 1.3, ph: Math.random() * 10, sp: 0.3 + Math.random() * 0.5 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ map: softSprite(), size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const object = new THREE.Points(geo, mat);
  object.frustumCulled = false;
  return {
    object,
    update(_dt, t) {
      seeds.forEach((s, i) => {
        const x = s.x + Math.sin(t * s.sp + s.ph) * 0.8, z = s.z + Math.cos(t * s.sp * 0.8 + s.ph) * 0.8;
        pos.set([x, groundAt(x, z) + s.h + Math.sin(t * 1.3 + s.ph) * 0.15, z], i * 3);
        const glow = Math.max(0, Math.sin(t * 1.7 + s.ph * 3)) ** 3;
        col.set([hue[0] * glow, hue[1] * glow, hue[2] * glow], i * 3); // dim: the diorama blur and bloom swell bright points into discs
      });
      (geo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes['color'] as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); object.removeFromParent(); },
  };
}

// ---------------------------------------------------------------- colour grade (last pass, display space)
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    saturation: { value: 1 }, contrast: { value: 1 }, vignette: { value: 0 },
    lift: { value: new THREE.Vector3(0, 0, 0) }, gain: { value: new THREE.Vector3(1, 1, 1) },
    grain: { value: 0 }, dither: { value: 0 }, time: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float saturation, contrast, vignette, grain, dither, time; uniform vec3 lift, gain; varying vec2 vUv;
    float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
    float bayer8(vec2 a) { return bayer2(a * 0.25) * 0.0625 + bayer2(a * 0.5) * 0.25 + bayer2(a); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * gain + lift * (1.0 - c.rgb);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, saturation);
      col = (col - 0.5) * contrast + 0.5;
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.75, length(d * vec2(1.0, 0.8)));
      // grain lives in the mid tones, a new plate 24 times a second; the ordered pattern breaks the bands of dark gradients
      float g = fract(sin(dot(gl_FragCoord.xy + floor(time * 24.0) * 7.13, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += g * grain * (1.0 - abs(2.0 * clamp(l, 0.0, 1.0) - 1.0)) + (bayer8(gl_FragCoord.xy) - 0.66) * dither * 2.5 / 255.0;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

/**
 * HD-2D diorama focus, depth based: around the view centre (`focus` ± `range`, world units) everything is sharp; beyond, blur
 * grows over `ramp` up to `maxBlur` pixels, so the far valley, the sky and close foliage melt like a tilt-shift miniature
 * while the tactical area keeps its edges. A 24-tap golden-angle gather; sharp neighbours never bleed into the blur.
 */
export const DioramaShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null },
    near: { value: 0.1 }, far: { value: 900 }, focus: { value: 30 }, range: { value: 8 }, ramp: { value: 18 }, maxBlur: { value: 6 }, nearScale: { value: 0.55 },
    /** Hot air: how many pixels it bends what is behind it, where the scene left its mark in the alpha (sculpted.ts). */ heat: { value: 0 }, time: { value: 0 },
    texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    #include <packing>
    uniform sampler2D tDiffuse, tDepth; uniform float near, far, focus, range, ramp, maxBlur, nearScale, heat, time; uniform vec2 texel; varying vec2 vUv;
    // nearer than the focus blurs less: figures low on screen, closer to the eye, keep their read
    float coc(vec2 uv) { float d = -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far) - focus; return smoothstep(range, range + ramp, d < 0.0 ? -d * nearScale : d); }
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 at = vUv;
      if (heat > 0.0 && base.a < 0.99) {
        vec2 p = vUv / texel * (focus / 17.0) / 1080.0;
        at += vec2(sin(p.y * 88.0 + time * 6.1 + sin(p.x * 41.0 + time * 1.9) * 1.5), 0.6 * sin(p.y * 61.0 + p.x * 47.0 + time * 4.7)) * clamp(1.0 - base.a, 0.0, 1.0) * heat * texel;
        base = texture2D(tDiffuse, at);
      }
      base.a = 1.0;
      float c = coc(at);
      if (c < 0.02) { gl_FragColor = base; return; }
      vec3 acc = base.rgb; float sum = 1.0;
      for (int i = 0; i < 24; i++) {
        float f = float(i) + 0.5, a = f * 2.39996, r = sqrt(f / 24.0) * c * maxBlur;
        vec2 uv = at + vec2(cos(a), sin(a)) * r * texel;
        float w = smoothstep(0.0, 0.3, coc(uv));
        acc += texture2D(tDiffuse, uv).rgb * w; sum += w;
      }
      gl_FragColor = vec4(acc / sum, base.a);
    }`,
};

/** The diorama pass reads the depth the scene pass left in the composer's buffer. */
export class DioramaPass extends ShaderPass {
  constructor() { super(DioramaShader); }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt?: number, mask?: boolean) {
    this.uniforms['tDepth']!.value = read.depthTexture;
    super.render(renderer, write, read, dt ?? 0, mask ?? false);
  }
  /** Keeps the focus on the view centre at the camera's distance; strength 0–1 scales the blur. */
  aim(camera: THREE.PerspectiveCamera, target: THREE.Vector3, strength: number, width: number, height: number) {
    const u = this.uniforms, focus = camera.position.distanceTo(target);
    u['near']!.value = camera.near; u['far']!.value = camera.far; u['focus']!.value = focus;
    u['range']!.value = focus * 0.18; u['ramp']!.value = focus * 0.4;
    u['maxBlur']!.value = strength * 13 * (height / 1080);
    (u['texel']!.value as THREE.Vector2).set(1 / width, 1 / height);
  }
}

let shaftTex: THREE.Texture | null = null;
/** Soft beam: gaussian across, fading in at the ground and out toward the sky. */
function shaftTexture(): THREE.Texture {
  if (shaftTex) return shaftTex;
  const w = 64, h = 256, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!, img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / (w - 1) - 0.5, v = 1 - y / (h - 1); // v 0 at the ground
    const across = Math.exp(-(u * u) / 0.03), along = Math.min(1, v / 0.18) * Math.pow(1 - v, 1.4);
    const a = Math.round(255 * across * along), i = (y * w + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a;
  }
  g.putImageData(img, 0, 0);
  shaftTex = new THREE.CanvasTexture(c);
  shaftTex.colorSpace = THREE.SRGBColorSpace;
  return shaftTex;
}

/**
 * Sunbeams slanting down the sun's direction onto clearings: additive soft planes turned toward the eye about their own axis,
 * slowly breathing. Faint on purpose (`strength` 0–1 tops out at a low alpha): they set the light, never hide a cell.
 */
export function createSunShafts(b: Bounds, env: EnvironmentDef, strength: number, count: number, groundAt: (x: number, z: number) => number, eye: () => THREE.Vector3): Atmosphere {
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({ map: shaftTexture(), color: env.sun.color, transparent: true, opacity: 0.28 * strength, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'sun-shafts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const axis = sunDirection(env).normalize();
  const seeds = Array.from({ length: count }, (_, i) => {
    const x = b.minX + ((i * 0.618034 + 0.31) % 1) * (b.maxX - b.minX), z = b.minZ + ((i * 0.414214 + 0.17) % 1) * (b.maxZ - b.minZ);
    return { base: new THREE.Vector3(x, groundAt(x, z) - 0.2, z), w: 1.4 + (i % 3) * 0.8, len: 12 + (i % 4) * 3, ph: i * 1.7 };
  });
  const m = new THREE.Matrix4(), right = new THREE.Vector3(), normal = new THREE.Vector3(), to = new THREE.Vector3(), tint = new THREE.Color();
  return {
    object: mesh,
    update(_dt, t) {
      const e = eye();
      seeds.forEach((s, i) => {
        to.subVectors(e, s.base);
        right.crossVectors(axis, to).normalize();
        normal.crossVectors(right, axis).normalize();
        m.makeBasis(right.clone().multiplyScalar(s.w), axis.clone().multiplyScalar(s.len), normal).setPosition(s.base);
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, tint.setScalar(0.55 + 0.45 * Math.sin(t * 0.35 + s.ph)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.removeFromParent(); },
  };
}

/**
 * The painted backdrop of an outdoor map (HD-2D), on the same idea as the underground dome: a full-screen pass behind everything
 * that rebuilds each pixel's view ray. Looking down it meets the painting of the land, laid flat far under the board (so the
 * camera's own movement gives the parallax); looking up, the sky panorama; at the horizon both melt into the haze.
 */
export function buildBackdrop(map: GameMap, env: EnvironmentDef): THREE.Mesh {
  const bd = env.backdrop!, loader = new THREE.TextureLoader();
  const load = (p: string) => { const t = loader.load(p.startsWith('/') ? p : `/${p}`); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const below = load(bd.below), sky = load(bd.sky);
  sky.wrapS = below.wrapS = below.wrapT = THREE.MirroredRepeatWrapping;
  sky.minFilter = THREE.LinearFilter; // no mipmaps: the azimuth seam would pick the smallest one along a line
  sky.generateMipmaps = false;
  const a = THREE.MathUtils.degToRad(bd.rotation ?? 0);
  const material = new THREE.ShaderMaterial({
    depthWrite: false, fog: false,
    uniforms: {
      belowMap: { value: below }, skyMap: { value: sky }, mistMap: { value: mistTexture() },
      center: { value: new THREE.Vector3(map.width / 2, -6, map.height / 2) },
      spin: { value: new THREE.Vector2(Math.cos(a), Math.sin(a)) },
      zoom: { value: bd.scale ?? 1 }, haze: { value: new THREE.Color(env.fog.color) },
      tint: { value: new THREE.Color(env.sun.color).lerp(new THREE.Color(1, 1, 1), 0.6) },
      turn: { value: (bd.rotation ?? 0) / 360 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        // the view offset that lifts the aim point lives in projectionMatrix[2]
        vec3 ray = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.);
        vDir = ray * mat3(viewMatrix);
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D belowMap, skyMap, mistMap; uniform vec3 center, haze, tint; uniform vec2 spin; uniform float zoom, turn;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        // the land below is a flat painting lying DEPTH under the board: the eye's own position gives the parallax
        const float DEPTH = 110., SIZE = 365.;
        vec3 eye = cameraPosition - center;
        float t = (-DEPTH - eye.y) / min(dir.y, -.0001);
        vec2 flat2 = (eye + dir * t).xz;
        vec2 uv = .5 + mat2(spin.x, spin.y, -spin.y, spin.x) * flat2 / (SIZE * zoom);
        float away = length(flat2) / (SIZE * zoom * .5);
        // past its edge the painting mirrors on (more ridges), thinning into the haze with distance
        vec3 low = texture2D(belowMap, uv).rgb * tint;
        // A nearer bank of valley mist slides across the painted treetops as the camera moves.
        vec2 bank = eye.xz + dir.xz * ((-32. - eye.y) / min(dir.y, -.0001));
        float wisps = texture2D(mistMap, bank * vec2(.012, .023)).a;
        vec3 valley = vec3(.16, .24, .28);
        low = mix(low * vec3(.62, .78, .9), valley, .17 + .44 * wisps);
        low = mix(low, haze, smoothstep(.85, 3., away) * .65);
        float az = atan(dir.x, -dir.z) / 6.28318 + .5 + turn;
        float v = .17 + max(asin(clamp(dir.y, -1., 1.)), 0.) / 1.5708 * .83;
        vec3 high = texture2D(skyMap, vec2(az * 2., v)).rgb;
        vec3 col = mix(low, haze, smoothstep(-.2, -.01, dir.y) * .7);
        col = mix(col, mix(haze, high, smoothstep(0., .05, dir.y)), smoothstep(-.025, .01, dir.y));
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.name = 'outdoor-backdrop';
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  material.addEventListener('dispose', () => { below.dispose(); sky.dispose(); });
  return mesh;
}
