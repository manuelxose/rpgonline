import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import { descentRuns, type DescentRun } from './descent';
import { cached, woodTextures } from './textures';
import { mountTowerPiece } from './tower-pieces';

/** From the tower's centre (the GLB's origin) to its door, along the gate's axis (art/scripts/raven_tower.py: the lowest ring's face). */
const GATE = 10.2;
/** The model is built at 1 : 1 with the board; drawn larger it towers over the pass like a city, its gate twice a man's height. */
const SCALE = 1.4;
/** How far the rope bridge sags at its middle: the deck cells under it drop one level there (raven-pass.ts). */
const SAG = 0.45;
/** How far the bridgehead's stone landing juts out past the board's edge, over the cliff. */
const LEDGE = 1;
export const PLANK_WIDTH = 1.24;

/** Centre of the last cell, half a cell before the gate. */
function gateCell(r: DescentRun) {
  const along = r.length - 1, side = (r.width - 1) / 2;
  return new THREE.Vector3(r.x0 + .5 + r.dx * along - r.dy * side, 0, r.y0 + .5 + r.dy * along + r.dx * side);
}

/** One profile for the visible boards, picking, tactical highlights and feet. */
export function ropeSpan(map: GameMap, r: DescentRun) {
  const d = new THREE.Vector3(r.dx, 0, r.dy), across = new THREE.Vector3(-r.dy, 0, r.dx);
  const mid = gateCell(r);
  const cx = Math.floor(mid.x), cy = Math.floor(mid.z);
  const rope = (x: number, y: number) => map.hasDeck(x, y) && map.terrainAt(x, y).kind === 'void';
  let k = 1;
  while (map.inBounds(cx - r.dx * k, cy - r.dy * k) && !rope(cx - r.dx * k, cy - r.dy * k)) k++;
  const near = k;
  while (rope(cx - r.dx * k, cy - r.dy * k)) k++;
  if (k - near <= LEDGE || !map.inBounds(cx - r.dx * k, cy - r.dy * k)) return null;
  const edge = mid.clone().addScaledVector(d, .5 - k).setY(map.surfaceY(cx - r.dx * k, cy - r.dy * k));
  const a = edge.clone().addScaledVector(d, LEDGE);
  const b = mid.clone().addScaledVector(d, .5 - near).setY(map.surfaceY(cx - r.dx * (near - 1), cy - r.dy * (near - 1)));
  const length = k - near - LEDGE;
  const height = (s: number) => {
    const t = THREE.MathUtils.clamp(s / length, 0, 1);
    return THREE.MathUtils.lerp(a.y, b.y, t) - SAG * 4 * t * (1 - t);
  };
  return { edge, a, b, d, across, length, height };
}

/** The tower's rock, in cells round its centre (raven_tower.py RIM, times SCALE): the board's own rim stops at it. */
const ROCK = 21.8 * SCALE; // past the causeway's end (CAUSEWAY 21.6), where the bridge lands

function towerCentre(r: DescentRun) {
  const gate = .5 + GATE * SCALE;
  return gateCell(r).add(new THREE.Vector3(r.dx * gate, r.base - .02, r.dy * gate));
}

export function towerBases(map: GameMap) {
  return descentRuns(map).runs.filter(r => r.edge).map(r => ({
    centre: towerCentre(r), radius: 20.5 * SCALE, dx: r.dx, dz: r.dy, // mean radius of RIM in raven_tower.py
  }));
}

/**
 * Cells standing on the tower's rock: the causeway and the door, from the rope bridge's end on. outdoor-island.ts hangs no
 * crags from their edges, which the tower's own rock and turf already close.
 */
export function onTowerRock(map: GameMap, bases = towerBases(map)): Set<number> {
  const out = new Set<number>();
  for (const { centre: { x: cx, z: cz } } of bases) {
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++)
      if (map.terrainAt(x, y).kind !== 'void' && Math.hypot(x + 0.5 - cx, y + 0.5 - cz) < ROCK) out.add(y * map.width + x);
  }
  return out;
}

/**
 * La Torre del Cuervo from outside. Wherever a way up (`<`) runs off the board's edge, that is the tower's door: the
 * tower (art/scripts/raven_tower.py) stands beyond it on its own spire of rock, seventy cells tall, its causeway and
 * forecourt under the cells that lead to the door. Back along that way, the cells of deck over the void are a rope
 * bridge: it sags across them from a stone bridgehead (a landing, two pylons and a lintel) to the rock's rim. Scenery
 * only: walking, heights and sight are the cells' own (the deck under the ropes drops a level at its middle).
 */
