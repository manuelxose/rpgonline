// Several views of one character → 3D mesh with fal's Trellis multi (fal-ai/trellis/multi, billed to the account behind FAL_KEY).
//   node art/scripts/trellis-multi.mjs <out.glb> <front.png> <side.png> <back.png> [--seed N] [--texture 512|1024|2048]
// FAL_KEY comes from the environment or the git-ignored .env at the repo root. Same caveats as trellis.mjs: raw reference mesh, not a finished character.
import { fal } from '@fal-ai/client';
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (!process.env.FAL_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
if (!process.env.FAL_KEY) throw new Error('FAL_KEY is not set (environment or .env at the repo root)');

const { positionals: [outArg, ...views], values } = parseArgs({ allowPositionals: true, options: { seed: { type: 'string' }, texture: { type: 'string', default: '1024' } } });
if (!outArg || views.length < 2) throw new Error('usage: node art/scripts/trellis-multi.mjs <out.glb> <view1.png> <view2.png> ... [--seed N] [--texture 512|1024|2048]');

const image_urls = await Promise.all(views.map(async (v) => fal.storage.upload(new Blob([await readFile(v)], { type: 'image/png' }))));
const result = await fal.subscribe('fal-ai/trellis/multi', {
  input: { image_urls, texture_size: Number(values.texture), ...(values.seed ? { seed: Number(values.seed) } : {}) },
  logs: true,
  onEnqueue: (id) => console.log(`queued ${id} (if this dies, fetch the result by this id; submitting again bills again)`),
});
const mesh = result.data.model_mesh;
if (!mesh?.url?.startsWith('https://')) throw new Error(`unexpected response: ${JSON.stringify(result.data)}`);
const res = await fetch(mesh.url);
if (!res.ok) throw new Error(`mesh download failed: HTTP ${res.status} (request ${result.requestId})`);
const out = resolve(outArg);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, Buffer.from(await res.arrayBuffer()));
console.log(`${out} (${mesh.file_size} bytes, request ${result.requestId})`, result.data.timings ?? '');
