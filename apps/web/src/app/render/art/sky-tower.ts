import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import { descentRuns } from './descent';
import { woodTextures } from './textures';

/** Cells of void the rope bridge spans before it lands on the tower's forecourt. */
const SPAN = 14;
/** From the tower's centre (the GLB's origin) to where the bridge lands, along its gate's axis (art/scripts/raven_tower.py). */
const FORECOURT = 21.6; // the causeway's end at the rock's rim (CAUSEWAY there)
/** The model is built at 1 : 1 with the board; drawn larger it towers over the pass like a city, its gate twice a man's height. */
const SCALE = 1.4;
const SAG = 1.3;
/** How far the bridgehead's stone landing juts out past the board's edge, over the cliff. */
const LEDGE = 1.5;

/**
 * La Torre del Cuervo from outside: wherever a way up (`<`) runs off the board's edge, a rope bridge sags across the void
 * from a stone bridgehead jutting out of the edge (a landing, two pylons and a lintel) to the forecourt of the tower (art/scripts/raven_tower.py), which stands on its own
 * spire of rock beyond, seventy cells tall, its foot sunk into the haze. Scenery only: the way out is the `<` cells,
 * level with the ground they open from (descent.ts leaves an edge run without treads).
 */
export function buildSkyTower(map: GameMap, env: EnvironmentDef, quality: Quality) {
  const group = new THREE.Group();
  group.name = 'sky-tower';
  const disposables: { dispose(): void }[] = [];
  let disposed = false;
  const runs = descentRuns(map).runs.filter((r) => r.edge);
  const haze = new THREE.Color(env.fog.color);
  for (const r of runs) {
    const d = new THREE.Vector3(r.dx, 0, r.dy), across = new THREE.Vector3(-r.dy, 0, r.dx);
    // the bridge leaves from the end of the landing past the middle of the run's far edge
    const mid = new THREE.Vector3(r.x0 + 0.5, 0, r.y0 + 0.5).addScaledVector(across, (r.width - 1) / 2).addScaledVector(d, r.length - 0.5);
    const edge = mid.clone().addScaledVector(d, 0.5).setY(r.base);
    const a = edge.clone().addScaledVector(d, LEDGE), b = a.clone().addScaledVector(d, SPAN);
    group.add(bridgehead(edge, d, across, r.width, disposables), bridge(a, b, across, disposables));
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.loadAsync('/assets/models/environment/raven_tower.glb').then((gltf) => {
      const lod = gltf.scene.getObjectByName(quality === 'low' ? 'LOD1' : 'LOD0');
      if (!lod || disposed) return;
      lod.position.copy(b).addScaledVector(d, FORECOURT * SCALE);
      lod.scale.multiplyScalar(SCALE);
      lod.rotation.y = -Math.atan2(r.dy, r.dx); // the gate (model -x) looks back along the bridge
      lod.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.raycast = () => {};
        for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
          if (m.name === 'tower_rock') { m.flatShading = true; sinkIntoHaze(m, haze, a.y - 14, 40); }
          if (m.name === 'tower_ground') m.flatShading = true;
          if (m.name === 'tower_glow') m.emissiveIntensity = 0.7; // lamplight in the windows, not a lighthouse under bloom
          m.needsUpdate = true;
          disposables.push(m, ...[m.map, m.normalMap, m.roughnessMap].filter((t): t is THREE.Texture => !!t));
        }
        disposables.push(mesh.geometry);
      });
      group.add(lod);
    }).catch((e) => console.warn('raven_tower.glb', e));
  }
  return { group, dispose() { disposed = true; disposables.forEach((x) => x.dispose()); group.removeFromParent(); } };
}

