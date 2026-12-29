// Loose pieces of the Caladen maps, from scans (Poly Haven, CC0; downloaded by scans.py) but for the grass: node art/scripts/cruce/pieces.mjs
// Each takes the name and the footprint of the woodland piece it stands in for (kit.ts), so the maps' layouts and clear cells stay as they were.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier as S } from 'meshoptimizer';
import sharp from 'sharp';

const SCANS = 'art/library/materials/scans', KITS = 'apps/web/public/assets/models/environment', OUT = `${KITS}/caladen/pieces.glb`, RAW = 'test-results/pieces-raw.glb';
await MeshoptDecoder.ready; await S.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const old = new Map();
for (const k of ['forest_kit', 'den_kit', 'caravan_kit', 'camp_kit']) for (const n of (await io.read(`${KITS}/caravan/${k}.glb`)).getRoot().listNodes()) if (/^[a-z_]+$/.test(n.getName())) old.set(n.getName(), getBounds(n));

const M1 = 'rock_moss_set_01', M2 = 'rock_moss_set_02', B = 'wooden_barrels_01', D = 'dry_branches_medium_01';
/** Material: scan, picture, its name here (living.ts reads it), side of its pictures, light, greyness. */
const LOOKS = { [M1]: [M1, 'scan_a', 1024, 0.62, 0.62], [M2]: [M2, 'scan_b', 1024, 0.95, 0.45], boulder_01: ['boulder_01', 'scan_c', 512, 0.62, 0.7], dead_tree_trunk_02: ['dead_tree_trunk_02', 'log', 512, 0.9, 0.35], [D]: [D, 'twigs', 256, 1, 0.3], [B]: [`${B}_barrel01`, 'cask', 512, 0.85, 0.3], [`${B}+`]: [`${B}_pieces`, 'staves', 512, 0.85, 0.3] };
/** Piece: what it is made of, triangles of each level of detail. */
const PIECES = {
  boulder_a: [[[M2, `${M2}_rock08`]], [2600, 700, 160]], boulder_b: [[[M2, `${M2}_rock12`]], [2600, 700, 160]], boulder_c: [[[M2, `${M2}_rock09`]], [2600, 700, 160]], boulder_d: [[['boulder_01', 'boulder_01']], [3000, 800, 180]],
  outcrop_a: [[[M1, `${M1}_rock04`]], [3600, 900, 220]], outcrop_b: [[[M1, `${M1}_rock02`]], [3600, 900, 220]], slab_a: [[[M1, `${M1}_rock03`]], [2600, 700, 160]], slab_b: [[[M1, `${M1}_rock05`]], [2600, 700, 160]],
  scree: [Array.from({ length: 15 }, (_, i) => { const a = r() * 6.3, d = Math.sqrt(r()) * 1.9; return [M2, `${M2}_rock${['08', '09', '12', '10'][i % 4]}`, { s: 0.12 + 0.42 * r() ** 2.5, x: Math.cos(a) * d, z: Math.sin(a) * d, yaw: r() * 6.3 }]; }), [4200, 1300, 330]],
  log_a: [[['dead_tree_trunk_02', 'dead_tree_trunk_02']], [3600, 1000, 240]], branch_b: [[[D, `${D}_a`]], [1500, 420, 110]], branch_c: [[[D, `${D}_b`], [D, `${D}_c`, { x: 0.25, yaw: 1.1 }]], [1700, 460, 120]],
  barrel: [[[B, `${B}_barrel01`]], [2400, 700, 180]], barrel_broken: [[[`${B}+`, `${B}_piece01`], [`${B}+`, `${B}_piece08`, { x: 0.5, z: 0.4 }], [`${B}+`, `${B}_piece04`, { x: -0.5, z: 0.1, yaw: 0.5 }], [`${B}+`, `${B}_piece06`, { x: 0.3, z: -0.55, yaw: 1.9 }]], [2600, 800, 220]],
};

