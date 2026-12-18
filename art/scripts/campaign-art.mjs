// Paints the campaign art: reads art/campaign/prompts.json and asks the Codex image tool for each missing original.
//   node art/scripts/campaign-art.mjs                 every entry without an original yet
//   node art/scripts/campaign-art.mjs world-map camp  only these (repaints them; the old original is kept as <id>.prev.png)
// With OPENAI_API_KEY set it calls the image API instead, paid per picture (IMAGE_MODEL picks the model). The key is only read from the environment.
// Originals land in art/campaign/source/<id>.png; art/scripts/campaign_assets.py turns them into the optimised web files.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ART_SET=outdoor paints art/outdoor/prompts.json instead (the outdoor backdrops), same tool and layout
const root = fileURLToPath(new URL(`../${process.env.ART_SET ?? 'campaign'}/`, import.meta.url));
const source = join(root, 'source');
mkdirSync(source, { recursive: true });
const { style = '', images } = JSON.parse(readFileSync(join(root, 'prompts.json'), 'utf8'));
const asked = process.argv.slice(2);
for (const id of asked) if (!images[id]) throw new Error(`Sin prompt: ${id}`);
const queue = asked.length ? asked : Object.keys(images).filter((id) => !existsSync(join(source, `${id}.png`)));

/** Keeps the original it replaces as <id>.prev.png. */
function room(id) {
  const to = join(source, `${id}.png`);
  if (existsSync(to)) renameSync(to, join(source, `${id}.prev.png`));
  return to;
}

const SIZES = { 'portrait 3:4': '1152x1536', 'landscape 3:2': '1536x1024', 'landscape 16:9': '1536x864', 'square 1:1': '1024x1024' };
async function paintByApi(id) {
  const spec = images[id], body = new FormData();
  if (!SIZES[spec.size]) { console.error(`FALLO ${id}: tamaño sin equivalencia ${spec.size}`); return false; }
  const prompt = [spec.refs ? `The attached image is a reference: ${spec.refNote ?? 'match its painting style and palette'}.` : '', spec.prompt, spec.style === false ? '' : style].filter(Boolean).join('\n\n');
  const fields = { model: process.env.IMAGE_MODEL ?? 'gpt-image-2.6-sunburst', prompt, size: SIZES[spec.size], quality: 'high', ...(spec.transparent ? { background: 'transparent' } : {}) };
  for (const [k, v] of Object.entries(fields)) body.append(k, v);
  for (const ref of spec.refs ?? []) body.append('image[]', new Blob([readFileSync(join(root, ref))], { type: 'image/png' }), basename(ref));
  const headers = { authorization: `Bearer ${process.env.OPENAI_API_KEY}` };
  try {
    const res = spec.refs
      ? await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers, body })
      : await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(fields) });
    const out = await res.json();
    if (!out.data?.[0]?.b64_json) throw new Error(`${res.status} ${out.error?.code ?? ''} ${out.error?.message ?? ''}`);
    writeFileSync(room(id), Buffer.from(out.data[0].b64_json, 'base64'));
    console.log(`ok ${id} ${JSON.stringify(out.usage ?? {})}`);
    return true;
  } catch (e) { console.error(`FALLO ${id}: ${e.message}`); return false; }
}

function paintByCodex(id) {
  const spec = images[id];
  const refs = (spec.refs ?? []).map((r) => join(root, r));
  const prompt = [
    'Use your built-in image generation tool exactly once, with the prompt below passed on faithfully. Do not run shell commands, do not edit files, do not call it a second time. Reply only "done".',
    refs.length ? `The attached image(s) are references: ${spec.refNote ?? 'match their painting style and palette'}.` : '',
    `Canvas: ${spec.size}. Highest resolution and quality available.${spec.transparent ? ' Transparent background with real alpha.' : ''}`,
    '', spec.prompt, '', spec.style === false ? '' : style,
  ].join('\n');
  return new Promise((done) => {
    let out = '';
    const args = ['exec', '--json', '--skip-git-repo-check', '-s', 'read-only', '-C', tmpdir(), '-m', process.env.CODEX_MODEL ?? 'gpt-6-luna', '-c', 'model_reasoning_effort="low"', ...refs.flatMap((r) => ['-i', r]), '-'];
    const p = spawn('codex', args, { shell: true, stdio: ['pipe', 'pipe', 'pipe'] });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.stdin.end(prompt);
    p.on('close', () => {
      const thread = /"thread_id":"([^"]+)"/.exec(out)?.[1];
      const dir = thread && join(homedir(), '.codex', 'generated_images', thread);
      const made = dir && existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.png')).sort((a, b) => statSync(join(dir, b)).mtimeMs - statSync(join(dir, a)).mtimeMs) : [];
      if (!made.length) { console.error(`FALLO ${id}: ${out.slice(-400)}`); return done(false); }
      copyFileSync(join(dir, made[0]), room(id));
      console.log(`ok ${id}`);
      done(true);
    });
  });
}

const paint = process.env.OPENAI_API_KEY ? paintByApi : paintByCodex;
let failed = 0;
await Promise.all(Array.from({ length: 5 }, async () => { for (let id; (id = queue.shift()); ) if (!(await paint(id))) failed++; }));
process.exit(failed ? 1 : 0);
