/**
 * A castle modelled as one work (art/scripts/celestial_castle.py) in place of the kit of pieces: small coursed masonry, galleries,
 * furnished rooms, with the light of all its fires baked in one picture. It stands over the plan it was built on, wall by wall:
 * on a map drawn otherwise (World Creator) the kit builds the castle as ever. It obeys the same cut by cells as the kit
 * (fortress.ts), and where it is cut the inside of the masonry shows as a plain section.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Quality } from './contracts';
import PLAN from './celestial-castle.json';
import { plainGeometry, rockSurface, sliced } from './fortress';
import { withHeightFog } from './outdoors';
import { gltfLoader } from './set-pieces';
import { cached } from './textures';

const FLAT: Record<string, THREE.MeshStandardMaterialParameters> = {
  iron: { color: 0x3a3836, roughness: 0.45, metalness: 0.8 }, gold: { color: 0xc99a4a, roughness: 0.38, metalness: 0.8 },
  glass: { color: 0x3a2008, emissive: 0xff9a3c, emissiveIntensity: 1.5, roughness: 0.4 }, glow: { color: 0x3a2008, emissive: 0xffb060, emissiveIntensity: 3 },
};

/** The plan the model stands on, when this map still is that plan. */
export function castlePlan(map: GameMap) {
  const { x, y, width: w, height: h, plan } = PLAN, d = map.def;
  const same = (a: readonly string[], b?: readonly string[]) => !!b && a.every((row, i) => b[y + i]?.slice(x, x + w) === row);
  if (!d.upper || !same(plan.rows, d.rows) || !same(plan.elevation, d.elevation) || !same(plan.deck, d.deck) || !plan.upper.every((u, i) => same(u, d.upper![i]?.rows))) return null;
  const W = map.width, at = (cells: number[][]) => new Set(cells.map(([cx, cz]) => cz! * W + cx!)), towers = at(PLAN.cells), stands = at(PLAN.stands);
  const within = (cx: number, cy: number) => cx >= x && cy >= y && cx < x + w && cy < y + h;
  const wall = (cx: number, cy: number) => within(cx, cy) && (map.terrainAt(cx, cy).kind === 'wall' || map.char(cx, cy) === 'G'), bare = (cx: number, cy: number) => wall(cx, cy) && !map.hasDeck(cx, cy);
  const inside = (cx: number, cy: number) => within(cx, cy) && (map.terrainAt(cx, cy).walk || map.terrainAt(cx, cy).kind === 'brazier' || map.terrainAt(cx, cy).kind === 'obstacle');
  /** Cells that close the castle towards a camera standing that way, each with the height of the floor behind it. */
  const front = (ux: number, uz: number) => {
    const out: [number, number][] = [];
    for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) {
      if (!bare(cx, cy) || stands.has(cy * W + cx)) continue;
      const open = [1, 2, 3].every((d) => { const ax = Math.floor(cx + 0.5 + ux * d * 1.2), ay = Math.floor(cy + 0.5 + uz * d * 1.2); return !inside(ax, ay) || map.groundY(ax, ay) <= map.groundY(cx, cy) - 1; });
      // straight behind it, or to either side of that where another wall comes in at the corner
      const room = ([[ux, uz], [ux * 2, uz * 2], [ux, 0], [0, uz]] as const).map(([dx, dy]) => [Math.floor(cx + 0.5 - dx * 1.2), Math.floor(cy + 0.5 - dy * 1.2)] as const).find(([ax, ay]) => inside(ax, ay));
      if (open && room) out.push([cy * W + cx, map.groundY(...room)]);
    }
    // the corner tower that stands right in the way; those at the sides close the picture and stay
    const mx = x + w / 2, mz = y + h / 2;
    for (const i of towers) if (!stands.has(i)) { const dx = (i % W) + 0.5 - mx, dz = Math.floor(i / W) + 0.5 - mz; if ((dx * ux + dz * uz) / Math.hypot(dx, dz) > 0.75) out.push([i, PLAN.low]); }
    return out;
  };
  return { within, towers, front, canopy: at(PLAN.canopy) };
}