/** Rock below the bridge turns to the haze and fades out as it sinks. */
function sinkIntoHaze(mat: THREE.MeshStandardMaterial, haze: THREE.Color, top: number, depth: number) {
  mat.transparent = true;
  mat.customProgramCacheKey = () => 'sky-tower-rock';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tHaze: { value: haze }, tTop: { value: top }, tDepth: { value: depth } });
    sh.vertexShader = 'varying float tY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  tY = (modelMatrix * vec4(transformed, 1.)).y;');
    sh.fragmentShader = 'varying float tY; uniform vec3 tHaze; uniform float tTop, tDepth;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = mix(outgoingLight, tHaze, smoothstep(tTop, tTop - tDepth, tY) * .85);
      diffuseColor.a *= 1. - smoothstep(tTop - tDepth * .6, tTop - tDepth * 1.2, tY);
      #include <opaque_fragment>`);
  };
}

/** Ashlar of the tower (art/scripts/raven_tower.py), one tile per 4 cells. */
function ashlarMaterial(disposables: { dispose(): void }[]) {
  const tl = new THREE.TextureLoader();
  const tex = (f: string) => { const t = tl.load(`/assets/textures/tower/ashlar-${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; disposables.push(t); return t; };
  const map = tex('color');
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: tex('normal'), roughnessMap: tex('roughness'), color: 0xd8d2c8 });
  disposables.push(mat);
  return mat;
}

/** A box whose texture keeps its scale (a tile per 4 units) whatever its size, so blocks read the same on every piece. */
function stoneBox(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const faces: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // px nx py ny pz nz
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * faces[f]![0] / 4, uv.getY(i) * faces[f]![1] / 4); }
  return g;
}

/**
 * Where the bridge leaves the board: a paved landing jutting LEDGE past the edge on stepped corbels, low parapets along
 * it, and two pylons under a lintel at its end, where the ropes are anchored. All of it beyond the cells: nothing blocks.
 */
function bridgehead(edge: THREE.Vector3, d: THREE.Vector3, across: THREE.Vector3, cells: number, disposables: { dispose(): void }[]) {
  const g = new THREE.Group();
  g.name = 'bridgehead';
  const mat = ashlarMaterial(disposables);
  const w = Math.max(2.6, cells + 0.2), yaw = Math.atan2(d.x, d.z) - Math.PI / 2; // local x along d, z across
  const put = (geo: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0, tilt = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(edge).addScaledVector(d, x).addScaledVector(across, z).setY(edge.y + y);
    m.rotation.set(0, yaw + turn, tilt, 'YXZ');
    m.castShadow = m.receiveShadow = true;
    m.raycast = () => {};
    g.add(m);
    disposables.push(geo);
  };
  put(stoneBox(LEDGE, 0.5, w), LEDGE / 2, -0.255, 0); // the landing, its top a hair under the ground's
  for (let k = 1; k <= 3; k++) put(stoneBox(LEDGE - k * 0.4, 0.45, w - k * 0.3), (LEDGE - k * 0.4) / 2, -0.5 - k * 0.45 + 0.2, 0); // corbels
  for (const s of [-1, 1]) {
    put(stoneBox(LEDGE - 0.55, 0.5, 0.28), (LEDGE - 0.55) / 2, 0.25, s * (w / 2 - 0.14)); // parapet
    const z = s * 1.2;
    put(stoneBox(0.85, 0.35, 0.85), LEDGE - 0.35, 0.17, z); // plinth
    put(stoneBox(0.62, 2.9, 0.62), LEDGE - 0.35, 0.35 + 1.45, z); // pylon
    put(stoneBox(0.78, 0.22, 0.78), LEDGE - 0.35, 3.36, z); // cap
    const cone = new THREE.ConeGeometry(0.5, 0.75, 4).rotateY(Math.PI / 4);
    put(cone, LEDGE - 0.35, 3.47 + 0.375, z);
  }
  put(stoneBox(0.5, 0.42, 2.4 + 0.62), LEDGE - 0.35, 2.75, 0); // the lintel over the bridge's mouth
  // the old barbican either side, fallen: broken wall stubs stepping down along the cliff on their own corbels,
  // a toppled pylon drum and rubble heaped on the landing's corners
  let seed = 23;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const z = s * (w / 2 + 0.45 + k * 0.9), h = [2.2, 1.6, 2.0, 0.9, 0.5][k]! * (0.75 + rand() * 0.4);
      put(stoneBox(0.7, 0.9, 0.92), 0.55, -0.6, z); // its corbel
      put(stoneBox(0.6, h, 0.9), 0.55, h / 2 - 0.15, z);
      if (k === 1 || k === 3) put(stoneBox(0.5, 0.3, 0.6), 0.9 + rand() * 0.3, 0.1, z + s * 0.2, rand() * 2, 0.3); // a block fallen off
    }
    for (let k = 0; k < 7; k++) {
      const sz = 0.18 + rand() * 0.3;
      put(stoneBox(sz * 1.5, sz * 0.8, sz), 0.25 + rand() * (LEDGE - 0.6), sz * 0.35, s * (w / 2 - 0.35 - rand() * 0.4), rand() * 3, (rand() - 0.5) * 0.5);
    }
  }
  const drum = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10).rotateZ(Math.PI / 2);
  put(drum, LEDGE + 0.1, -0.1, -(w / 2 + 1.4), 0.6);
  return g;
}

/** A rope bridge from a to b: planks across two deck ropes, hand ropes with hangers, anchored to the bridgehead's pylons. */
function bridge(a: THREE.Vector3, b: THREE.Vector3, across: THREE.Vector3, disposables: { dispose(): void }[]) {
  const g = new THREE.Group();
  g.name = 'rope-bridge';
  let seed = 9;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const along = (t: number, side: number, lift: number, sag: number) =>
    a.clone().lerp(b, t).addScaledVector(across, side).setY(THREE.MathUtils.lerp(a.y, b.y, t) + lift - sag * 4 * t * (1 - t));
  const deckY = (t: number) => THREE.MathUtils.lerp(a.y, b.y, t) - SAG * 4 * t * (1 - t);
  // planks: one every 0.24, each across the deck and tilted with the rope's slope, a few gone, a few askew
  const wood = woodTextures('dark');
  const plankMat = new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normalMap, roughness: 0.95, color: 0xcabda8 });
  const plankGeo = new THREE.BoxGeometry(0.2, 0.06, 1.5); // x along the bridge, z across it
  const len = a.distanceTo(b), n = Math.floor(len / 0.24), yaw = Math.atan2(across.x, across.z);
  const planks = new THREE.InstancedMesh(plankGeo, plankMat, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    if (rand() < 0.05 && t > 0.15 && t < 0.85) continue;
    const slope = Math.atan2(deckY(t + 0.01) - deckY(t - 0.01), len * 0.02);
    e.set(0, yaw + (rand() - 0.5) * 0.08, slope + (rand() - 0.5) * 0.05, 'YXZ');
    m4.compose(along(t, (rand() - 0.5) * 0.06, -0.03, SAG), q.setFromEuler(e), new THREE.Vector3(1, 1, 0.9 + rand() * 0.12));
    planks.setMatrixAt(k++, m4);
  }
  planks.count = k;
  planks.castShadow = planks.receiveShadow = true;
  planks.raycast = () => {};
  g.add(planks);
  // ropes: two under the deck's edges, two hand ropes from the pylons; hangers tie them every half cell
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x5e4e38, roughness: 1 });
  const rope = (pts: THREE.Vector3[], r: number) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 2), r, 5);
    const mesh = new THREE.Mesh(geo, ropeMat);
    mesh.castShadow = true;
    mesh.raycast = () => {};
    g.add(mesh);
    disposables.push(geo);
  };
  const N = 24;
  for (const s of [-1, 1]) {
    rope(Array.from({ length: N + 1 }, (_, i) => along(i / N, s * 0.76, -0.07, SAG)), 0.04);
    rope([along(-0.35 / len, s * 1.2, 1.15, 0), ...Array.from({ length: N + 1 }, (_, i) => along(i / N, s * 0.92, 1.15, SAG - 0.15))], 0.045); // from inside the pylon
    for (let t = 0.04; t < 0.97; t += 0.5 / len) rope([along(t, s * 0.76, -0.07, SAG), along(t, s * 0.92, 1.15, SAG - 0.15)], 0.016);
  }
  disposables.push(plankGeo, plankMat, ropeMat);
  return g;
}
