// Front/left/back/right views → textured 3D mesh with Tripo v2.5 multiview on fal (tripo3d/tripo/v2.5/multiview-to-3d,
// about $0.3-0.4 per run with HD texture, billed to the account behind FAL_KEY).
//   node art/scripts/tripo-multi.mjs <out.glb> <front.png> <left.png> <back.png> <right.png> [--seed N]
//   A view given as - is left out (a figure whose two sides differ has no mirrored profile).
//   node art/scripts/tripo-multi.mjs <out.glb> <image.png>      (one view: tripo3d/tripo/v2.5/image-to-3d, for props)
// FAL_KEY comes from the environment or the git-ignored .env at the repo root. Raw mesh: rig it with hero_tripo.py.
import { fal } from '@fal-ai/client';
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (!process.env.FAL_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
if (!process.env.FAL_KEY) throw new Error('FAL_KEY is not set (environment or .env at the repo root)');

const { positionals: [outArg, ...views], values } = parseArgs({ allowPositionals: true, options: { seed: { type: 'string' } } });
if (!outArg || ![1, 4].includes(views.length)) throw new Error('usage: node art/scripts/tripo-multi.mjs <out.glb> <front.png> [<left.png> <back.png> <right.png>] [--seed N]');

const urls = await Promise.all(views.map(async (v) => v === '-' ? undefined : fal.storage.upload(new Blob([await readFile(v)], { type: v.endsWith('.jpg') ? 'image/jpeg' : 'image/png' }))));
const [front, left, back, right] = urls;
const result = await fal.subscribe(urls.length === 1 ? 'tripo3d/tripo/v2.5/image-to-3d' : 'tripo3d/tripo/v2.5/multiview-to-3d', {
  input: { ...(urls.length === 1 ? { image_url: front } : { front_image_url: front, left_image_url: left, back_image_url: back, right_image_url: right }), texture: 'HD',
           texture_alignment: 'original_image', ...(values.seed ? { seed: Number(values.seed) } : {}) },
  logs: true,
  onEnqueue: (id) => console.log(`queued ${id} (if this dies, fetch the result by this id; submitting again bills again)`),
});
const mesh = result.data.model_mesh ?? result.data.base_model;
if (!mesh?.url?.startsWith('https://')) throw new Error(`unexpected response: ${JSON.stringify(result.data)}`);
const res = await fetch(mesh.url);
if (!res.ok) throw new Error(`mesh download failed: HTTP ${res.status} (request ${result.requestId})`);
const out = resolve(outArg);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, Buffer.from(await res.arrayBuffer()));
console.log(`${out} (${mesh.file_size ?? '?'} bytes, request ${result.requestId})`);
