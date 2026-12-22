import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { TerrainShape } from './terrain';
import { softSprite } from './textures';

/** Rock turns to the haze as it sinks below the islet and fades out further down (like the island crags, not instanced). */
function sinkIntoHaze(mat: THREE.MeshStandardMaterial, haze: THREE.Color, top: number, depth: number) {
  mat.transparent = true;
  mat.customProgramCacheKey = () => 'islet-props';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { isletHaze: { value: haze }, isletTop: { value: top }, isletDepth: { value: depth } });
    shader.vertexShader = 'varying float isletY;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  isletY = (modelMatrix * vec4(transformed, 1.)).y;');
    shader.fragmentShader = 'varying float isletY; uniform vec3 isletHaze; uniform float isletTop, isletDepth;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float sunk = smoothstep(isletTop, isletTop - isletDepth, isletY);
        outgoingLight = mix(outgoingLight, isletHaze, sunk * .85);
        diffuseColor.a *= 1. - smoothstep(isletTop - isletDepth * .55, isletTop - isletDepth * 1.15, isletY);
        #include <opaque_fragment>`);
  };
}

/**
 * Set pieces standing on the islets under a map: Blender ones (art/scripts/raven_islet_props.py, vertex-coloured) and rendered ones.
 * `at` is the model's origin in cells (x, z); `ground` the cell whose top it stands on. Scenery only: no fog, no rules.
 * The fire and wagon occupy low obstacle cells in raven-islets.ts.
 */
type Prop = { model: string; at: [number, number]; ground: [number, number]; yaw?: number; scale?: number | [number, number, number]; fire?: [number, number]; sink?: boolean; footprint?: number };
export const PROPS: Record<string, Prop[]> = {
  raven_pass: [
    // painted and rendered set pieces (art/scripts/forest-props.sh, sheet `camp`)
    { model: 'forest/ruin_wall', at: [42.5, 37.5], ground: [42, 37], scale: [0.75, 1.3, 1.1] }, // the old wall closing the lair: north side
    { model: 'forest/ruin_wall', at: [43.5, 39.6], ground: [43, 39], yaw: Math.PI / 2, scale: [0.84, 1.3, 1.1] }, // and east side, two stretches
    { model: 'forest/ruin_wall', at: [43.5, 42.6], ground: [43, 42], yaw: -Math.PI / 2, scale: [0.84, 1.3, 1.1] },
    { model: 'forest/ruin_den', at: [41.6, 38.7], ground: [41, 38], yaw: Math.PI, scale: 0.8 }, // the beast's den in the corner of the ruin
    { model: 'forest/camp_fire', at: [41.5, 58.5], ground: [41, 58], fire: [41.5, 58.5], footprint: 1 }, // the camp round the fire pit
    { model: 'forest/camp_tent', at: [41.9, 56.9], ground: [42, 56], yaw: -0.5, footprint: 1 },
    { model: 'forest/camp_bench', at: [40.1, 59.3], ground: [40, 59], yaw: 0.9, scale: 0.8 },
    { model: 'forest/camp_wagon', at: [34, 60], ground: [33, 59], yaw: 0.15 + Math.PI, footprint: 2 }, // the broken wagon by the caravan road
    { model: 'islet_bridge', at: [28, 59.5], ground: [28, 59], yaw: -0.25, sink: true }, // the road in, out of the haze
  ],
};
// Crossing starts at (28,36) on Raven Pass and (1,1) on the standalone board.
const local = ([x, z]: [number, number]): [number, number] => [x - 27, z - 35];
// Splig's board and the escort's are the same islet.
PROPS['rellegar_rest'] = PROPS['saradyn_escort'] = PROPS['raven_pass']!.map(p => ({
  ...p, at: local(p.at), ground: local(p.ground), fire: p.fire && local(p.fire),
}));

/** Low obstacles already drawn by the fire pit and broken wagon need no generic tent or cart. */
export function hasIsletProp(map: GameMap, x: number, y: number) {
  return PROPS[map.def.id]?.some(({ ground: [u, v], footprint: n }) =>
    n && x >= u && x < u + n && y >= v && y < v + n) ?? false;
}

/** The ruin is scenery around two ordinary walls: it hides whole, leaving the game's cutaway walls,
 * when its north or east side crosses the sightline. (x, y, z): its north-west corner. */
