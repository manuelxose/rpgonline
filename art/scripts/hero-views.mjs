// Approved campaign painting → full-body front, then side and back views (OpenAI image edits), as input for trellis-multi.mjs.
//   node art/scripts/hero-views.mjs <eldric|maelis>   → docs/art/<hero>/<hero>-{front,side,back}.png
// OPENAI_API_KEY comes from the environment or from the .env file named by OPENAI_ENV_FILE (default: the repo's git-ignored .env). Each view bills one image.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const envFile = process.env.OPENAI_ENV_FILE ?? root + '.env';
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set (environment, or OPENAI_ENV_FILE)');

const STYLE = 'Realistic adult human proportions (about 7.5 heads tall), grounded dark-fantasy realism, painterly like the reference, NOT chibi, NOT toy-like. Relaxed A-pose with arms slightly away from the body so the silhouette is readable, head to feet fully visible with margin. Plain flat neutral mid-grey background, soft even studio light, no scenery, no text.';
const HEROES = {
  eldric: `Eldric, the elderly ember sage: long wild silver-grey hair and a long full white-grey beard, weathered stern face, deep midnight-navy long robes and wide-sleeved over-robe with faded gold leaf embroidery along the hems and sleeves, a worn leather belt with a small pouch, a thick leather-bound spellbook with a gold emblem hanging closed from the belt, and a tall gnarled wooden staff in his right hand topped with a small glowing lantern. Standing upright, the robe falling to the ground over his boots.`,
  maelis: `Maelis, the dawn keeper healer: a young woman with wavy light-brown hair under a cream hood-veil with a gold laurel circlet, weathered cream-white long robes with gold embroidered trims and a golden sun emblem on the chest, a gold brooch on the shoulder, a bandaged right hand and forearm, a brown leather belt with pouches and a small satchel, a flanged steel-and-gold war mace held in her right hand, and a round wooden-and-gold shield embossed with a radiant sun strapped to her left forearm. No staff. Standing upright, the robe falling to her boots.`,
};
const name = process.argv[2];
if (!HEROES[name]) throw new Error('usage: node art/scripts/hero-views.mjs <' + Object.keys(HEROES).join('|') + '>');
const dir = `${root}docs/art/${name}/`; mkdirSync(dir, { recursive: true });

async function edit(prompt, refPath, outPath) {
  const body = new FormData();
  for (const [k, v] of Object.entries({ model: 'gpt-image-2.6-sunburst', prompt, size: '1152x1536', quality: 'high' })) body.append(k, v);
  body.append('image[]', new Blob([readFileSync(refPath)], { type: 'image/png' }), refPath.split('/').pop());
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body });
  const out = await res.json();
  if (!out.data?.[0]?.b64_json) throw new Error(`${outPath}: ${res.status} ${out.error?.message}`);
  writeFileSync(outPath, Buffer.from(out.data[0].b64_json, 'base64'));
  console.log('ok', outPath);
}

const front = `${dir}${name}-front.png`;
if (!existsSync(front)) await edit(`The attached image is the approved painting of ${HEROES[name]} Paint the FULL BODY, standing, as a character reference for 3D modelling: the exact same person and costume as the painting. ${STYLE} Strict front view.`, `${root}art/campaign/source/who-${name}.png`, front);
const base = `The attached image is the approved full-body character reference. Paint the SAME character, same costume, same proportions, same height and scale, same A-pose, same plain flat mid-grey background and soft even studio light, same painterly dark-fantasy realism, for a 3D modelling turnaround. Keep the held weapon (staff, or mace) and the shield, if any, fully visible and unbroken.`;
await edit(`${base} Strict BACK view, seen from directly behind: the back of the hair, hood or robe and its embroidery, the back of the belt, the held weapon in the hand and the shield on the arm, if any.`, front, `${dir}${name}-back.png`);
await edit(`${base} Strict side PROFILE view facing LEFT of the image, exactly 90 degrees: face in profile, the held weapon in front of the body and the shield on the arm, if any, robe drape and hair in profile, both feet flat.`, front, `${dir}${name}-side.png`);