export function buildModelledCastle(cut: { uCut: { value: THREE.Texture | null }; uCutSize: { value: THREE.Vector2 } }, quality: Quality) {
  const group = new THREE.Group(), gone: { dispose(): void }[] = [];
  group.name = 'modelled-castle';
  const lightMap = new THREE.TextureLoader().load('/assets/textures/castle/celestial-light.webp');
  Object.assign(lightMap, { flipY: false, channel: 1, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
  const fires = { value: 1 };
  gone.push(lightMap);
  const slice = <T extends THREE.Material>(m: T, lit: boolean): T => {
    const was = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      was.call(m, s, r);
      Object.assign(s.uniforms, cut, { uFires: fires, uGlass: { value: +(m.name === 'glass') }, uCap: { value: tex('paving', 'color') } });
      // `_cut`: the point of the plan that decides for this one; what hangs from a wall goes with the wall
      s.vertexShader = 'attribute vec2 _cut; varying vec3 vStand;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStand = vec3(_cut.x, position.y, _cut.y);');
      s.fragmentShader = 'varying vec3 vStand; uniform sampler2D uCut; uniform sampler2D uCap; uniform vec2 uCutSize; uniform float uFires; uniform float uGlass;\n' + s.fragmentShader.replace('void main() {', `void main() {
        float cutAt = texture2D(uCut, vStand.xz / uCutSize).r;
        if (vStand.y > cutAt) discard;`);
      if (!lit) return;
      // what is baked is all the light there is indoors: of the rest only the moon counts, the one light that casts shadows
      const [other, sun] = THREE.ShaderChunk.lights_fragment_begin.split('#if ( NUM_DIR_LIGHTS > 0 )') as [string, string];
      s.fragmentShader = s.fragmentShader
        .replace('#include <lights_fragment_begin>', other + '#if ( NUM_DIR_LIGHTS > 0 )' + sun.replace(/RE_Direct\([^;]*;/, (call) => `#if UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS\n${call}\n#endif`))
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= cutAt < 90. && uGlass > 0. ? .015 : 1.;') // a lit window is seen from outside; cut open, it is dark glass
        .replace('#include <lights_fragment_maps>', `irradiance = vec3(0.);
          #ifdef USE_ENVMAP
            iblIrradiance = vec3(0.);
          #endif
          #include <lights_fragment_maps>
          irradiance *= uFires;`)
        // through the cut one sees the back of the masonry: drawn there is the section itself, rubble and mortar at the cut's height
        .replace('#include <opaque_fragment>', `if (!gl_FrontFacing) {
            vec3 ray = vHfP - cameraPosition;
            vec2 core = cutAt < 90. && ray.y < 0. ? (cameraPosition + ray * ((cutAt - cameraPosition.y) / ray.y)).xz : vec2(vHfP.x + vHfP.z, vHfP.y);
            outgoingLight = texture2D(uCap, core * .43).rgb * vec3(.30, .30, .32);
          }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'castle' + lit;
    return m;
  };
  const tex = (name: string, kind: 'color' | 'normal' | 'roughness') => cached(`castle-${name}-${kind}`, () => {
    const t = new THREE.TextureLoader().load(`/assets/textures/castle/${name}-${kind}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.flipY = false;
    t.anisotropy = 8;
    if (kind === 'color') t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  /** The rock it stands on, the gorge and its boulders (art/scripts/celestial_crags.py). */
  const stone = sliced(withHeightFog(rockSurface(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }), undefined, 'castle')));
  gone.push(stone);
  const depth = slice(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), false);
  gone.push(depth);

  const load = async (renderer: THREE.WebGLRenderer) => {
    const [gltf, crags] = await Promise.all(['castle', 'crags'].map((f) => gltfLoader(renderer).loadAsync(`/assets/models/environment/celestial_${f}.glb`))) as [GLTF, GLTF];
    for (const g of [gltf, crags]) g.scene.updateMatrixWorld(true);
    crags.scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const rock = new THREE.Mesh(plainGeometry(o as THREE.Mesh), stone);
      rock.name = 'castle-crags';
      rock.castShadow = rock.receiveShadow = true;
      rock.raycast = () => {};
      group.add(rock);
      gone.push(rock.geometry);
    });
    gltf.scene.traverse((o) => {
      const src = o as THREE.Mesh;
      if (!src.isMesh) return;
      const name = (src.material as THREE.Material).name, geometry = plainGeometry(src), detailed = quality !== 'low';
      const m = new THREE.MeshStandardMaterial({
        vertexColors: true, metalness: 0, lightMap, lightMapIntensity: PLAN.light * Math.PI, side: THREE.DoubleSide,
        ...(FLAT[name] ?? { map: tex(name, 'color'), normalMap: detailed ? tex(name, 'normal') : null, roughnessMap: detailed ? tex(name, 'roughness') : null }),
      });
      m.name = name;
      if (!FLAT[name]) m.color.setScalar(PLAN.gain); // vertex colours are kept under one in the file
      const mesh = new THREE.Mesh(geometry, withLight(m));
      mesh.name = `castle-${name}`;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
      mesh.raycast = () => {};
      group.add(mesh);
      gone.push(geometry, m);
    });
  };
  const withLight = (m: THREE.MeshStandardMaterial) => {
    const fogged = withHeightFog(slice(m, true)), own = fogged.onBeforeCompile;
    // the fires' 3D texture is for what is not baked
    fogged.onBeforeCompile = (s, r) => { own.call(fogged, s, r); s.fragmentShader = s.fragmentShader.replace('if (uWarmAt.y > 0.) {', 'if (false) {'); };
    return fogged;
  };
  return {
    group, load,
    /** The fires never burn quite steady. */
    update(t: number) { fires.value = 1 + Math.sin(t * 7.3) * 0.012 + Math.sin(t * 11.9 + 1) * 0.014 + Math.sin(t * 2.1) * 0.012; },
    dispose() { gone.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}
