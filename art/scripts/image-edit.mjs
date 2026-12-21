// One OpenAI image edit (one paid image): node art/scripts/image-edit.mjs <out.png> <prompt.txt> <ref.png>...
// OPENAI_API_KEY from the environment or the .env named by OPENAI_ENV_FILE. An existing out file is kept.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = process.env.OPENAI_ENV_FILE ?? fileURLToPath(new URL('../../.env', import.meta.url));
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set');
const [out, promptFile, ...refs] = process.argv.slice(2);
if (!out || !promptFile || !refs.length) throw new Error('usage: node art/scripts/image-edit.mjs <out.png> <prompt.txt> <ref.png>...');
if (!existsSync(out)) {
  const body = new FormData();
  for (const [k, v] of Object.entries({ model: 'gpt-image-2.6-sunburst', prompt: readFileSync(promptFile, 'utf8'), size: '1536x1024', quality: 'high' })) body.append(k, v);
  for (const r of refs) body.append('image[]', new Blob([readFileSync(r)], { type: 'image/png' }), r.split(/[\\/]/).pop());
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body });
  const j = await res.json();
  if (!j.data?.[0]?.b64_json) { console.error('FALLO', out, res.status, j.error?.message); process.exit(1); }
  writeFileSync(out, Buffer.from(j.data[0].b64_json, 'base64'));
}
console.log('ok', out);