export function buildSkyTower(map: GameMap, env: EnvironmentDef, quality: Quality, rock: THREE.Texture, ground: THREE.Texture) {
  const group = new THREE.Group();
  group.name = 'sky-tower';
  const disposables: { dispose(): void }[] = [];
  let disposed = false;
  const runs = descentRuns(map).runs.filter((r) => r.edge);
  const haze = new THREE.Color(0x536e76).lerp(new THREE.Color(env.fog.color), .12);
  function place(centre: THREE.Vector3, scale: number, yaw: number, cut?: number) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.loadAsync('/assets/models/environment/raven_tower.glb').then((gltf) => {
      const lod = gltf.scene.getObjectByName(quality === 'low' ? 'LOD1' : 'LOD0');
      if (!lod || disposed) return;
      // placed through a pivot: the node keeps its own transform (meshopt's quantization offset and scale live there)
      const pivot = new THREE.Group();
      pivot.position.copy(centre);
      pivot.scale.setScalar(scale);
      pivot.rotation.y = yaw;
      pivot.add(lod);
      pivot.updateMatrixWorld(true);
      const local = pivot.matrixWorld.clone().invert();
      lod.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        // Keep the forecourt, but recess the original portal behind the new west facade.
        if (cut !== undefined || runs.length) {
          // Decode meshopt's node transform before cutting. Keep the lower rings and their
          // battlements, without the upper spire blocking the camera or casting shadows.
          const geometry = mesh.geometry, pos = geometry.getAttribute('position'), index = geometry.index;
          const point = new THREE.Vector3(), below = new Uint8Array(pos.count);
          for (let i = 0; i < pos.count; i++) {
            point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            if (cut !== undefined) below[i] = Number(point.y <= cut);
            else {
              point.applyMatrix4(local);
              below[i] = Number(!(point.x < -9.93 && point.x > -12.35 && Math.abs(point.z) < 3.94 && point.y > .025 && point.y < 7.8));
            }
          }
          const keep: number[] = [];
          for (let i = 0; i < (index?.count ?? pos.count); i += 3) {
            const a = index?.getX(i) ?? i, b = index?.getX(i + 1) ?? i + 1, c = index?.getX(i + 2) ?? i + 2;
            if (below[a] && below[b] && below[c]) keep.push(a, b, c);
          }
          geometry.setIndex(keep);
          mesh.visible = keep.length > 0;
        }
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.raycast = () => {};
        for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
          if (m.name === 'tower_rock' || m.name === 'tower_ground') dressRock(m, haze, centre.y, rock, ground);
          if (m.name === 'tower_glow') m.emissiveIntensity = 0.7; // lamplight in the windows, not a lighthouse under bloom
          m.needsUpdate = true;
          disposables.push(m, ...[m.map, m.normalMap, m.roughnessMap].filter((t): t is THREE.Texture => !!t));
        }
        disposables.push(mesh.geometry);
      });
      group.add(pivot);
    }).catch((e) => console.warn('raven_tower.glb', e));
  }
  for (const r of runs) {
    const d = new THREE.Vector3(r.dx, 0, r.dy), across = new THREE.Vector3(-r.dy, 0, r.dx);
    const span = ropeSpan(map, r);
    if (span) group.add(bridgehead(span.edge, d, across, 3, disposables), bridge(span, disposables));
    place(towerCentre(r), SCALE, -Math.atan2(r.dy, r.dx));
    const entrance = new THREE.Group();
    entrance.position.copy(gateCell(r)).addScaledVector(d, .99);
    entrance.position.y = r.base - .16;
    group.add(entrance);
    disposables.push({ dispose: mountTowerPiece(entrance, null, {
      model: 'maingate', width: 11.6, height: 11.3, depth: 3.05, yaw: Math.atan2(-r.dx, -r.dy),
    }) });
  }
  // Heights of the terraces in raven_tower.py. Nest the current floor inside the next wider ring.
  const terraces: Record<string, [number, number]> = {
    raven_tower_1: [7, 1.28], raven_tower_2: [15, 1.4], raven_tower_3: [30.5, 1.62],
  };
  const lower = terraces[map.def.id];
  if (lower) {
    const [top, scale] = lower;
    place(new THREE.Vector3(map.width / 2, -2.45 - top * scale, map.height / 2), scale, 0, -2.45 + 1.36 * scale);
  }
  return { group, dispose() { disposed = true; disposables.forEach((x) => x.dispose()); group.removeFromParent(); } };
}

