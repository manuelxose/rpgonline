// Browser-ready GLB from a Blender export: KTX2 textures + meshopt geometry, hierarchy (LOD0/LOD1) kept, never simplified.
//   node tools/optimize-glb.mjs <in.glb> [out.glb]          default out = in (the Blender export is regenerable)
//   node tools/optimize-glb.mjs <in.glb> [out.glb] --webp   WebP textures instead of KTX2 (smaller download, more VRAM)
//   --normal-size=N   max normal-map size (default 512: ~150 px per cell on screen, so 1024 over 3 cells is wasted)
// KTX2 needs KTX-Software's `ktx` (KTX_SOFTWARE dir, default ~/.local/KTX-Software). Also copies three's Basis transcoder
// to apps/web/public/assets/libs/basis, which KTX2Loader fetches at run time.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const webp = args.includes('--webp');
const normalSize = String(args.find((a) => a.startsWith('--normal-size='))?.split('=')[1] ?? 512);
const [input, output = input] = args.filter((a) => !a.startsWith('--')).map((p) => resolve(p));
if (!input || !existsSync(input)) { console.error('uso: node tools/optimize-glb.mjs <in.glb> [out.glb] [--webp]'); process.exit(2); }

const ktxDir = join(process.env.KTX_SOFTWARE || join(homedir(), '.local/KTX-Software'), 'bin');
const env = { ...process.env, PATH: `${ktxDir};${process.env.PATH}` };
const cli = resolve('node_modules/@gltf-transform/cli/bin/cli.js');
const run = (...a) => {
  try { execFileSync(process.execPath, [cli, ...a], { env, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { console.error(`gltf-transform ${a[0]} failed:`, String(e.stdout), String(e.stderr)); process.exit(1); } // the CLI reports errors on stdout
};

const tmp = (n) => join(tmpdir(), `optimize-glb-${process.pid}-${n}.glb`);
const keep = ['--simplify', 'false', '--flatten', 'false', '--join', 'false', '--instance', 'false', '--palette', 'false', '--prune-attributes', 'false', /* a kit without textures still needs its UVs */ ...(args.includes('--keep-leaves') ? ['--prune', 'false'] : [])]; // empty nodes that mean something (art/scripts/dice.py)
const before = statSync(input).size;
if (webp) {
  run('optimize', input, tmp(1), '--compress', 'meshopt', '--texture-compress', 'webp', ...keep);
} else {
  if (!existsSync(join(ktxDir, 'ktx.exe')) && !existsSync(join(ktxDir, 'ktx'))) { console.error(`ktx not found in ${ktxDir}: install KTX-Software or pass --webp`); process.exit(1); }
  // ktx only encodes PNG/JPEG (others are skipped silently), so Blender's WebP goes through PNG first.
  run('png', input, tmp(3), '--formats', '*');
  run('resize', tmp(3), tmp(4), '--pattern', '*normal*', '--width', normalSize, '--height', normalSize);
  // Normals need UASTC (ETC1S blocks show as facets); colour, AO and roughness survive ETC1S at a fifth of the size.
  run('uastc', tmp(4), tmp(0), '--slots', 'normalTexture', '--level', '2', '--rdo', '--zstd', '18');
  run('etc1s', tmp(0), tmp(2), '--slots', '{baseColorTexture,emissiveTexture,occlusionTexture,metallicRoughnessTexture}', '--quality', '200');
  run('optimize', tmp(2), tmp(1), '--compress', 'meshopt', '--texture-compress', 'false', ...keep);
  for (const n of [0, 2, 3, 4]) rmSync(tmp(n));
}
const glb = readFileSync(tmp(1)), json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
const stray = (json.images ?? []).filter((im) => im.mimeType !== (webp ? 'image/webp' : 'image/ktx2'));
if (stray.length) { rmSync(tmp(1)); console.error(`not converted: ${stray.map((im) => im.name || im.mimeType).join(', ')}`); process.exit(1); }
renameSync(tmp(1), output);
const basis = resolve('apps/web/public/assets/libs/basis');
mkdirSync(basis, { recursive: true });
for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) copyFileSync(resolve('node_modules/three/examples/jsm/libs/basis', f), join(basis, f));
console.log(`${output}: ${before} -> ${statSync(output).size} bytes (${webp ? 'webp' : 'ktx2'} + meshopt)`);
