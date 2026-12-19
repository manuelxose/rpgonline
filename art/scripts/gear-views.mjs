// Class gear the game attaches to WeaponR/WeaponL, painted in the hero's style as a lone object, for Tripo image-to-3D.
//   node art/scripts/gear-views.mjs <hero> <piece> "<description>"   → docs/art/<hero>/title/gear-<piece>.png
// Reference: docs/art/<hero>/title/<hero>-front.png. OPENAI_API_KEY from the environment or the .env named by OPENAI_ENV_FILE.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const envFile = process.env.OPENAI_ENV_FILE ?? root + '.env';
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set (environment, or OPENAI_ENV_FILE)');
const [hero, piece, look] = process.argv.slice(2);
if (!look) throw new Error('usage: node art/scripts/gear-views.mjs <hero> <piece> "<description>"');
const ref = `${root}docs/art/${hero}/title/${hero}-front.png`, out = `${root}docs/art/${hero}/title/gear-${piece}.png`;
const body = new FormData();
for (const [k, v] of Object.entries({ model: 'gpt-image-2.6-sunburst', size: '1024x1024', quality: 'high',
  prompt: `Using the reference character only for style, materials and colours (white enamel, polished gold filigree, sun motifs), paint ONE object alone: ${look} Realistic heroic high-fantasy prop for a 3D model, whole object visible with margin, three-quarter view, plain flat neutral mid-grey background, bright even studio light, no hands, no character, no text.` })) body.append(k, v);
body.append('image[]', new Blob([readFileSync(ref)], { type: 'image/png' }), 'ref.png');
const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body });
const j = await res.json();
if (!j.data?.[0]?.b64_json) throw new Error(`${res.status} ${j.error?.message}`);
writeFileSync(out, Buffer.from(j.data[0].b64_json, 'base64')); console.log('ok', out);