/** Meshopt merges the turf and spire material and drops its UVs. Project in world units on all three axes. */
function dressRock(mat: THREE.MeshStandardMaterial, haze: THREE.Color, top: number, rock: THREE.Texture, ground: THREE.Texture) {
  mat.transparent = true;
  mat.roughness = 1;
  mat.customProgramCacheKey = () => 'sky-tower-rock';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tHaze: { value: haze }, tTop: { value: top }, tRock: { value: rock }, tGround: { value: ground } });
    sh.vertexShader = 'varying vec3 cliffPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n cliffPos = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 cliffPos; uniform vec3 tHaze; uniform float tTop; uniform sampler2D tRock, tGround;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = cliffPos * .38;
      vec3 w = abs(normalize(cross(dFdx(p), dFdy(p))));
      w *= w;
      vec3 grain = texture2D(tRock, p.zy).rgb * w.x + texture2D(tGround, p.xz).rgb * w.y + texture2D(tRock, p.xy).rgb * w.z;
      diffuseColor.rgb *= grain * vec3(.78, .87, .92);
    `).replace('#include <opaque_fragment>', `
      float drop = (tTop - cliffPos.y) / 11.;
      outgoingLight = mix(outgoingLight, tHaze, smoothstep(.1, 1., drop) * .9);
      diffuseColor.a *= 1. - smoothstep(.42, 1., drop);
      #include <opaque_fragment>`);
  };
}

