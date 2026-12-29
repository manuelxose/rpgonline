// A figure of the game as bare stone, standing as its rig holds it at rest: node art/scripts/restos/stone.mjs <figure> <triangles> <out.bin>
// out: vertex count, index count (u32), positions and normals (f32 x3), indices (u32); feet at 0, one unit tall, facing +z.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import { writeFileSync } from 'node:fs';
const [id, tris, out] = process.argv.slice(2); await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(`apps/web/public/assets/models/characters/${id}.glb`);
const mul = (a, b) => { const r = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) r[c * 4 + i] += a[k * 4 + i] * b[c * 4 + k]; return r; };
const P = [], I = [];
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(), skin = node.getSkin(); if (!mesh || /LOD[1-9]/.test(node.getName())) continue;
  const bones = skin?.listJoints().map((j, i) => mul(j.getWorldMatrix(), skin.getInverseBindMatrices().getElement(i, [])));
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), at = P.length / 3, v = [], j = [], w = [];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v); const M = Array(16).fill(0);
      if (bones) { J.getElement(i, j); W.getElement(i, w); const sum = w.reduce((a, b) => a + b, 0) || 1; for (let k = 0; k < 4; k++) if (w[k]) bones[j[k]].forEach((x, e) => { M[e] += x * w[k] / sum; }); } else node.getWorldMatrix().forEach((x, e) => { M[e] = x; });
      for (let r = 0; r < 3; r++) P.push(M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2] + M[12 + r]);
    }
    const ix = p.getIndices(); for (let i = 0; i < (ix?.getCount() ?? pos.getCount()); i++) I.push(at + (ix ? ix.getScalar(i) : i));
  }
}
let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
// corners in one place are one: seams of the texture do not matter to stone
const key = new Map(), Q = [], weld = new Uint32Array(P.length / 3), h = hi[1] - lo[1];
for (let i = 0; i < P.length / 3; i++) { const q = [P[i * 3], P[i * 3 + 1] - lo[1], P[i * 3 + 2]].map((x) => x / h), k = q.map((x) => Math.round(x * 5e3)).join(); if (!key.has(k)) { key.set(k, Q.length / 3); Q.push(...q); } weld[i] = key.get(k); }
let ix = Uint32Array.from(I, (i) => weld[i]), pos = Float32Array.from(Q); const [small, err] = MeshoptSimplifier.simplify(ix, pos, 3, Math.min(+tris * 3, ix.length), 0.02, []); ix = small;
const N = new Float32Array(pos.length); for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const e of [a, b, c]) for (let k = 0; k < 3; k++) N[e + k] += n[k]; }
writeFileSync(out, Buffer.concat([Buffer.from(Uint32Array.of(pos.length / 3, ix.length).buffer), Buffer.from(pos.buffer), Buffer.from(N.buffer), Buffer.from(ix.buffer, ix.byteOffset, ix.byteLength)]));
console.log(id, 'box', lo.map((x) => x.toFixed(2)), hi.map((x) => x.toFixed(2)), 'triangles', I.length / 3, '->', ix.length / 3, 'error', err.toFixed(4));