export function ruinOccluder(x: number, y: number, z: number) {
  const box = (dx: number, dz: number, width: number, height: number, depth: number) =>
    new THREE.Box3(new THREE.Vector3(x + dx, y, z + dz), new THREE.Vector3(x + dx + width, y + height, z + dz + depth));
  const walls = [box(0, 0, 3, 1.6, 1), box(2, 1, 1, 1.6, 6)];
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  return (eye: THREE.Vector3, target: THREE.Vector3) => {
    ray.origin.copy(eye);
    ray.direction.subVectors(target, eye).normalize();
    return walls.some(w => ray.intersectBox(w, hit) && eye.distanceToSquared(hit) < eye.distanceToSquared(target));
  };
}

/** A static rendered figure of a mission (forest/<name>.glb): someone wounded on the ground, the escorted beside their hero.
 *  shortcut: its geometry and texture are not disposed with the board (two small models), track them if more figures come. */
export function staticFigure(name: string): THREE.Group {
  const g = new THREE.Group();
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/assets/models/environment/forest/${name}.glb`).then((gltf) => {
    gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.raycast = () => {}; } });
    g.add(gltf.scene);
  }).catch((e) => console.error('[figure]', name, e));
  return g;
}

export function buildIsletProps(map: GameMap, shape: TerrainShape, env: EnvironmentDef) {
  const group = new THREE.Group();
  group.name = 'islet-props';
  const disposables: { dispose(): void }[] = [];
  const fires: { light: THREE.PointLight; flame: THREE.Sprite; base: number }[] = [];
  let disposed = false;
  const haze = new THREE.Color(env.fog.color).lerp(new THREE.Color(0x2c3527), 0.6);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const ruin: THREE.Object3D[] = [];
  const [ruinX, ruinZ] = local([41, 37]);
  const blocks = PROPS[map.def.id] === PROPS['rellegar_rest'] ? ruinOccluder(ruinX, shape.heightAt(ruinX, ruinZ), ruinZ) : undefined;
  for (const p of PROPS[map.def.id] ?? []) {
    const y = shape.heightAt(p.ground[0], p.ground[1]);
    loader.loadAsync(`/assets/models/environment/${p.model}.glb`).then((gltf) => {
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.raycast = () => {};
        for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
          m.flatShading = !m.map; // the Blender pieces are vertex-coloured low-poly; the rendered ones carry a texture
          if (p.sink) sinkIntoHaze(m, haze, y - 1, 10); // the bridge's spire fades into the haze below
          disposables.push(m);
        }
        disposables.push(mesh.geometry);
      });
      if (disposed) { disposables.forEach((d) => d.dispose()); return; }
      gltf.scene.position.set(p.at[0], y, p.at[1]);
      gltf.scene.rotation.y = p.yaw ?? 0;
      if (p.model.startsWith('forest/ruin_')) ruin.push(gltf.scene);
      gltf.scene.scale.set(...(typeof p.scale === 'object' ? p.scale : [p.scale ?? 1, p.scale ?? 1, p.scale ?? 1] as const));
      group.add(gltf.scene);
    }).catch((e) => console.error('[islet-props]', p.model, e));
    if (p.fire) {
      // the fire itself: a warm flickering light over the embers and a soft flame
      const light = new THREE.PointLight(0xff8a3a, 6, 6, 1.6);
      light.position.set(p.fire[0], y + 0.55, p.fire[1]);
      const mat = new THREE.SpriteMaterial({ map: softSprite(), color: 0xffa24a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
      const flame = new THREE.Sprite(mat);
      flame.position.set(p.fire[0], y + 0.32, p.fire[1]);
      flame.scale.set(0.45, 0.6, 1);
      group.add(light, flame);
      fires.push({ light, flame, base: y + 0.32 });
      disposables.push(mat); // the sprite texture is shared (textures.ts)
    }
  }
  return {
    group,
    update(t: number, eye: THREE.Vector3, watch?: THREE.Vector3[]) {
      if (blocks) {
        const shown = !watch?.some(target => blocks(eye, target));
        for (const piece of ruin) piece.visible = shown;
      }
      for (const [i, f] of fires.entries()) {
        const k = 0.8 + Math.sin(t * 9.1 + i) * 0.1 + Math.sin(t * 23.7 + i * 2) * 0.07 + Math.sin(t * 3.3) * 0.05;
        f.light.intensity = 6 * k;
        f.flame.scale.set(0.42 * k, 0.62 * (0.9 + (k - 0.8)), 1);
        f.flame.position.y = f.base + (k - 0.8) * 0.1;
      }
    },
    dispose() { disposed = true; disposables.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}
