// Image → 3D mesh with fal's Trellis (fal-ai/trellis, about $0.02 per run, billed to the fal account behind FAL_KEY).
//   node art/scripts/trellis.mjs <image path or URL> [out.glb] [--seed N] [--texture 512|1024|2048]
// FAL_KEY comes from the environment or from the repo's git-ignored .env file. It is never printed.
// The mesh is a raw reference blockout. It is not a finished character: those follow the gates in .agents/skills/ashes-art-pipeline.
import { fal } from '@fal-ai/client';
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { basename, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (!process.env.FAL_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
if (!process.env.FAL_KEY) throw new Error('FAL_KEY is not set (environment or .env at the repo root)');

const { positionals, values } = parseArgs({ allowPositionals: true, options: { seed: { type: 'string' }, texture: { type: 'string', default: '1024' } } });
const [source, outArg] = positionals;
if (!source) throw new Error('usage: node art/scripts/trellis.mjs <image path or URL> [out.glb] [--seed N] [--texture 512|1024|2048]');
if (!['512', '1024', '2048'].includes(values.texture)) throw new Error('--texture must be 512, 1024 or 2048');

// fal only reads URLs, so a local image goes to fal storage first
const imageUrl = /^https?:\/\//.test(source)
  ? source
  : await fal.storage.upload(new Blob([await readFile(source)], { type: extname(source).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg' }));
const out = resolve(outArg ?? `test-results/trellis/${basename(source).replace(/\.[^.]+$/, '')}.glb`);

const input = { image_url: imageUrl, texture_size: Number(values.texture), ...(values.seed ? { seed: Number(values.seed) } : {}) };
const result = await fal.subscribe('fal-ai/trellis', {
  input,
  logs: true,
  onEnqueue: (id) => console.log(`queued ${id} (if this dies, fetch the result by this id; submitting again bills again)`),
  onQueueUpdate: (u) => u.status === 'IN_PROGRESS' && u.logs?.forEach((l) => console.log(l.message)),
});

const mesh = result.data.model_mesh;
if (!mesh?.url?.startsWith('https://')) throw new Error(`unexpected Trellis response: ${JSON.stringify(result.data)}`);
const res = await fetch(mesh.url);
if (!res.ok) throw new Error(`mesh download failed: HTTP ${res.status} (request ${result.requestId})`);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, Buffer.from(await res.arrayBuffer()));
console.log(`${out} (${mesh.file_size} bytes, request ${result.requestId})`, result.data.timings ?? '');
