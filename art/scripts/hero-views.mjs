// Title painting + hero portrait → full-body turnaround (front, left, back, right) with OpenAI image edits, as input for tripo-multi.mjs.
//   node art/scripts/hero-views.mjs <kael|sylra|eldric|maelis>   → docs/art/<hero>/title/<hero>-{front,left,back,right}.png
// References: apps/web/public/art/hero-<n>.webp (face, front) and docs/art/<hero>/title/painting-crop.png (cut from art/citadel.webp: colours, back).
// Hands stay EMPTY: weapons, shields and bows are gear the game attaches on its own (render/art/loadout.ts).
// OPENAI_API_KEY comes from the environment or from the .env file named by OPENAI_ENV_FILE (default: the repo's git-ignored .env). Each view bills one image.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const envFile = process.env.OPENAI_ENV_FILE ?? root + '.env';
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set (environment, or OPENAI_ENV_FILE)');

const STYLE = 'Realistic adult human proportions (about 7.5 heads tall), heroic high-fantasy realism with the same vivid saturated colours, rich gold filigree and glowing highlights as the references, NOT chibi, NOT toy-like. Relaxed A-pose, arms slightly away from the body, both hands open and EMPTY (no weapon, no shield, no bow, no staff in the hands or on the arms), head to feet fully visible with margin. Plain flat neutral mid-grey background, bright even studio light, no scenery, no text.';
const HEROES = {
  kael: { portrait: 0, look: 'Kael, the knight: full plate armour of dark burnished steel with ornate gold filigree and a gold lion head on each pauldron, a closed great helm with a gold-trimmed visor and a tall flowing crimson plume, a long flowing crimson cape with gold embroidered hems clasped by a round gold lion brooch, a plain leather belt with no sword or scabbard, armoured gauntlets and sabatons.' },
  sylra: { portrait: 1, look: 'Sylra, the ranger: a young woman with freckles and long copper-red hair in a thick braid over her shoulder, a deep forest-green hooded cloak (hood up) with gold leaf embroidery and a gold oak-leaf brooch, a brown leather jerkin with crossed straps and buckles, leather bracers, a quiver of fletched arrows on her back, leather leggings and tall boots.' },
  eldric: { portrait: 2, look: 'Eldric, the elder mage: long wild white-silver hair and a long white beard, a gold circlet with a blue sapphire on his brow, flowing royal blue robes and a wide high-collared blue mantle covered in gold filigree and leaf embroidery, a sapphire brooch at the collar, wide sleeves, the robe pooling to the floor over his boots.' },
  maelis: { portrait: 3, look: 'Maelis, the dawn healer: a woman with long brown hair in a thick braid, a compact golden sun halo behind her head, white-and-gold plate armour (cuirass with a golden sun emblem, curved pauldrons with gold filigree), over long flowing ivory-white robes with gold sun embroidery and gold trims, gold earrings, white boots.' },
};
const name = process.argv[2];
const hero = HEROES[name];
if (!hero) throw new Error('usage: node art/scripts/hero-views.mjs <' + Object.keys(HEROES).join('|') + '>');
const dir = `${root}docs/art/${name}/title/`; mkdirSync(dir, { recursive: true });
const portrait = `${root}apps/web/public/art/hero-${hero.portrait}.webp`, painting = `${dir}painting-crop.png`;

async function edit(prompt, refs, outPath) {
  const body = new FormData();
  for (const [k, v] of Object.entries({ model: 'gpt-image-2.6-sunburst', prompt, size: '1152x1536', quality: 'high' })) body.append(k, v);
  for (const r of refs) body.append('image[]', new Blob([readFileSync(r)], { type: r.endsWith('.webp') ? 'image/webp' : 'image/png' }), r.split('/').pop());
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body });
  const out = await res.json();
  if (!out.data?.[0]?.b64_json) throw new Error(`${outPath}: ${res.status} ${out.error?.message}`);
  writeFileSync(outPath, Buffer.from(out.data[0].b64_json, 'base64'));
  console.log('ok', outPath);
}

const front = `${dir}${name}-front.png`;
if (!existsSync(front)) await edit(`The first image is the approved portrait and the second is the approved painting (seen from behind) of ${hero.look} Paint the FULL BODY, standing, as a character reference for 3D modelling: the exact same person, face, colours and costume as the references. ${STYLE} Strict front view.`, [portrait, painting], front);
const base = `The first image is the approved full-body front reference of ${name}; the second is the approved painting. Paint the SAME character, same costume, colours, proportions, height and scale, same A-pose with empty hands, same plain flat mid-grey background and bright even studio light, for a 3D modelling turnaround.`;
const views = {
  back: `${base} Strict BACK view, seen from directly behind, matching the painting's back: cape or cloak, hair, hood and their embroidery. Nothing is carried on the back except a quiver if the front has one: NO shield, NO weapon.`,
  left: `${base} Strict side PROFILE view of the character's LEFT side, facing the LEFT of the image, exactly 90 degrees; both feet flat.`,
  right: `${base} Strict side PROFILE view of the character's RIGHT side, facing the RIGHT of the image, exactly 90 degrees; both feet flat.`,
};
await Promise.all(Object.entries(views).map(([v, p]) => existsSync(`${dir}${name}-${v}.png`) ? null : edit(p, [front, painting], `${dir}${name}-${v}.png`)));
