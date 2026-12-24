// The people of Saradyn, last stage: KTX2 textures and meshopt for a GLB of folk_rig.py.
//   node art/scripts/folk_pack.mjs <raw.glb> <out.glb> [--color N] [--normal N] [--orm N]
// Same encoders as tools/optimize-glb.mjs (KTX-Software in ~/.local) and then tools/compress-character.mjs, as every character.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { KHRTextureBasisu } from '@gltf-transform/extensions';

const [raw, out] = process.argv.slice(2).filter((a, i, l) => !a.startsWith('--') && !l[i - 1]?.startsWith('--')).map((p) => resolve(p));
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const root = resolve(import.meta.dirname, '../..'), env = { ...process.env, PATH: `${join(process.env.KTX_SOFTWARE || join(homedir(), '.local/KTX-Software'), 'bin')};${process.env.PATH}` };
const node = (...a) => { try { return String(execFileSync(process.execPath, a, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })); } catch (e) { console.error(a.slice(0, 3).join(' '), String(e.stdout), String(e.stderr)); process.exit(1); } };
const cli = (...a) => node(join(root, 'node_modules/@gltf-transform/cli/bin/cli.js'), ...a), tmp = (n) => join(tmpdir(), `folk-${process.pid}-${n}.glb`);

const io = new NodeIO().registerExtensions([KHRTextureBasisu]), doc = await io.read(raw); // names, so each map can be resized on its own
for (const m of doc.getRoot().listMaterials()) { m.getBaseColorTexture()?.setName('color'); m.getMetallicRoughnessTexture()?.setName('orm'); m.getNormalTexture()?.setName('normal'); }
await io.write(tmp(0), doc);
let n = 0;
for (const [k, d] of [['color', 2048], ['orm', 1024], ['normal', 1024]]) { const s = String(opt(k, d)); cli('resize', tmp(n), tmp(n + 1), '--pattern', k, '--width', s, '--height', s); n++; }
{ // the CLI leaves RDO out for normal maps, and here it is a fifth of the file
  const d = await io.read(tmp(n)), t = d.getRoot().listTextures().find((x) => x.getName() === 'normal'), png = tmp(n) + '.png', ktx = tmp(n) + '.ktx2';
  writeFileSync(png, t.getImage()); execFileSync('toktx', ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', opt('lambda', '2'), '--zcmp', '18', '--genmipmap', '--assign_oetf', 'linear', ktx, png], { env });
  t.setImage(readFileSync(ktx)).setMimeType('image/ktx2'); d.createExtension(KHRTextureBasisu).setRequired(true); rmSync(png); rmSync(ktx); await io.write(tmp(++n), d);
}
cli('etc1s', tmp(n), tmp(n + 1), '--slots', '{baseColorTexture,emissiveTexture,metallicRoughnessTexture}', '--quality', opt('quality', '180')); n++;
console.log(node(join(root, 'tools/compress-character.mjs'), tmp(n), out).trim());
for (let i = 0; i <= n; i++) rmSync(tmp(i));
const kb = (b) => Math.round(b / 1024) + ' KB', made = await new NodeIO().registerExtensions((await import('@gltf-transform/extensions')).ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': (await import('meshoptimizer')).MeshoptDecoder }).read(out);
if (made.getRoot().listTextures().some((t) => t.getMimeType() !== 'image/ktx2')) { console.error('a texture was not converted'); process.exit(1); }
console.log(kb(statSync(out).size), made.getRoot().listTextures().map((t) => `${t.getName()} ${t.getSize()} ${kb(t.getImage().byteLength)}`).join(' · '), '·', made.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0), 'triangles');