const read = new Map(), look = new Map();
const scan = async (k) => { const id = k.replace('+', ''); if (!read.has(id)) read.set(id, await io.read(`${SCANS}/${id}/${id}.gltf`)); return read.get(id); };
async function paint(k) {
  if (look.has(k)) return look.get(k);
  const [file, name, n, gain, grey] = LOOKS[k], at = (m) => sharp(`${SCANS}/${k.replace('+', '')}/textures/${file}_${m}_1k.jpg`);
  const px = async (m) => (await at(m).resize(n, n).removeAlpha().toColourspace('srgb').raw().toBuffer()), c = await px('diff'), arm = await px('arm').catch(() => null), out = Buffer.alloc(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const [a, b, d] = [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]], l = 0.3 * a + 0.6 * b + 0.1 * d, ao = arm ? 0.45 + 0.55 * arm[i * 3] / 255 : 1;
    [a, b, d].forEach((v, j) => { out[i * 4 + j] = Math.min(255, (v + (l - v) * grey) * gain * ao); }); out[i * 4 + 3] = 255;
  }
  const m = doc.createMaterial(name).setRoughnessFactor(0.92).setMetallicFactor(0);
  m.setBaseColorTexture(doc.createTexture(`${name}-c`).setMimeType('image/png').setImage(await sharp(out, { raw: { width: n, height: n, channels: 4 } }).png().toBuffer()));
  m.setNormalTexture(doc.createTexture(`${name}-normal`).setMimeType('image/png').setImage(await at('nor_gl').resize(Math.min(n, 512)).png().toBuffer())); look.set(k, m); return m;
}

function put(name, lod, index, P, N, T, C, material) {
  const a = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buffer), id = lod ? `${name}_lod${lod}` : name;
  scene.addChild(doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(doc.createPrimitive().setIndices(a(index, 'SCALAR')).setAttribute('POSITION', a(P, 'VEC3')).setAttribute('NORMAL', a(N, 'VEC3')).setAttribute('TEXCOORD_0', a(T, 'VEC2')).setAttribute('COLOR_0', a(C, 'VEC4').setNormalized(true)).setMaterial(material)))); return id;
}

// coarse grass, blade by blade: a picture of a tuft thins away with distance, a blade does not. Along the blade the picture goes from root to tip, across it from green to straw.
const GREEN = [[26, 34, 14], [74, 88, 38]], STRAW = [[48, 40, 22], [158, 138, 84]], n = 32, dye = Buffer.alloc(n * n * 3);
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let j = 0; j < 3; j++) { const h = (y / (n - 1)) ** 0.8, k = x / (n - 1), mix = (a, b, t) => a + (b - a) * t; dye[(y * n + x) * 3 + j] = mix(mix(GREEN[0][j], GREEN[1][j], h), mix(STRAW[0][j], STRAW[1][j], h), k); }
const blade = doc.createMaterial('foliage').setRoughnessFactor(0.8).setMetallicFactor(0).setDoubleSided(true).setAlphaMode('MASK').setBaseColorTexture(doc.createTexture('foliage-c').setMimeType('image/png').setImage(await sharp(dye, { raw: { width: n, height: n, channels: 3 } }).png().toBuffer()));
for (const [name, high, wide, dry, many] of [['grass_a', 0.36, 0.36, 0.3, 46], ['grass_b', 0.52, 0.26, 0.6, 40], ['grass_c', 0.24, 0.42, 0.15, 52]]) {
  const blades = Array.from({ length: many }, () => { const a = r() * 6.3, d = Math.sqrt(r()) * wide; return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: high * (0.45 + 0.55 * r()), out: a + (r() - 0.5) * 2, bend: 0.25 + 0.75 * r(), w: 0.011 + 0.008 * r(), k: Math.min(0.97, Math.max(0.03, dry + (r() - 0.5) * 0.8)), own: r() }; });
  for (const [lod, [every, steps, fat]] of [[1, 3, 1], [1, 2, 1.25], [1, 2, 1.7]].entries()) {
    const P = [], N = [], T = [], C = [], I = [];
    blades.forEach((b, i) => {
      if (i % every) return; const ox = Math.cos(b.out), oz = Math.sin(b.out), from = P.length / 3;
      for (let s = 0; s <= steps; s++) for (const side of s < steps ? [-1, 1] : [0]) { const t = s / steps, w = b.w * fat * (1 - t * 0.55) * side, o = b.bend * b.h * t * t; P.push(b.x + ox * o - oz * w, b.h * t * (1 - 0.22 * b.bend * t) - 0.02, b.z + oz * o + ox * w); const v = [ox * 0.35, 1, oz * 0.35], q = Math.hypot(...v); N.push(...v.map((e) => e / q)); T.push(b.k, 0.03 + 0.94 * t); C.push(t ** 1.6 * 150, b.own * 255, 110 + 145 * t, 255); }
      for (let s = 0; s < steps; s++) { const a = from + s * 2; I.push(a, a + 1, a + 2); if (s < steps - 1) I.push(a + 1, a + 3, a + 2); }
    });
    put(name, lod, Uint32Array.from(I), Float32Array.from(P), Float32Array.from(N), Float32Array.from(T), Uint8Array.from(C), blade);
  }
}

