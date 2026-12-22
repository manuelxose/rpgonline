// Light versions of the forest kit for undergrowth planted by the hundred: node tools/forest-lod.mjs fern:1000 bush_a:1300 …
// Leaves are loose shells, so the ordinary simplifier keeps their borders and stops early; the sloppy one merges them.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const dir = 'apps/web/public/assets/models/environment/forest';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const arg of process.argv.slice(2)) {
  const [name, tris] = arg.split(':'), doc = await io.read(`${dir}/${name}.glb`);
  await doc.transform(dequantize(), weld());
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const idx = Uint32Array.from(p.getIndices().getArray()), pos = Float32Array.from(p.getAttribute('POSITION').getArray());
    const [out, error] = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, +tris * 3, 1);
    p.getIndices().setArray(out);
    console.log(name, idx.length / 3, '->', out.length / 3, 'error', error.toFixed(3));
  }
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${dir}/${name}_lo.glb`, doc);
}