/** Ashlar of the tower (art/scripts/raven_tower.py), one tile per 4 cells. */
export function ashlarMaterial(disposables?: { dispose(): void }[]) {
  const tex = (f: string) => cached(`raven-ashlar-${f}`, () => {
    const t = new THREE.TextureLoader().load(`/assets/textures/tower/ashlar-${f}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const map = tex('color');
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: tex('normal'), roughnessMap: tex('roughness'), color: 0xd8d2c8 });
  disposables?.push(mat);
  return mat;
}

/** A box whose texture keeps its scale (a tile per 4 units) whatever its size, so blocks read the same on every piece. */
export function stoneBox(w: number, h: number, d: number) {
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
  for (let k = 1; k <= 3; k++) put(stoneBox(LEDGE - k * 0.25, 0.45, w - k * 0.3), (LEDGE - k * 0.25) / 2, -0.5 - k * 0.45 + 0.2, 0); // corbels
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

/** Cut along the grain. A snapped board leaves two jagged ends still tied to the support ropes. */
export function bridgeTimber(length: number) {
  const boards: { index: number; board: THREE.BufferGeometry }[] = [];
  const n = length * 4, half = PLANK_WIDTH / 2;
  const tint = new THREE.Color();
  const cut = (i: number, side: number, reach: number, patch = false) => {
    const w = patch ? .067 : .093 + .019 * Math.abs(Math.sin(i * 5));
    const end = half + .05 * Math.sin(i * 4.1 + side);
    const shape = new THREE.Shape();
    shape.moveTo(-w, -end + .04);
    shape.lineTo(-w + .023, -end);
    shape.lineTo(w - .03, -end + .018);
    shape.lineTo(w, -end + .06);
    if (reach < half) {
      for (const [x, dz] of [[1,-.05],[.64,.09],[.43,-.13],[.12,.025],[-.12,-.16],[-.55,.13],[-.76,-.07],[-1,.02]] as const) {
        shape.lineTo(x * w, reach + dz);
      }
    } else {
      shape.lineTo(w, end - .04);
      shape.lineTo(w - .028, end);
      shape.lineTo(-w, end - .034);
    }
    const board = new THREE.ExtrudeGeometry(shape, { depth: patch ? .04 : .082, bevelSegments: 1, bevelSize: .007, bevelThickness: .007 });
    const pos = board.getAttribute('position'), uv = board.getAttribute('uv');
    const colors = new Float32Array(pos.count * 3);
    tint.setHex(patch ? 0xffe6bc : 0xe9e0cd).multiplyScalar(patch ? 1.5 : .94 + .32 * Math.sin(i * 2.4));
    for (let k = 0; k < pos.count; k++) {
      uv.setXY(k, (i % 4 + .5) / 4 + pos.getX(k) * .9, i * .381 + pos.getY(k) * .68);
      const splinter = reach < half && pos.getY(k) > reach - .18;
      const light = splinter ? 1.65 : pos.getZ(k) < 0 ? 1 : .58;
      colors.set([tint.r * light, tint.g * light, tint.b * light], k * 3);
    }
    board.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    board.rotateX(Math.PI / 2).rotateY(side < 0 ? Math.PI : 0);
    if (patch) board.scale(1, 1, .78).rotateY(-.33).translate(0, .046, 0);
    else if (reach < 0) board.translate(0, 0, .53 * side).rotateX(.56 * side).translate(0, 0, -.53 * side);
    else board.rotateY(.037 * Math.sin(i * 3.6)).rotateX(.018 * Math.sin(i));
    boards.push({ index: i, board });
  };
  for (let i = 0; i < n; i++) {
    if (i === Math.floor(n * .32)) {
      cut(i, 1, -.21);
      cut(i, -1, -.29);
    } else if (i === Math.floor(n * .71)) cut(i, -1, .16);
    else cut(i, 1, half);
    if (i === Math.floor(n * .54)) cut(i, 1, half, true);
  }
  return boards;
}

/** Timber boards and lashings follow the same curve as the walkable deck. */
function bridge(span: NonNullable<ReturnType<typeof ropeSpan>>, disposables: { dispose(): void }[]) {
  const { a, d, across, length, height } = span;
  const g = new THREE.Group();
  g.name = 'rope-bridge';
  const point = (s: number, side: number, lift: number) =>
    a.clone().addScaledVector(d, s).addScaledVector(across, side).setY(height(s) + lift);
  const wood = woodTextures('warm');
  const plankMat = new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normalMap, roughness: .94, vertexColors: true });
  const n = length * 4, yaw = Math.atan2(across.x, across.z);
  const boards = bridgeTimber(length);
  const m = new THREE.Matrix4();
  const timbers = boards.map(({ index: i, board }) => {
    const s = (i + .5) / 4, slope = Math.atan((height(s + .125) - height(s - .125)) * 4);
    m.makeRotationFromEuler(new THREE.Euler(0, yaw, slope, 'YXZ'))
      .scale(new THREE.Vector3(1 / Math.cos(slope), 1, 1 + .045 * Math.sin(i * 7.3)))
      .setPosition(point(s, .022 * Math.cos(i * 3.8), -.007));
    return board.applyMatrix4(m);
  });
  const planks = new THREE.Mesh(mergeGeometries(timbers), plankMat);
  timbers.forEach(board => board.dispose());
  planks.castShadow = planks.receiveShadow = true;
  planks.raycast = () => {};
  g.add(planks);
  const cords: THREE.BufferGeometry[] = [];
  const rope = (pts: THREE.Vector3[], radius: number) =>
    cords.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length === 2 ? 1 : n, radius, 6));
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, 1.46, .16), new THREE.MeshStandardMaterial({ map: wood.map, roughness: 1 }), 2);
  for (const sign of [-1, 1]) {
    const base = (s: number) => point(s, sign * .53, -.095);
    const rail = (s: number) => point(s, sign * (.65 + .035 * Math.sin(s * 3)), .82 + .31 * (2 * s / length - 1) ** 2 + .036 * Math.sin(s * 3 + sign));
    rope(Array.from({ length: n + 1 }, (_, i) => base(i / 4)), .055);
    rope([point(-.32, sign * 1.2, 1.18), ...Array.from({ length: n + 1 }, (_, i) => rail(i / 4))], .042);
    for (let i = 0; i <= n; i += 2) {
      const s = i / 4;
      if (i === (sign > 0 ? 6 : 16)) {
        rope([rail(s), rail(s).add(new THREE.Vector3(.05, -.31, .035)), rail(s).add(new THREE.Vector3(-.06, -.56, .08))], .022);
        continue;
      }
      rope([base(s), rail(s)], .023);
      if (i < n && i % 6 !== 2) rope([base(s), rail(s + .5)], .014);
      for (const shift of [-.032, .032]) {
        const knot = new THREE.TorusGeometry(.049, .016, 4, 8).rotateY(yaw + Math.PI / 2);
        cords.push(knot.translate(...rail(s).addScaledVector(d, shift).toArray()));
      }
    }
    const post = point(length, sign * .65, .54);
    posts.setMatrixAt(sign < 0 ? 0 : 1, m.makeTranslation(post));
    for (const y of [-.57, -.52, .53, .58, .63]) {
      cords.push(new THREE.TorusGeometry(.102, .024, 5, 10).rotateX(Math.PI / 2).translate(post.x, post.y + y, post.z));
    }
  }
  const lines = new THREE.Mesh(mergeGeometries(cords), new THREE.MeshStandardMaterial({ color: 0x896a45, roughness: 1 }));
  cords.forEach(c => c.dispose());
  posts.castShadow = lines.castShadow = true;
  g.add(posts, lines);
  disposables.push(planks.geometry, plankMat, posts, posts.geometry, posts.material, lines.geometry, lines.material);
  return g;
}
