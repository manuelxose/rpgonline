import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_HEIGHT, type Cell, type GameMap, type GameState } from '@aoth/game-core';
import { stoneBox } from './sky-tower';
import { gltfLoader } from './set-pieces';
import { cached } from './textures';
import { withHeightFog } from './outdoors';
import type { terrainShape } from './terrain';
import { buildWarmth } from './warmth';
import { buildModelledCastle, castlePlan } from './modelled-castle';
type Shape = ReturnType<typeof terrainShape>;
import type { Quality } from './contracts';

// Castles with stacked floors (MapDef.upper): masonry, storeys, parapets, arcades and stairs built from the map's data out of a
// small kit of pieces, so whatever the world creator draws stands up by itself.
//
// Sight: a texture with one height per cell says where the castle is cut. Anything over that height is dissolved, so a building
// opens at the floor on view and a wall or a bridge in front of a figure sinks out of the way, each one gliding to its height.

const OPEN = 99;
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const; // S E N W: a piece faces +z, turned by its index

/** Pieces of art/scripts/fortress_kit.py: x along the wall, y up, +z out of it, origin at the middle of the foot. */
export type PieceName = 'panel' | 'panel_b' | 'panel_c' | 'plinth' | 'slit' | 'window' | 'quoin' | 'flag' | 'flag_b' | 'merlon' | 'parapet' | 'ragged' | 'cornice'
  | 'pier' | 'arch_l' | 'arch_r' | 'step' | 'ladder' | 'beam' | 'rubble' | 'basalt' | 'flight' | 'crag' | 'crag_b' | 'boulder';
const ROCK = new Set<PieceName>(['basalt', 'crag', 'crag_b', 'boulder']);
const TIMBER = new Set<PieceName>(['ladder', 'beam']);
/** Tileable PBR sets of the kit, shared by every castle and crag. */
export function kitSurface(name: 'stone' | 'cliff' | 'oak' | 'ashlar', detailed: boolean, set = name === 'oak' ? 'tower' : 'fortress') {
  const tex = (f: string) => cached(`kit-${set}-${name}-${f}`, () => {
    const t = new THREE.TextureLoader().load(`/assets/textures/${set}/${name}-${f}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (f === 'color') t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  return { map: tex('color'), normalMap: detailed ? tex('normal') : null, roughnessMap: detailed ? tex('roughness') : null };
}
interface Put { piece: PieceName; x: number; y: number; z: number; turn: number; sy: number; sx: number; yaw: number; sz: number }

/** Rock takes its texture from where it stands in the world, by the three axes: no seams between pieces, no stretching when one is
 *  scaled. `turf`: a second texture for what lies flat (the land around a castle). */
/** Rock soaked by a great fall: x, z of its foot, how far the spray carries, height of its lip. Zero reach: dry. */
export const SOAKED = { value: new THREE.Vector4(0, 0, 0, 0) };

export function rockSurface(m: THREE.MeshStandardMaterial, turf?: THREE.Texture, set?: string): THREE.MeshStandardMaterial {
  const { map, normalMap } = kitSurface('cliff', true, set), own = m.onBeforeCompile, ownKey = m.customProgramCacheKey();
  m.map = m.normalMap = m.roughnessMap = null;
  m.roughness = 0.9;
  m.onBeforeCompile = (s, r) => {
    own.call(m, s, r);
    s.uniforms['uRock'] = { value: map };
    s.uniforms['uRockN'] = { value: normalMap };
    s.uniforms['uSoaked'] = SOAKED;
    if (turf) s.uniforms['uTurf'] = { value: turf };
    s.vertexShader = 'varying vec3 vRockAt; varying vec3 vRockUp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 rp = vec4(position, 1.); vec3 rn = normal;
      #ifdef USE_INSTANCING
        rp = instanceMatrix * rp; mat3 rm = mat3(instanceMatrix);
        rn = rm * (rn / vec3(dot(rm[0], rm[0]), dot(rm[1], rm[1]), dot(rm[2], rm[2])));
      #endif
        vRockAt = rp.xyz; vRockUp = rn; }`);
    s.fragmentShader = `uniform sampler2D uRock; uniform sampler2D uRockN; uniform vec4 uSoaked; ${turf ? 'uniform sampler2D uTurf;' : ''} varying vec3 vRockAt; varying vec3 vRockUp;\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 rockN = normalize(vRockUp), rockW = pow(abs(rockN), vec3(4.)); rockW /= rockW.x + rockW.y + rockW.z;
        vec3 rockP = vRockAt * .24; float rockK = 1.;
        diffuseColor.rgb *= texture2D(uRock, rockP.zy).rgb * rockW.x + texture2D(uRock, rockP.xz).rgb * rockW.y + texture2D(uRock, rockP.xy).rgb * rockW.z;
        ${turf ? `{ vec3 g = texture2D(uTurf, vRockAt.xz * .5).rgb; rockK = smoothstep(.95, .78, abs(rockN.y) + (g.g - .5) * .25);
          diffuseColor.rgb = mix(vColor.rgb * g * 1.3, diffuseColor.rgb * .62, rockK); }` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float soak = uSoaked.z > 0. ? (1. - smoothstep(uSoaked.z * .25, uSoaked.z, length(vRockAt.xz - uSoaked.xy) + (diffuseColor.g - .3) * 3.)) * (1. - smoothstep(uSoaked.w - 1., uSoaked.w + 1., vRockAt.y)) : 0.;
        #ifdef USE_COLOR_ALPHA
          soak = max(soak, 1. - vColor.a); // modelled rock knows where its river wets it
        #endif
        diffuseColor.rgb *= 1. - soak * .5; roughnessFactor = mix(roughnessFactor, .22, soak);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 a = texture2D(uRockN, rockP.zy).xyz * 2. - 1., b = texture2D(uRockN, rockP.xz).xyz * 2. - 1., c = texture2D(uRockN, rockP.xy).xyz * 2. - 1.;
          vec3 bump = vec3(0., a.y, a.x) * rockW.x + vec3(b.x, 0., b.y) * rockW.y + vec3(c.x, c.y, 0.) * rockW.z;
          normal = normalize(normal + (viewMatrix * vec4(bump, 0.)).xyz * .9 * rockK * faceDirection); }`);
    if (turf) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '');
  };
  m.customProgramCacheKey = () => (turf ? 'land' : 'rock') + ownKey;
  return m;
}

