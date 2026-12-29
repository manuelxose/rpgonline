// Thins out the triangles of a model whose surface, light and colour would not show it: node slim.mjs <file.glb> <furthest a surface may move, in cells>
import { NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier as S } from 'meshoptimizer';

const [file, far] = [process.argv[2], Number(process.argv[3])], io = new NodeIO(), doc = await io.read(file); await S.ready;
let before = 0, after = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const at = p.getAttribute('POSITION').getArray(), n = at.length / 3, index = Uint32Array.from(p.getIndices().getArray()); before += index.length;
  if (index.length < 3000) { after += index.length; continue; }
  // normals, colours, light and the picture's place count as distance: a crease or a shadow keeps its points
  const list = [['NORMAL', 3, 0.35], ['COLOR_0', 4, 0.9], ['_GLOW', 4, 0.6], ['_FOLD', 3, 1]].map(([k, size, w]) => ({ a: p.getAttribute(k), size, w })).filter((q) => q.a), size = list.reduce((s, q) => s + q.size, 0), extra = new Float32Array(n * size), weights = list.flatMap((q) => Array(q.size).fill(q.w));
  let from = 0; for (const { a, size: k } of list) { const v = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { a.getElement(i, v); for (let c = 0; c < k; c++) extra[i * size + from + c] = v[c]; } from += k; }
  const scale = S.getScale(at, 3), [thin] = S.simplifyWithAttributes(index, at, 3, extra, size, weights, null, 3 * Math.floor(index.length / 3 * 0.3), far / scale, []);
  after += thin.length; const [to, count] = S.compactMesh(thin); p.getIndices().setArray(thin);
  for (const k of p.listSemantics()) { const a = p.getAttribute(k), src = a.getArray(), m = a.getElementSize(), out = new src.constructor(count * m); for (let i = 0; i < n; i++) if (to[i] !== 0xffffffff) for (let c = 0; c < m; c++) out[to[i] * m + c] = src[i * m + c]; a.setArray(out); }
}
// what the eye cannot tell apart is written alike, which packs far better: a five-hundredth of a picture, a sixty-fourth of a tone
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) for (const [k, q] of [['TEXCOORD_0', 1 / 512], ['COLOR_0', 4], ['_GLOW', 4]]) { const a = p.getAttribute(k)?.getArray(); if (a) for (let i = 0; i < a.length; i++) a[i] = Math.min(k === 'TEXCOORD_0' ? Infinity : 255, Math.round(a[i] / q) * q); }
await io.write(file, doc); console.log(`${before / 3} -> ${after / 3} triangles`);
