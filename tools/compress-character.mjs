// Browser copy of a character GLB: EXT_meshopt_compression, with positions kept in float metres.
// character.ts and loadout.ts read heights and bounding boxes straight from the geometry; quantized skinned positions
// would move that scale into the bind matrices. Normals, colours and weights are quantized; animation is resampled.
//   node tools/compress-character.mjs <in.glb> [out.glb]           default out = in
//   node tools/compress-character.mjs --decode <in.glb> <out.glb>   plain float GLB, for validate_assets.py
import { NodeIO, VertexLayout } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, dequantize, prune, quantize, reorder, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

const args = process.argv.slice(2);
const decode = args.includes('--decode');
const [input, output = input] = args.filter((a) => !a.startsWith('--'));
if (!input) { console.error('uso: node tools/compress-character.mjs [--decode] <in.glb> [out.glb]'); process.exit(2); }

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);
const nodes = (d) => d.getRoot().listNodes().map((n) => n.getName()).join();
const before = nodes(doc);

if (decode) {
  await doc.transform(dequantize());
  for (const sampler of doc.getRoot().listAnimations().flatMap((a) => a.listSamplers())) {
    const out = sampler.getOutput(); // rotations come back as normalized int16 from meshopt's quaternion filter
    if (!out.getNormalized()) continue;
    const size = out.getElementSize(), floats = new Float32Array(out.getCount() * size), el = [];
    for (let i = 0; i < out.getCount(); i++) floats.set(out.getElement(i, el), i * size);
    out.setArray(floats).setNormalized(false);
  }
  for (const ext of doc.getRoot().listExtensionsUsed()) ext.dispose();
  io.setVertexLayout(VertexLayout.SEPARATE);
} else {
  await doc.transform(dedup(), prune({ keepLeaves: true }), resample(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    quantize({ pattern: /^(NORMAL|COLOR_\d|WEIGHTS_\d|JOINTS_\d)$/ }));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
}
if (nodes(doc) !== before) { console.error(`${input}: node hierarchy changed`); process.exit(1); } // rig sockets are looked up by name
const size = statSync(input).size;
await io.write(output, doc);
console.log(`${output}: ${size} -> ${statSync(output).size} bytes (${decode ? 'decoded' : 'meshopt'})`);
