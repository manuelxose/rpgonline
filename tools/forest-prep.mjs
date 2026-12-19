// Trellis tree/bush mesh → game-ready GLB: drops the ground slab Trellis fuses to the base, stands the plant on y=0 at the origin,
// scales it to a height in game units, simplifies it, shrinks the texture and compresses it (tools/optimize-glb.mjs --webp).
//   node tools/forest-prep.mjs <in.glb> <out.glb> <height> [tris=3500] [cut=0.07]
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [input, output, heightArg, trisArg = '3500', cutArg = '0.07'] = process.argv.slice(2);
if (!input || !output || !heightArg) throw new Error('usage: node tools/forest-prep.mjs <in.glb> <out.glb> <height> [tris] [cut]');
const height = Number(heightArg), tris = Number(trisArg), cut = Number(cutArg);

await MeshoptSimplifier.ready;
const io = new NodeIO();
const doc = await io.read(input);
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION'), idx = prim.getIndices();
const a = [0, 0, 0];
const ys = new Float32Array(pos.getCount());
let lo = Infinity, hi = -Infinity;
for (let i = 0; i < ys.length; i++) { pos.getElement(i, a); ys[i] = a[1]; lo = Math.min(lo, a[1]); hi = Math.max(hi, a[1]); }
const H = hi - lo, ground = lo + cut * H;
// keep a triangle only if its centroid stands above the ground slab
const src = idx.getArray(), keep = [];
for (let t = 0; t < src.length; t += 3) if ((ys[src[t]] + ys[src[t + 1]] + ys[src[t + 2]]) / 3 > ground) keep.push(src[t], src[t + 1], src[t + 2]);
idx.setArray(new (src.constructor)(keep));
await doc.transform(prune());

// stand it on y=0, centred on the trunk (bbox centre of the lowest quarter), scaled to `height`
let minY = Infinity, maxY = -Infinity;
for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, a); minY = Math.min(minY, a[1]); maxY = Math.max(maxY, a[1]); }
const base = minY + (maxY - minY) * 0.25;
let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, a); if (a[1] < base) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[2]); z1 = Math.max(z1, a[2]); } }
const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = height / (maxY - minY);
for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, a); pos.setElement(i, [(a[0] - cx) * k, (a[1] - minY) * k, (a[2] - cz) * k]); }

await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, tris / (prim.getIndices().getCount() / 3)), error: 0.5 }), prune());
const tmp = join(tmpdir(), `forest-prep-${process.pid}.glb`), tmp2 = tmp.replace('.glb', '-s.glb');
await io.write(tmp, doc);
const node = process.execPath, run = (...c) => execFileSync(node, c, { stdio: ['ignore', 'pipe', 'inherit'] });
run(resolve('node_modules/@gltf-transform/cli/bin/cli.js'), 'resize', tmp, tmp2, '--width', '512', '--height', '512');
run(resolve('tools/optimize-glb.mjs'), tmp2, resolve(output), '--webp');
console.log(`${output}: ${(prim.getIndices().getCount() / 3) | 0} tris, ${height} high`);
