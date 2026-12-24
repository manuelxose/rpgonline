/**
 * Furniture of a siege, placed from data: every `decor` entry of a map whose kind is one of KIT, one InstancedMesh per kind and
 * material (art/scripts/siege_kit.py). They only dress: what blocks the way is the terrain under them.
 */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_HEIGHT, type GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import { kitSurface, plainGeometry } from './fortress';
import { withHeightFog } from './outdoors';
import { gltfLoader } from './set-pieces';

/** Footprint in cells, across and deep, before `scale`. */
export const KIT: Record<string, [number, number]> = {
  catapult: [1.2, 2.4], ram: [1.2, 3], ballista: [1.1, 1.1], mantlet: [1, 0.7], stakes: [1.1, 0.8], siege_ladder: [0.6, 1.1], wreck: [1, 1],
  rack: [1, 0.4], stand: [0.6, 0.5], surgeon: [1.6, 0.6], cot: [0.6, 1.5], supplies: [0.9, 0.8], windlass: [1, 0.6], standard: [0.7, 0.4], great_bell: [1.4, 0.7],
  smoke: [0.6, 0.6], nest: [1.2, 1.2], cocoon: [0.6, 0.6], web: [2, 0.2],
  turret: [2.4, 2.4], house: [2.6, 2], hearth: [1.7, 0.5], table: [1.7, 1.4], shelf: [1.1, 0.4], rug: [1.5, 2.6], drape: [1, 0.2], litwindow: [0.6, 0.2], lantern: [0.4, 0.4],
};
const FACES = { S: 0, E: 90, N: 180, W: 270 } as const;
const turnOf = (d: GameMap['def']['decor'][number]) => THREE.MathUtils.degToRad(FACES[d.face] + (d.turn ?? 0));

/** Cells under a kit piece: nothing else dresses them. */
export function dressedCells(map: GameMap): Set<number> {
  const out = new Set<number>();
  for (const d of map.def.decor) {
    const foot = KIT[d.kind];
    if (!foot || d.z) continue;
    const a = turnOf(d), s = d.scale ?? 1;
    out.add(Math.round(d.y) * map.width + Math.round(d.x));
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
      const dx = x - d.x, dy = y - d.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(u) < (foot[0] * s) / 2 && Math.abs(v) < (foot[1] * s) / 2) out.add(y * map.width + x);
    }
  }
  return out;
}

