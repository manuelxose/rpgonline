// Packs the woodland's ground layers (art/scripts/woodland_ground.py, PNG masters in art/blender/caravana/ground) into the KTX2
// texture arrays the game loads: colour + height (ETC1S), normal + roughness + occlusion (UASTC) at 1024 and 512.
//   node art/scripts/woodland_pack.mjs            needs KTX-Software (KTX_SOFTWARE dir, default ~/.local/KTX-Software) and sharp
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const LAYERS = ['mud_wet', 'dirt_road', 'grass', 'moss', 'leaf_litter', 'pebbles', 'rock', 'clawed_soil']; // the order of LAYERS in woodland/land.ts
const from = 'art/blender/caravana/ground', to = 'apps/web/public/assets/textures/woodland';
const missing = LAYERS.flatMap((l) => ['c', 'n'].map((t) => `${from}/${l}_${t}.png`)).filter((f) => !existsSync(f));
if (missing.length) { console.error('missing masters:', missing.join(', ')); process.exit(1); }
const bin = join(process.env.KTX_SOFTWARE || join(homedir(), '.local/KTX-Software'), 'bin'), tmp = mkdtempSync(join(tmpdir(), 'ground-'));
const ktx = (out, format, encode, files) => {
  execFileSync(join(bin, 'ktx'), ['create', '--format', format, '--assign-tf', format.endsWith('SRGB') ? 'srgb' : 'linear', '--layers', String(files.length), '--generate-mipmap', ...encode, '--threads', '3', ...files, `${to}/${out}`], { env: { ...process.env, PATH: `${bin};${process.env.PATH}` }, stdio: 'inherit' });
  console.log(out, (statSync(`${to}/${out}`).size / 1e6).toFixed(1), 'MB');
};
mkdirSync(to, { recursive: true });
try {
  const uastc = ['--encode', 'uastc', '--uastc-quality', '1', '--uastc-rdo', '--uastc-rdo-l', '1.5', '--zstd', '19'];
  ktx('colour.ktx2', 'R8G8B8A8_SRGB', ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '230'], LAYERS.map((l) => `${from}/${l}_c.png`));
  ktx('detail.ktx2', 'R8G8B8A8_UNORM', uastc, LAYERS.map((l) => `${from}/${l}_n.png`));
  const half = await Promise.all(LAYERS.map(async (l) => { const f = join(tmp, `${l}.png`); await sharp(`${from}/${l}_n.png`).resize(512).png().toFile(f); return f; }));
  ktx('detail_512.ktx2', 'R8G8B8A8_UNORM', uastc, half);
} finally { rmSync(tmp, { recursive: true, force: true }); }
