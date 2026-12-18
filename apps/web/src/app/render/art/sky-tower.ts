import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import { ASCENT_RISE, descentRuns } from './descent';
import { woodTextures } from './textures';

/** Cells of void the rope bridge spans before it lands on the tower's forecourt. */
const SPAN = 14;
/** From the tower's centre (the GLB's origin) to the forecourt's outer edge, along its gate's axis (art/scripts/raven_tower.py). */
const FORECOURT = 14.9;
/** The model is built at 1 : 1 with the board; drawn larger it towers over the pass like a city, its gate twice a man's height. */
const SCALE = 1.4;
const SAG = 1.3;

/**
 * La Torre del Cuervo from outside: wherever a way up (`<`) runs off the board's edge, a rope bridge sags across the void
 * from two stone posts at the edge to the forecourt of the tower (art/scripts/raven_tower.py), which stands on its own
 * spire of rock beyond, sixty cells tall, its foot sunk into the haze. Scenery only: the climb itself is the `<` cells.
 */
export function buildSkyTower(map: GameMap, env: EnvironmentDef, quality: Quality) {
  const group = new THREE.Group();
  group.name = 'sky-tower';
  const disposables: { dispose(): void }[] = [];
  let disposed = false;
  const runs = descentRuns(map).runs.filter((r) => r.up && !map.inBounds(r.x0 + r.dx * r.length, r.y0 + r.dy * r.length));
  const haze = new THREE.Color(env.fog.color);
  for (const r of runs) {
    const d = new THREE.Vector3(r.dx, 0, r.dy), across = new THREE.Vector3(-r.dy, 0, r.dx);
    // the bridge leaves from the middle of the run's far edge, at the top of the climb
    const mid = new THREE.Vector3(r.x0 + 0.5, 0, r.y0 + 0.5).addScaledVector(across, (r.width - 1) / 2).addScaledVector(d, r.length - 0.5);
    const a = mid.clone().setY(r.base + ASCENT_RISE), b = a.clone().addScaledVector(d, SPAN);
    group.add(bridge(a, b, across, disposables));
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

/** A rope bridge from a to b: planks on two deck ropes, hand ropes with hangers, and a stone post at each corner. */
function bridge(a: THREE.Vector3, b: THREE.Vector3, across: THREE.Vector3, disposables: { dispose(): void }[]) {
  const g = new THREE.Group();
  g.name = 'rope-bridge';
  let seed = 9;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const along = (t: number, side: number, lift: number, sag: number) =>
    a.clone().lerp(b, t).addScaledVector(across, side).setY(THREE.MathUtils.lerp(a.y, b.y, t) + lift - sag * 4 * t * (1 - t));
  const deckY = (t: number) => THREE.MathUtils.lerp(a.y, b.y, t) - SAG * 4 * t * (1 - t);
  // planks: one every 0.24, each laid along the rope's slope, a few gone, a few askew
  const wood = woodTextures('warm');
  const plankMat = new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normalMap, roughness: 0.92, color: 0xb89a7a });
  const plankGeo = new THREE.BoxGeometry(0.2, 0.06, 1.5);
  const len = a.distanceTo(b), n = Math.floor(len / 0.24), yaw = Math.atan2(across.x, across.z) + Math.PI / 2;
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
  // ropes: two under the deck's edges, two hand ropes; hangers tie them every half cell
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x7d6a49, roughness: 1 });
  const rope = (pts: THREE.Vector3[], r: number) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 2), r, 5);
    const mesh = new THREE.Mesh(geo, ropeMat);
    mesh.castShadow = true;
    mesh.raycast = () => {};
    g.add(mesh);
    disposables.push(geo);
  };
  const N = 24;
  for (const s of [-0.76, 0.76]) {
    rope(Array.from({ length: N + 1 }, (_, i) => along(i / N, s, -0.07, SAG)), 0.035);
    rope(Array.from({ length: N + 1 }, (_, i) => along(i / N, s * 1.06, 1.15, SAG - 0.15)), 0.04);
    for (let t = 0.04; t < 0.97; t += 0.5 / len) rope([along(t, s, -0.07, SAG), along(t, s * 1.06, 1.15, SAG - 0.15)], 0.015);
  }
  // posts where the bridge leaves the board: stone, banded in iron, the hand ropes lashed to them
  const tl = new THREE.TextureLoader();
  const stone = (f: string) => { const t = tl.load(`/assets/textures/tower/ashlar-${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.4, 0.6); return t; };
  const color = stone('color'); color.colorSpace = THREE.SRGBColorSpace;
  const postMat = new THREE.MeshStandardMaterial({ map: color, normalMap: stone('normal'), roughnessMap: stone('roughness'), roughness: 1 });
  const postGeo = new THREE.CylinderGeometry(0.2, 0.26, 2.9, 8).translate(0, 0.25, 0);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.copy(a).addScaledVector(across, s * 0.95).addScaledVector(b.clone().sub(a).normalize(), 0.25);
    post.castShadow = post.receiveShadow = true;
    post.raycast = () => {};
    g.add(post);
  }
  disposables.push(plankGeo, plankMat, ropeMat, postGeo, postMat, color, postMat.normalMap!, postMat.roughnessMap!);
  return g;
}