const PUFFS = 26;
/** Columns of smoke over whatever burns: decor of kind `smoke`, one draw for all of them, moved on the GPU. */
function smoke(map: GameMap) {
  const at = map.def.decor.filter((d) => d.kind === 'smoke');
  if (!at.length) return null;
  const pos: number[] = [], seed: number[] = [];
  for (const d of at) for (let i = 0; i < PUFFS; i++) {
    pos.push(d.x + 0.5, map.surfaceY(Math.round(d.x), Math.round(d.y), d.z ?? 0), d.y + 0.5);
    seed.push(i / PUFFS, (i * 0.618 + d.x * 0.37) % 1, d.scale ?? 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 800 } },
    vertexShader: `attribute vec3 seed; uniform float t, px; varying float a; varying float r;
      void main() {
        float k = fract(seed.x + t * .055), s = seed.z; r = seed.y;
        vec3 p = position;
        // it climbs, slows and leans with the wind down the valley
        p.y += s * 7. * pow(k, .8);
        p.xz += s * vec2(1.9 * k * k + sin(t * .5 + seed.y * 40. + k * 4.) * .22 * k, .7 * k * k + cos(t * .4 + seed.y * 25.) * .2 * k);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = px * s * (.35 + 2.1 * k) / -mv.z;
        a = smoothstep(0., .1, k) * pow(1. - k, 1.5) * .42;
      }`,
    fragmentShader: `varying float a; varying float r;
      void main() {
        vec2 p = gl_PointCoord - .5; float d = length(p) * 2.;
        float lump = .5 + .5 * sin(p.x * 11. + r * 30.) * sin(p.y * 9. + r * 50.);
        float k = (1. - smoothstep(.1, 1., d + lump * .3)) * a;
        if (k < .004) discard;
        // lit from the west, dark under the belly
        gl_FragColor = vec4(mix(vec3(.05, .047, .045), vec3(.32, .30, .29), clamp(.5 - p.y - p.x * .5, 0., 1.)), k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'smoke';
  points.frustumCulled = false; points.raycast = () => {}; points.renderOrder = 4;
  points.onBeforeRender = (r) => { mat.uniforms['px']!.value = r.domElement.height; };
  return points;
}

/** `cut`: the castle's section cut (fortress.ts), so what stands on a floor goes with it. */
export function buildSiege(map: GameMap, quality: Quality, cut?: <T extends THREE.Material>(m: T) => T) {
  const group = new THREE.Group(), gone: { dispose(): void }[] = [], list = map.def.decor.filter((d) => KIT[d.kind]);
  // an alarm bell is an object of the game with the look of this kit
  for (const o of map.def.objects ?? []) if (o.kind === 'bell') list.push({ kind: 'great_bell', x: o.x, y: o.y, face: 'S', scale: 0.7, ...(o.z ? { z: o.z } : {}) });
  // it shows whole or not at all, like the other objects: the section would take it away from in front of whoever rings it
  // shortcut: every bell of a map comes and goes with the first; give each its mesh when a map hangs two on different floors
  const bell = list.find((d) => d.kind === 'great_bell');
  group.name = 'siege';
  const fumes = quality === 'low' ? null : smoke(map);
  if (fumes) { group.add(fumes); gone.push(fumes.geometry, fumes.material); }
  let over = false;
  // on masonry that carries no floor a piece stands on its top
  const footing = (d: GameMap['def']['decor'][number], x: number, y: number) => (d.z && d.z > 1 && map.upperSolid(x, y, d.z) ? map.def.upper![d.z - 2]!.level * LEVEL_HEIGHT : map.surfaceY(x, y, d.z ?? 0));
  const load = async (renderer: THREE.WebGLRenderer) => {
    if (!list.length) return;
    const gltf = await gltfLoader(renderer).loadAsync('/assets/models/environment/siege_kit.glb');
    if (over) return;
    gltf.scene.updateMatrixWorld(true);
    const dress = (m: THREE.MeshStandardMaterial) => withHeightFog(cut ? cut(m) : m);
    const whole = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    // the oak is weathered grey: these have stood in the rain
    const mats: Record<string, THREE.MeshStandardMaterial> = {
      oak_: dress(new THREE.MeshStandardMaterial({ ...kitSurface('oak', quality !== 'low'), vertexColors: true, color: new THREE.Color().setRGB(0.85, 1.02, 1.2) })),
      plain_: dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.12 })),
      stone_: dress(new THREE.MeshStandardMaterial({ ...kitSurface('stone', quality !== 'low'), vertexColors: true, metalness: 0 })),
      glow_: dress(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.6, 2.6, 2.6) }) as unknown as THREE.MeshStandardMaterial),
    };
    gone.push(...Object.values(mats));
    const at = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const kind of new Set(list.map((d) => d.kind))) {
      const mine = list.filter((d) => d.kind === kind), node = gltf.scene.getObjectByName(kind);
      node?.traverse((o) => {
        const src = o as THREE.Mesh;
        if (!src.isMesh) return;
        let geo = plainGeometry(src);
        const named = mats[(src.material as THREE.Material).name] ?? mats['plain_']!;
        let mat = named;
        if (kind === 'great_bell') {
          mat = whole.get(named) ?? withHeightFog(new THREE.MeshStandardMaterial({ map: named.map, normalMap: named.normalMap, roughnessMap: named.roughnessMap, vertexColors: true, color: named.color, roughness: named.roughness, metalness: named.metalness }));
          whole.set(named, mat); gone.push(mat);
          if (named === mats['plain_']) { // old bronze, cast round
            mat.color.setRGB(0.5, 0.33, 0.16); mat.metalness = 0.55; mat.roughness = 0.42;
            const flat = geo; geo = toCreasedNormals(flat, 0.9); flat.dispose();
          }
        }
        const mesh = new THREE.InstancedMesh(geo, mat, mine.length);
        mine.forEach((d, i) => {
          const x = Math.round(d.x), y = Math.round(d.y), s = d.scale ?? 1;
          mesh.setMatrixAt(i, at.compose(new THREE.Vector3(d.x + 0.5, footing(d, x, y), d.y + 0.5), q.setFromAxisAngle(up, turnOf(d)), new THREE.Vector3(s, s, s)));
        });
        mesh.name = `siege-${kind}`;
        mesh.castShadow = kind !== 'web';
        mesh.receiveShadow = true;
        mesh.raycast = () => {};
        mesh.computeBoundingSphere();
        gone.push(geo, mesh);
        group.add(mesh);
      });
    }
  };
  return { group, load, bell, update(t: number, underground: boolean) { if (fumes) { fumes.visible = !underground; fumes.material.uniforms['t']!.value = t; } }, dispose() { over = true; gone.forEach((d) => d.dispose()); group.removeFromParent(); } };
}