/** The castle map's section: one height per cell, everything over it cut away. An empty map (size 0) cuts nothing. */
export const SECTION = { uCut: { value: null as THREE.Texture | null }, uCutSize: { value: new THREE.Vector2(0, 0) },
  /** Rock and trees nearer to the lens than this plane (normal, distance) are left out, or the mountain would fill the view from behind. */ uLens: { value: new THREE.Vector4() } };

/** Land, rock and plants obey the section too, by the cell each point stands over (the caves are looked into through it). */
export function sliced<T extends THREE.Material>(m: T): T {
  if (m.userData['sliced']) return m; // some are shared between boards
  m.userData['sliced'] = true;
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    Object.assign(s.uniforms, SECTION);
    s.vertexShader = 'varying vec3 vSliceAt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 p = vec4(position - normal * .06, 1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
        vSliceAt = (modelMatrix * p).xyz; }`);
    s.fragmentShader = 'varying vec3 vSliceAt; uniform sampler2D uCut; uniform vec2 uCutSize; uniform vec4 uLens;\n' + s.fragmentShader.replace('void main() {', `void main() {
      if (dot(vSliceAt, uLens.xyz) < uLens.w) discard;
      if (uCutSize.x > 0.) {
        vec2 at = clamp(vSliceAt.xz, vec2(.5), uCutSize - .5);
        if (vSliceAt.y > texture2D(uCut, at / uCutSize).r && distance(at, vSliceAt.xz) < 9.) discard;
      }`);
  };
  m.customProgramCacheKey = () => 'sliced' + key;
  return m;
}

/** Height of the walls that carry nothing: a roofless room shows its inside. */
const FREE_WALL = 2.1;

/** Decks one cell wide are timber (bridges.ts); wider ones, and any that rests on masonry, are stone. */
export function stoneDecks(map: GameMap): Set<number> {
  const out = new Set<number>(), W = map.width;
  if (!map.def.upper) return out;
  const deck = (x: number, y: number) => map.hasDeck(x, y) && !map.hasRoof(x, y);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    if (!deck(x, y)) continue;
    const square = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([ox, oy]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => deck(x + ox! + dx!, y + oy! + dy!)));
    if (square || map.terrainAt(x, y).kind === 'wall') out.add(y * W + x);
  }
  return out;
}

/** World height of the masonry on a cell: up to the floor it carries, or a free-standing wall. */
export function masonry(map: GameMap, x: number, y: number): [number, number][] {
  const out: [number, number][] = [];
  if (!map.inBounds(x, y)) return out;
  if (map.terrainAt(x, y).kind === 'wall') out.push([map.groundY(x, y) - 0.3, map.hasDeck(x, y) ? map.surfaceY(x, y, 1) - 0.02 : map.groundY(x, y) + FREE_WALL]);
  map.def.upper?.forEach((u, k) => {
    if (!map.upperSolid(x, y, k + 2)) return;
    const under = map.surfaces(x, y).filter((z) => z < k + 2).pop() ?? 0;
    const top = u.level * LEVEL_HEIGHT, base = map.surfaceY(x, y, under);
    const last = out[out.length - 1];
    out.push([last && last[1] > base - 0.1 ? last[1] : base, top + (map.surfaces(x, y).includes(k + 3) ? 0 : 0)]);
  });
  return out;
}

export function buildFortress(map: GameMap, shape: Shape, quality: Quality = 'high') {
  const W = map.width, H = map.height, group = new THREE.Group();
  group.name = 'fortress';
  const stone = stoneDecks(map), puts: Put[] = [];
  const put = (piece: PieceName, x: number, y: number, z: number, turn = 0, sy = 1, sx = 1, yaw = 0, sz = sx) => puts.push({ piece, x, y, z, turn, sy, sx, yaw, sz });
  const hash = (x: number, y: number, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  const solidAt = (x: number, y: number, h: number) => masonry(map, x, y).some(([a, b]) => h > a && h < b);
  const at = (x: number, y: number) => y * W + x;
  const breaks = new Set((map.def.mission?.events ?? []).flatMap((e) => e.effects).flatMap((f) => (f.type === 'terrain' && f.char !== '#' ? f.cells.map((c) => at(c.x, c.y)) : [])));
  const claimed = (x: number, y: number, z: number) => (z === 1 ? stone.has(y * W + x) : z > 1 && map.hasSurface(x, y, z));

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = x + 0.5, cz = y + 0.5;
    // ---- masonry: a panel per exposed face and unit of height, the last one squeezed to fit
    for (const [lo, hi] of masonry(map, x, y)) {
      SIDES.forEach(([dx, dy], turn) => {
        const n = Math.max(1, Math.round(hi - lo)), step = (hi - lo) / n;
        for (let i = 0; i < n; i++) {
          const mid = lo + (i + 0.5) * step;
          if (solidAt(x + dx, y + dy, mid) && (breaks.has(at(x, y)) || !breaks.has(at(x + dx, y + dy)))) continue; // what a breach will bare is dressed too
          if (map.inBounds(x + dx, y + dy) && shape.heightAt(x + dx, y + dy) > mid + step / 2) continue; // buried
          const r = hash(x * 4 + turn, y, i), outer = i === n - 1 && n > 2;
          put(outer && r > 0.7 ? 'slit' : i > 1 && r < 0.09 ? 'window' : !i && n > 2 ? 'plinth' : r > 0.62 ? 'panel_b' : r < 0.14 ? 'panel_c' : 'panel', cx + dx * 0.5, lo + i * step, cz + dy * 0.5, turn, step);
          // a dressed corner where this face meets the next one round
          const [ex, ey] = SIDES[(turn + 1) % 4]!;
          if (!solidAt(x + ex, y + ey, mid) && !solidAt(x + dx + ex, y + dy + ey, mid)) put('quoin', cx + (dx + ex) * 0.5, lo + i * step, cz + (dy + ey) * 0.5, turn, step);
        }
      });
      if (!map.surfaces(x, y).some((z) => z && Math.abs(map.surfaceY(x, y, z) - hi) < 0.1)) put(hash(x, y, 3) > 0.5 ? 'flag' : 'flag_b', cx, hi, cz, Math.floor(hash(x, y) * 4)); // coping
    }
    // ---- the crag under it all: buttresses of rock against every natural drop, boulders at its foot
    const paved = shape.groundName(x, y) === 'stone' || map.terrainAt(x, y).kind === 'wall';
    if (!map.hasRoof(x, y)) SIDES.forEach(([dx, dy], turn) => {
      if (paved && (!map.inBounds(x + dx, y + dy) || map.terrainAt(x + dx, y + dy).walk || map.terrainAt(x + dx, y + dy).kind === 'wall')) return; // masonry stands on its own but where nobody walks
      const hi = shape.heightAt(x, y), out = !map.inBounds(x + dx, y + dy), lo = out ? hi - 4 : shape.heightAt(x + dx, y + dy), drop = hi - lo;
      if (drop < 1.2 || solidAt(x + dx, y + dy, lo + 0.5) || (!out && ['water', 'deep', 'falls'].includes(map.terrainAt(x, y).kind))) return;
      const r = hash(x * 4 + turn, y, 21), s = 0.75 + r * 0.55;
      // it stays inside its own cell but for a hand's breadth: the ground below is for walking on
      if (r < 0.8) put(r < 0.4 ? 'crag' : 'crag_b', cx + dx * 0.4, lo - 0.25, cz + dy * 0.4, turn, (drop + 0.12) * (0.62 + hash(x, y, turn + 30) * 0.4), s * Math.max(1, Math.min(2.4, drop * 0.5)), (hash(y, x, turn) - 0.5) * 0.4, out ? s * 1.5 : s);
    });
    // loose crags: tall behind, low where they would stand between the camera and somebody
    if (map.terrainAt(x, y).kind === 'boulder') {
      const screens = [1, 2].some((k) => [[k, 0], [0, k], [k, k]].some(([a, b]) => map.inBounds(x - a!, y - b!) && (map.terrainAt(x - a!, y - b!).walk || map.hasDeck(x - a!, y - b!))));
      const r = hash(x, y, 40), big = 1.5 + hash(x, y, 41) * 1.3, y0 = shape.heightAt(x, y);
      put(r < 0.5 ? 'crag' : 'crag_b', cx + (hash(x, y, 42) - 0.5) * 0.4, y0 - 0.45, cz + (hash(x, y, 43) - 0.5) * 0.4, 0, screens ? 0.75 + r * 0.5 : 1.1 + r * 1.9, big, r * 6.28, big * (0.9 + hash(x, y, 44) * 0.5));
      if (hash(x, y, 45) < 0.4) put('boulder', cx + 0.45, y0 - 0.1, cz + 0.4, 0, 0.7 + r * 0.4, 0.7 + r * 0.5, r * 9);
    }
    // a paved way over a drop has a kerb of stone along it
    if (map.terrainAt(x, y).walk && paved && !map.hasRoof(x, y)) SIDES.forEach(([dx, dy], turn) => {
      const nx = x + dx, ny = y + dy, top = shape.heightAt(x, y);
      if (!map.inBounds(nx, ny) || map.terrainAt(nx, ny).walk || map.terrainAt(nx, ny).kind === 'wall' || top - shape.heightAt(nx, ny) < 0.7) return;
      if (map.hasDeck(nx, ny) && Math.abs(map.surfaceY(nx, ny, 1) - top) < 0.3) return; // a bridge goes on from here
      put('parapet', cx + dx * 0.5, top - 0.02, cz + dy * 0.5, turn);
    });
    // columns of basalt stand behind a fall and beside it
    if (map.terrainAt(x, y).kind !== 'wall') SIDES.forEach(([dx, dy], turn) => {
      const nx = x + dx, ny = y + dy;
      if (!map.inBounds(nx, ny) || ![-2, -1, 0, 1, 2].some((k) => map.inBounds(nx + dy * k, ny + dx * k) && map.terrainAt(nx + dy * k, ny + dx * k).kind === 'falls')) return;
      const lo = shape.heightAt(nx, ny), drop = shape.heightAt(x, y) - lo;
      if (drop >= 4) put('basalt', cx + dx * 0.42, lo - 0.3, cz + dy * 0.42, turn, drop + 0.2, 1.04);
    });
    const step = shape.profile(x, y);
    if (step && map.char(x, y) === 's') {
      const rise = (step.hi - step.lo) * LEVEL_HEIGHT, turn = SIDES.findIndex(([dx, dy]) => dx === -step.dx && dy === -step.dy);
      if (rise > 0 && turn >= 0) put('flight', cx, step.lo * LEVEL_HEIGHT + 0.01, cz, turn, rise);
    }
    // ---- floors
    for (const z of map.surfaces(x, y)) {
      if (!z || !claimed(x, y, z)) continue;
      const top = map.surfaceY(x, y, z), lv = map.surfaceLevel(x, y, z);
      const base = z > 1 ? map.def.upper![z - 2]!.level : undefined, flight = base !== undefined && lv < base;
      if (flight) {
        // a flight up the inside of a wall: each cell a level, two treads towards the higher one
        const turn = SIDES.findIndex(([dx, dy]) => map.surfaces(x + dx, y + dy).some((k) => map.surfaceLevel(x + dx, y + dy, k) === lv + 1));
        put('step', cx, top, cz, Math.max(0, turn));
      } else put(hash(x, y, z + 3) > 0.5 ? 'flag' : 'flag_b', cx, top, cz, Math.floor(hash(x, y, z) * 4));
      SIDES.forEach(([dx, dy], turn) => {
        const nx = x + dx, ny = y + dy;
        const joined = map.surfaces(nx, ny).some((k) => (k || map.terrainAt(nx, ny).walk) && Math.abs(map.surfaceLevel(nx, ny, k) - lv) <= 2);
        if (joined || solidAt(nx, ny, top + 0.4)) return;
        const walk = map.terrainAt(x, y).kind === 'wall' || !flight && z === 1;
        if (!flight) put('cornice', cx + dx * 0.5, top, cz + dy * 0.5, turn);
        if (flight) return;
        const broken = z > 1 && hash(x * 4 + turn, y, 9) < 0.55;
        put(broken ? 'ragged' : walk || z > 1 ? 'merlon' : 'parapet', cx + dx * 0.5, top, cz + dy * 0.5, turn);
      });
      // what carries a floor over open ground: piers at the corners of its edge and arches between them
      if (!masonry(map, x, y).some(([a, b]) => a < top - 0.5 && b > top - 0.6)) {
        const ground = shape.heightAt(x, y);
        const below = map.surfaces(x, y).filter((k) => k && k < z).map((k) => map.surfaceY(x, y, k)).pop() ?? ground;
        if (z === 1) SIDES.forEach(([dx, dy], turn) => {
          if (claimed(x + dx, y + dy, 1) || solidAt(x + dx, y + dy, top - 0.6)) return;
          // piers stand every other cell, an arch two cells wide between them
          const along = dy ? x : y, mirrored = turn === 1 || turn === 2;
          put((along % 2 === 0) !== mirrored ? 'arch_l' : 'arch_r', cx + dx * 0.5, top - 0.02, cz + dy * 0.5, turn);
          if (along % 2 === 0) for (let h = below - 0.2; h < top - 0.9; h += 1) put('pier', cx + dx * 0.36 - Math.abs(dy) * 0.5, h, cz + dy * 0.36 - Math.abs(dx) * 0.5, turn);
        });
        if (z > 1) {
          put('beam', cx, top - 0.3, cz, (x + y) % 2 ? 1 : 0);
          // a storey stands on piers at its outer corners
          for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
            if (claimed(x + dx, y, z) || claimed(x, y + dy, z)) continue;
            for (let h = below - 0.1; h < top - 0.5; h += 1) put('pier', cx + dx * 0.3, Math.min(h, top - 1.3), cz + dy * 0.3, 0);
          }
        }
      }
    }
  }
  for (const l of map.def.links ?? []) if (l.kind === 'ladder') {
    const [a, b] = l.cells as [Cell, Cell], lo = map.surfaceY(a.x, a.y, a.z) < map.surfaceY(b.x, b.y, b.z) ? a : b, hi = lo === a ? b : a;
    const y0 = shape.standY(lo.x, lo.y, lo.z), y1 = shape.standY(hi.x, hi.y, hi.z) + 0.5;
    const dx = Math.sign(hi.x - lo.x), dy = Math.sign(hi.y - lo.y), turn = SIDES.findIndex(([sx, sy]) => (dx ? sx === -dx && !sy : sy === -dy && !sx));
    const near = Math.max(Math.abs(hi.x - lo.x), Math.abs(hi.y - lo.y)) <= 1;
    const px = near ? lo.x + 0.5 + dx * 0.44 : hi.x + 0.5 - dx * 0.62, pz = near ? lo.y + 0.5 + dy * 0.44 : hi.y + 0.5 - dy * 0.62;
    const n = Math.max(1, Math.round(y1 - y0));
    for (let i = 0; i < n; i++) put('ladder', px, y0 + i * (y1 - y0) / n, pz, Math.max(0, turn), (y1 - y0) / n);
  }

  // a castle modelled as one work, with the crag it stands on, takes the place of its pieces
  const modelled = castlePlan(map);
  const ours = (p: Put) => {
    const [dx, dy] = SIDES[p.turn]!, x = Math.floor(p.x - dx * 0.12), y = Math.floor(p.z - dy * 0.12);
    if (modelled!.land && (map.char(x, y) === 's' || p.piece === 'parapet')) return true; // the roads beside it are modelled too
    return ROCK.has(p.piece) || modelled!.within(x, y) || (p.piece === 'quoin' && [[-1, -1], [-1, 1], [1, -1], [1, 1]].some(([i, k]) => modelled!.within(Math.floor(p.x + i! * 0.1), Math.floor(p.z + k! * 0.1))));
  };
  if (modelled) puts.splice(0, puts.length, ...puts.filter((p) => !ours(p)));

  const warmth = buildWarmth(map, shape.heightAt);

  // ---- the cut: one height per cell, read by every material of the castle
  const cut = new Float32Array(W * H).fill(OPEN), goal = new Float32Array(W * H).fill(OPEN);
  /** Cells the siege has broken (1: down to a floor, 2: a wall whose top came off), and the cut as the camera alone asks for it. */
  const broken = new Uint8Array(W * H), looked = new Float32Array(W * H).fill(OPEN);
  const cells = new Float32Array(W * H * 4).fill(OPEN); // cut, broken, looked, -
  for (let i = 0; i < W * H; i++) cells[i * 4 + 1] = 0;
  const tex = new THREE.DataTexture(cells, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const uniforms = { uCut: { value: tex }, uCutSize: { value: new THREE.Vector2(W, H) } };
  SECTION.uCut.value = tex; SECTION.uCutSize.value.set(W, H);
  const withCut = <T extends THREE.Material>(m: T, cap = false): T => {
    const was = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      was.call(m, s, r);
      Object.assign(s.uniforms, uniforms);
      // A piece belongs to one cell, the one behind its face, and is cut as a whole: read the height once per vertex.
      const head = 'varying float vCutBy;\n';
      s.vertexShader = head + 'uniform sampler2D uCut; uniform vec2 uCutSize;\n' + (cap ? 'attribute vec2 span;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 cell = floor(instanceMatrix[3].xz - instanceMatrix[2].xz * .12) + .5;
          float h = texture2D(uCut, cell / uCutSize).r;
          ${cap ? 'transformed.y = max(h - .01 + position.y, min(h - .01, span.x)); vCutBy = h > span.x && h < span.y - .02 ? -1. : 1.;' : 'vCutBy = (instanceMatrix * vec4(position, 1.)).y - h;'} }`);
      s.fragmentShader = head + s.fragmentShader.replace('void main() {', `void main() {
        if (vCutBy > 0.) discard;`);
    };
    m.customProgramCacheKey = () => (cap ? 'cap' : 'cut') + m.type;
    return m;
  };

  const surface = (name: 'stone' | 'oak') => withHeightFog(withCut(new THREE.MeshStandardMaterial({ ...(modelled && name === 'stone' ? kitSurface('ashlar', quality !== 'low', 'castle') : kitSurface(name, quality !== 'low')), vertexColors: true, metalness: 0 })));
  const material = surface('stone'), wood = surface('oak');
  const crag = withHeightFog(rockSurface(withCut(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }))));
  const depth = withCut(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  const meshes: THREE.InstancedMesh[] = [];
  const wet = (x: number, y: number) => {
    for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (map.inBounds(x + dx, y + dy) && ['water', 'deep'].includes(map.terrainAt(x + dx, y + dy).kind)) return 1 - r / 4;
    return 0;
  };
  const tint = new THREE.Color(), moss = new THREE.Color(0xa3b083), sun = new THREE.Color(0xfff6e6);
  const weather = (p: Put) => {
    if (TIMBER.has(p.piece)) return tint.setRGB(0.6, 0.7, 0.8).multiplyScalar(0.85 + hash(p.x, p.z, p.y) * 0.3);
    if (ROCK.has(p.piece)) return tint.set(0x9aa6ab).lerp(moss, hash(p.x, p.z, 6) * 0.3).multiplyScalar(0.8 + hash(p.x, p.z, p.y) * 0.3); // wet and dark
    const cx = THREE.MathUtils.clamp(Math.floor(p.x), 0, W - 1), cz = THREE.MathUtils.clamp(Math.floor(p.z), 0, H - 1), up = Math.max(0, p.y - map.groundY(cx, cz));
    const damp = Math.max(wet(cx, cz) * 0.8, 0.45 * Math.exp(-up * 0.9)) * (0.5 + hash(Math.floor(p.x / 3), Math.floor(p.z / 3), 5));
    return tint.set(modelled ? 0xd6dbe2 : 0xffffff).lerp(sun, modelled ? 0 : Math.min(1, up / 5) * 0.8).lerp(moss, Math.min(0.75, damp) * (modelled ? 0.3 : 1)).multiplyScalar(0.96 + hash(p.x, p.z, p.y) * 0.2 - damp * 0.12);
  };
  const pose = new THREE.Matrix4(), scale = new THREE.Vector3();
  for (const name of new Set(puts.map((p) => p.piece))) {
    const list = puts.filter((p) => p.piece === name);
    const mesh = new THREE.InstancedMesh(draft(name), TIMBER.has(name) ? wood : ROCK.has(name) ? crag : material, list.length);
    mesh.name = 'fortress-' + name;
    list.forEach((p, i) => mesh.setMatrixAt(i, pose.makeRotationY(p.turn * Math.PI / 2 + p.yaw).scale(scale.set(p.sx, p.sy, p.sz)).setPosition(p.x, p.y, p.z)));
    // weather: darker and greener towards the foot and by the water, paler where the wind scours the tops
    list.forEach((p, i) => mesh.setColorAt(i, weather(p)));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.computeBoundingSphere();
    meshes.push(mesh);
    group.add(mesh);
  }

  // the modelled kit takes the drafts' place once it is here; Low keeps the drafts
  const castle = modelled && buildModelledCastle(uniforms, quality, modelled.land);
  if (castle) group.add(castle.group);
  const load = async (renderer: THREE.WebGLRenderer) => {
    await castle?.load(renderer);
    if (quality === 'low') return;
    const gltf = await gltfLoader(renderer).loadAsync('/assets/models/environment/fortress_kit.glb');
    gltf.scene.updateMatrixWorld(true);
    for (const mesh of meshes) {
      const src = gltf.scene.getObjectByName(mesh.name.replace('fortress-', '')) as THREE.Mesh | undefined;
      if (!src?.isMesh) continue;
      mesh.geometry.dispose();
      mesh.geometry = plainGeometry(src);
      mesh.computeBoundingSphere();
    }
  };

  // ---- the lower floor on view: how high the land round every cave may stand, so nothing rises between it and the camera
  const under = new Float32Array(W * H).fill(OPEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.hasRoof(x, y)) for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    if (map.inBounds(x + dx, y + dy)) under[(y + dy) * W + x + dx] = Math.min(under[(y + dy) * W + x + dx]!, map.groundY(x, y) + 2.1);
  }

  // ---- the section of a wall that is cut: a lid that rides at the cut's height, so masonry reads as solid
  const solids: [number, number, number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const built = masonry(map, x, y);
    if (modelled?.within(x, y)) continue; // its own inside shows
    if (map.hasRoof(x, y) || under[y * W + x]! >= OPEN) for (const [lo, hi] of built) solids.push([x, y, lo, hi]);
    else solids.push([x, y, -20, Math.max(shape.heightAt(x, y), ...built.map((b) => b[1]))]); // over the caves the rock is solid all the way down
  }
  // the land beside the board is cut with it (sliced), so its section is closed as well
  for (let y = -9; y < H + 9; y++) for (let x = -9; x < W + 9; x++) {
    if (map.inBounds(x, y)) continue;
    const ex = THREE.MathUtils.clamp(x, 0, W - 1), ey = THREE.MathUtils.clamp(y, 0, H - 1);
    if (Math.hypot(x - ex, y - ey) < 9 && under[ey * W + ex]! < OPEN) solids.push([x, y, -20, Math.max(shape.heightAt(ex, ey), map.surfaceY(ex, ey, map.hasRoof(ex, ey) ? 1 : 0))]);
  }
  const lid = withHeightFog(withCut(new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 1 }), true)); // plain and dark, like the cut of an architect's model
  if (solids.length) {
    // with an edge as deep as two cuts can differ (never under the solid's own foot): nothing shows between them
    const top = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), side = new THREE.PlaneGeometry(0.998, 2.2).translate(0, -1.1, 0.499);
    const g = mergeGeometries([top, ...[0, 1, 2, 3].map((k) => side.clone().rotateY(k * Math.PI / 2))])!;
    g.setAttribute('span', new THREE.InstancedBufferAttribute(new Float32Array(solids.flatMap((s) => [s[2], s[3]])), 2));
    const mesh = new THREE.InstancedMesh(g, lid, solids.length);
    mesh.name = 'fortress-section';
    solids.forEach(([x, y], i) => mesh.setMatrixAt(i, pose.makeTranslation(x + 0.5, 0, y + 0.5)));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // its height lives in the shader
    meshes.push(mesh);
    group.add(mesh);
  }

  // ---- picking: every floor over the ground, top faces only
  const quads: THREE.BufferGeometry[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const z of map.surfaces(x, y)) if (claimed(x, y, z)) quads.push(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(x + 0.5, map.surfaceY(x, y, z), y + 0.5));
  const floors = new THREE.Mesh(quads.length ? mergeGeometries(quads)! : new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
  quads.forEach((q) => q.dispose());
  floors.name = 'fortress-floors';
  group.add(floors);

  const breached = new Set<number>();
  /** A bridge over a drop belongs to the ground floor: there is no walking under it. */
  const spans = (x: number, y: number) => map.hasDeck(x, y) && !map.terrainAt(x, y).walk && !['wall', 'brazier', 'obstacle'].includes(map.terrainAt(x, y).kind);
  // ---- buildings: cells joined by masonry or floors, opened together
  const tower = (x: number, y: number) => !!modelled?.towers.has(y * W + x); // stands off the plan: cut with the wall beside it
  const built = (x: number, y: number) => map.inBounds(x, y) && (tower(x, y) || map.terrainAt(x, y).kind === 'wall' || map.surfaces(x, y).some((z) => claimed(x, y, z)));
  /** What hangs over a surface: the lowest thing above a figure standing there. */
  const overhead = (c: Cell) => {
    const y = map.surfaceY(c.x, c.y, c.z);
    return map.surfaces(c.x, c.y).some((z) => z && map.surfaceY(c.x, c.y, z) > y + 1) && !map.underground(c.x, c.y, c.z);
  };

  return {
    group, floors, stone, load, withCut,
    /** Is this height over the cell cut away? Where a wall has come down nothing is: what stands there shows. */
    hides: (x: number, y: number, h: number) => map.inBounds(x, y) && h > goal[y * W + x]! + 0.05 && !(breached.has(y * W + x) && goal[y * W + x]! > shape.heightAt(x, y) - 0.1),
    /** `floor`: the floor on view picked by hand (everything over it opens), or null: only what stands over or before `watched`. */
    aim(floor: number | null, watched: { cell: Cell; main: boolean }[], eye: THREE.Vector3, state: GameState | null, still = false) {
      goal.fill(OPEN);
      broken.fill(0);
      breached.clear();
      const lower = (x: number, y: number, h: number) => { if (map.inBounds(x, y)) goal[y * W + x] = Math.min(goal[y * W + x]!, h); };
      const open = (x: number, y: number, base: number) => { if (built(x, y)) lower(x, y, base + (map.terrainAt(x, y).kind === 'wall' || solidAt(x, y, base + 0.5) ? 1.05 : 1.95)); };
      if (floor !== null && floor < 0) {
        goal.set(under);
        // the rock on the camera's side goes down to the cave's floor: a passage two cells wide would hide behind it
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (under[y * W + x]! >= OPEN || map.hasRoof(x, y)) continue;
          const dx = x + 0.5 - eye.x, dz = y + 0.5 - eye.z, run = Math.hypot(dx, dz) || 1;
          for (let d = 0.5; d < 3.5; d += 0.5) for (const s of [-0.45, 0, 0.45]) { // the cell's whole width: its corner hides too
            const cx = Math.floor(x + 0.5 + (dx * d - dz * s) / run), cy = Math.floor(y + 0.5 + (dz * d + dx * s) / run);
            if (map.hasRoof(cx, cy)) lower(x, y, map.groundY(cx, cy) + 0.25);
          }
        }
      }
      else if (floor !== null) {
        const bases = new Float32Array(W * H).fill(-OPEN);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (tower(x, y) && map.terrainAt(x, y).kind !== 'wall') { bases[y * W + x] = -OPEN; continue; }
          const zs = map.surfaces(x, y).filter((z) => (z <= floor || (z === 1 && spans(x, y))) && (z || floor <= 0));
          // a wall under the floor on view belongs to the nearest floor beside it
          let base = zs.length ? map.surfaceY(x, y, zs[zs.length - 1]) : -OPEN;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (const z of map.surfaces(x + dx, y + dy)) if (z <= floor && (z || map.terrainAt(x + dx, y + dy).walk)) base = Math.max(base, map.surfaceY(x + dx, y + dy, z));
          bases[y * W + x] = base;
        }
        // thick walls have no floor beside their middle: the height spreads through the masonry
        for (let pass = 0; pass < 3; pass++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (bases[y * W + x]! > -OPEN || !built(x, y)) continue;
          for (const [dx, dy] of SIDES) if (map.inBounds(x + dx, y + dy)) bases[y * W + x] = Math.max(bases[y * W + x]!, bases[(y + dy) * W + x + dx]!);
        }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (bases[y * W + x]! > -OPEN) open(x, y, bases[y * W + x]!);
      }
      // a modelled castle is a doll's house: what closes it towards the camera, and carries no walk, is down to a sill
      if (modelled && (floor === null || floor >= 0)) {
        const cx = W / 2, cz = H / 2, run = Math.hypot(eye.x - cx, eye.z - cz) || 1, ux = (eye.x - cx) / run, uz = (eye.z - cz) / run;
        for (const [i, base] of modelled.front(ux, uz)) goal[i] = Math.min(goal[i]!, base + 0.42);
      }
      for (const { cell: c, main } of watched) {
        const y0 = map.surfaceY(c.x, c.y, c.z), under = overhead(c);
        // a roof over the figure looked at opens the whole building it is in, over its floor
        if (under && main && floor === null) {
          const seen = new Set([c.y * W + c.x]), queue = [...seen];
          for (const i of queue) {
            const x = i % W, y = (i - x) / W;
            open(x, y, y0);
            if (map.terrainAt(x, y).kind === 'wall' || (i !== c.y * W + c.x && !overhead({ x, y, z: 0 }) && !map.surfaces(x, y).some((z) => z && map.surfaceY(x, y, z) > y0 + 1))) continue;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
              const n = (y + dy) * W + x + dx;
              if (map.inBounds(x + dx, y + dy) && built(x + dx, y + dy) && !seen.has(n)) { seen.add(n); queue.push(n); }
            }
          }
        } else if (modelled?.canopy.has(c.y * W + c.x) && c.z === 1) for (const i of modelled.canopy) goal[i] = Math.min(goal[i]!, y0 + 1.6);
        else if (under) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) lower(c.x + dx, c.y + dy, y0 + 1.95);
        // whatever stands between a figure and the camera sinks below the line of sight
        const fx = c.x + 0.5, fz = c.y + 0.5, run = Math.hypot(eye.x - fx, eye.z - fz), rise = (eye.y - y0 - 0.5) / run;
        for (let d = 0.5; d < Math.min(run, 14); d += 0.5) {
          const wx = fx + (eye.x - fx) / run * d, wz = fz + (eye.z - fz) / run * d, h = y0 + 0.35 + rise * (d - 0.6);
          for (const s of [-0.45, 0.45]) {
            const x = Math.floor(wx - (eye.z - fz) / run * s), y = Math.floor(wz + (eye.x - fx) / run * s);
            if (built(x, y) && (x !== c.x || y !== c.y)) lower(x, y, Math.max(h, shape.heightAt(x, y) + 0.3));
          }
        }
      }
      looked.set(goal);
      // a wall broken through is down to the ground under it
      for (const [k, ch] of Object.entries(state?.terrain ?? {})) { const [x, y] = k.split(',').map(Number) as [number, number]; if (map.terrainAt(x, y).kind === 'wall' && ch !== '#') { lower(x, y, shape.heightAt(x, y) - 0.02); breached.add(y * W + x); broken[y * W + x] = 1; } }
      for (const k of state?.gone ?? []) { const [x, y, z] = k.split(',').map(Number) as [number, number, number]; lower(x, y, map.surfaceY(x, y, z) - 0.36); broken[y * W + x] = 1; }
      // and what stood round it, where the castle is modelled with its ruins
      if (castle && state) {
        const fallen = modelled!.wrecks.filter((w) => state.gone?.includes(w.at) || w.at in (state.terrain ?? {}));
        for (const w of fallen) for (const [x, y, h] of w.cut as [number, number, number][]) { lower(x, y, h); broken[y * W + x] ||= 2; }
        castle.fell(fallen.map((w) => w.name), still);
      }
    },
    update(dt: number, t = 0) {
      castle?.update(t);
      let moving = false;
      const k = 1 - Math.exp(-dt * 7);
      for (let i = 0; i < cut.length; i++) {
        const g = goal[i]!, from = cut[i]!;
        if (from === g) continue;
        // an open cell starts from its own top, not from the sky, so the cut is seen travelling
        const v = from === OPEN ? Math.min(OPEN, g + 6) : g === OPEN ? from + dt * 14 : from + (g - from) * k;
        cut[i] = g === OPEN && v > 14 ? OPEN : Math.abs(v - g) < 0.01 ? g : v;
        moving = true;
      }
      for (let i = 0; i < cut.length; i++) {
        const k = i * 4;
        if (cells[k + 1] !== broken[i] || cells[k + 2] !== looked[i]) moving = true;
        cells[k] = cut[i]!; cells[k + 1] = broken[i]!; cells[k + 2] = looked[i]!;
      }
      if (moving) tex.needsUpdate = true;
      return moving;
    },
    dispose() {
      for (const m of meshes) { m.geometry.dispose(); m.dispose(); }
      floors.geometry.dispose();
      (floors.material as THREE.Material).dispose();
      [material, wood, crag, depth, lid].forEach((m) => m.dispose());
      tex.dispose();
      warmth.dispose();
      castle?.dispose();
      if (SECTION.uCut.value === tex) { SECTION.uCut.value = null; SECTION.uCutSize.value.set(0, 0); SECTION.uLens.value.set(0, 0, 0, 0); }
      group.removeFromParent();
    },
  };
}
export type Fortress = ReturnType<typeof buildFortress>;