for (const [name, [parts, levels]] of Object.entries(PIECES)) {
  const P = [], N = [], T = [], C = [], I = [];
  for (const [k, node, at = {}] of parts) {
    const n = (await scan(k)).getRoot().listNodes().find((q) => q.getName() === node); if (!n) throw new Error(`${name}: ${node} is not in the scan`);
    const p = n.getMesh().listPrimitives()[0], [pos, nor, uv] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((q) => p.getAttribute(q)), idx = p.getIndices().getArray(), from = P.length / 3, { s = 1, x = 0, z = 0, yaw = 0 } = at, c = Math.cos(yaw), d = Math.sin(yaw), v = [], own = r(), top = pos.getMax([])[1] * s;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v); const y = v[1] * s, h = Math.max(0, y / top); P.push((v[0] * c + v[2] * d) * s + x, y, (v[2] * c - v[0] * d) * s + z); nor.getElement(i, v); N.push(v[0] * c + v[2] * d, v[1], v[2] * c - v[0] * d); uv.getElement(i, v); T.push(v[0], v[1]);
      C.push(0, own, 0.55 + 0.45 * Math.min(1, h * 1.8), 1);
    }
    for (const i of idx) I.push(i + from);
  }
  const was = old.get(name), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  { // the old one's footprint, turned the same way, and no taller than it by much: what could be seen over stays so
    if (!was) throw new Error(`${name}: no woodland piece of that name`);
    const size = (b, i) => b.max[i] - b.min[i], turn = (size(was, 0) > size(was, 2)) !== (hi[0] - lo[0] > hi[2] - lo[2]), wide = Math.max(hi[0] - lo[0], hi[2] - lo[2]), s = Math.min(Math.max(size(was, 0), size(was, 2)) / wide, 1.15 * was.max[1] / Math.max(0.05, hi[1])), mid = [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2];
    for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [(P[i] - mid[0]) * s, P[i + 1] * s, (P[i + 2] - mid[2]) * s], [a, , c] = [N[i], 0, N[i + 2]]; [P[i], P[i + 1], P[i + 2]] = turn ? [z, y, -x] : [x, y, z]; if (turn) [N[i], N[i + 2]] = [c, -a]; }
    console.log(name.padEnd(14), `x${s.toFixed(2)}`, 'was', size(was, 0).toFixed(2), was.max[1].toFixed(2), size(was, 2).toFixed(2));
  }
  const pos = Float32Array.from(P), extra = new Float32Array(P.length / 3 * 5), all = Uint32Array.from(I); for (let i = 0; i < P.length / 3; i++) extra.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], T[i * 2], T[i * 2 + 1]], i * 5);
  for (const [lod, want] of levels.entries()) {
    const [thin] = S.simplifyWithAttributes(all, pos, 3, extra, 5, [0.15, 0.15, 0.15, 0.4, 0.4], null, Math.min(all.length, want * 3), 1, ['Prune']), [to, count] = S.compactMesh(thin);
    const take = (src, m, K) => { const out = new K(count * m); for (let i = 0; i < to.length; i++) if (to[i] !== 0xffffffff) for (let c = 0; c < m; c++) out[to[i] * m + c] = K === Uint8Array ? Math.round(src[i * m + c] * 255) : src[i * m + c]; return out; };
    const id = put(name, lod, thin, take(P, 3, Float32Array), take(N, 3, Float32Array), take(T, 2, Float32Array), take(C, 4, Uint8Array), await paint(parts[0][0])); if (thin.length / 3 > want * 1.6) console.warn(`  ${id}: ${thin.length / 3} triangles, wanted ${want}`);
  }
}
await io.write(RAW, doc); console.log(execFileSync(process.execPath, ['tools/optimize-glb.mjs', RAW, OUT, '--webp'], { encoding: 'utf8' }).trim()); rmSync(RAW);