/** Plain stand-in for each piece until its Blender model arrives, and what Low quality keeps. */
function draft(name: PieceName): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0) => parts.push(stoneBox(w, h, d).rotateZ(r).translate(x, y, z));
  switch (name) {
    case 'panel': case 'panel_b': case 'panel_c': case 'plinth': box(1, 1, 0.14, 0, 0.5, -0.05); break;
    case 'slit': box(0.44, 1, 0.14, -0.28, 0.5, -0.05); box(0.44, 1, 0.14, 0.28, 0.5, -0.05); box(0.12, 1, 0.04, 0, 0.5, -0.1); box(0.12, 0.24, 0.12, 0, 0.12, -0.05); break;
    case 'window': box(1, 0.3, 0.14, 0, 0.15, -0.05); box(0.3, 0.7, 0.14, -0.35, 0.65, -0.05); box(0.3, 0.7, 0.14, 0.35, 0.65, -0.05); break;
    case 'quoin': box(0.3, 1, 0.3, -0.13, 0.5, -0.13); break;
    case 'flag': case 'flag_b': box(1, 0.3, 1, 0, -0.15, 0); break;
    case 'merlon': box(1, 0.34, 0.26, 0, 0.17, -0.1); box(0.56, 0.5, 0.26, 0, 0.55, -0.1); break;
    case 'parapet': box(1, 0.5, 0.2, 0, 0.25, -0.1); break;
    case 'ragged': box(0.4, 0.2, 0.26, -0.28, 0.1, -0.1, 0.1); box(0.3, 0.34, 0.24, 0.2, 0.15, -0.12, -0.12); break;
    case 'cornice': box(1, 0.16, 0.2, 0, -0.12, 0.02); for (const x of [-0.3, 0.05, 0.4]) box(0.14, 0.24, 0.16, x - 0.05, -0.3, 0.02); break;
    case 'pier': box(0.34, 1, 0.34, 0, 0.5, 0); break;
    case 'arch_l': case 'arch_r': { const s = name === 'arch_l' ? -1 : 1; box(1, 0.3, 0.3, 0, -0.15, -0.14); box(0.26, 0.5, 0.28, s * 0.38, -0.5, -0.14, -s * 0.5); break; }
    case 'flight': for (let i = 0; i < 4; i++) box(1, (i + 1) * 0.25, 0.25, 0, (i + 1) * 0.125, 0.375 - i * 0.25); break;
    case 'crag': case 'crag_b': case 'boulder': box(0.9, 0.95, 0.6, 0, 0.45, 0, 0.08); break;
    case 'rubble': box(0.5, 0.24, 0.4, 0, 0.12, 0, 0.1); box(0.3, 0.2, 0.3, 0.2, 0.1, 0.25, -0.3); break;
    case 'basalt': for (let i = 0; i < 5; i++) box(0.2, 0.8 + (i % 3) * 0.1, 0.24, -0.4 + i * 0.2, 0.45, 0); break;
    case 'step': box(1, 0.5, 0.5, 0, -0.5, -0.25); box(1, 0.75, 0.5, 0, -0.375, 0.25); break;
    case 'ladder': box(0.06, 1, 0.06, -0.22, 0.5, 0); box(0.06, 1, 0.06, 0.22, 0.5, 0); for (let i = 0; i < 4; i++) box(0.46, 0.05, 0.05, 0, 0.12 + i * 0.25, 0); break;
    case 'beam': box(0.16, 0.22, 1, -0.25, -0.1, 0); box(0.16, 0.22, 1, 0.25, -0.1, 0); break;
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(0.9), 3));
  return g;
}

/** A GLB mesh as a float geometry in cell units: instances need its node transform baked in, and meshopt quantizes positions. */
/** `damp`: the colour's fourth value counts (how dry the rock is, rockSurface). */
export function plainGeometry(mesh: THREE.Mesh, damp = false): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(mesh.geometry.attributes)) {
    const a = attr as THREE.BufferAttribute, n = name === 'color' && !damp ? 3 : a.itemSize, v = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) v[i * n + k] = a.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(v, n));
  }
  out.setIndex(mesh.geometry.index);
  return out.applyMatrix4(mesh.matrixWorld);
}
