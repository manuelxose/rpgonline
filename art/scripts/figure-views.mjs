// Creatures and mission figures with no approved painting: a full-body turnaround (front, left, back, right) for tripo-multi.mjs, or one
// three-quarter view for a static figure (trellis.mjs), with OpenAI image edits. The title painting is the style reference only.
//   node art/scripts/figure-views.mjs <goblin_archer|barghest|wounded_cleric|acolyte>   → docs/art/<figure>/<figure>-{front,left,back,right}.png | <figure>.png
// OPENAI_API_KEY comes from the environment or from the .env file named by OPENAI_ENV_FILE. Each view bills one image; existing files are kept.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const envFile = process.env.OPENAI_ENV_FILE ?? root + '.env';
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set (environment, or OPENAI_ENV_FILE)');

const STYLE = 'Cinematic dark-fantasy realism with the painterly finish, rich materials and lighting quality of the reference painting (the reference is for STYLE ONLY: do not copy its characters). Believable anatomy, NOT chibi, NOT cartoon, NOT toy-like. One single figure, whole body in frame from head to feet with margin, on a plain flat mid-grey background with bright even studio light, no ground, no shadow, no text.';
const TURN = 'Relaxed A-pose, arms held slightly away from the body, EMPTY hands with open fingers, feet apart and flat, looking straight ahead.';
const FIGURES = {
  goblin_archer: { turn: true, look: 'a forest goblin archer: small and wiry, about two thirds the height of a man, with a large head for its body only as far as a goblin has, moss-green mottled skin, long pointed ears with notches, a hooked nose, yellow eyes and small sharp teeth. It wears a hood and short mantle of stitched animal hides with moss and leaves caught in them, a patched leather jerkin, wrapped forearms, a rope belt hung with small bones and pouches, ragged knee breeches and bare clawed feet. A hide quiver of crude arrows is strapped across its back. It carries NO bow and NO weapon.' },
  barghest: { turn: true, look: 'a barghest, a monstrous hound-beast that walks upright: taller than a man, hunched, with a huge chest and shoulders, a shaggy black mane running down its spine, coarse dark grey-black fur with old scars, a long wolf-hound head with small swept-back horns, pale eyes and bared fangs, long powerful arms ending in clawed hands that hang to its knees, and digitigrade hind legs with clawed paws. Broken iron shackles hang from one wrist. It wears nothing else and carries nothing.' },
  wounded_cleric: { look: 'a wounded travelling cleric sitting slumped on the ground against a bedroll and a pack, legs stretched out: a middle-aged man in mud-stained cream and ochre robes with a plain brown stole, a wooden sun pendant, one arm in a linen sling, a blood-stained bandage round his thigh and another round his head, eyes half closed. Seen from a high three-quarter angle.' },
  acolyte: { look: 'a young temple acolyte, about fourteen, standing: short dark hair, a plain undyed novice robe with a rope belt, a worn travelling cloak, a leather satchel across the chest and a small lantern hooked to the belt, sandals; hands at the sides, wary expression. Seen from the front, slightly from above.' },
};
const name = process.argv[2];
const fig = FIGURES[name];
if (!fig) throw new Error('usage: node art/scripts/figure-views.mjs <' + Object.keys(FIGURES).join('|') + '>');
const dir = `${root}docs/art/${name}/`; mkdirSync(dir, { recursive: true });
const style = `${root}apps/web/public/art/citadel.webp`;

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

if (!fig.turn) {
  const out = `${dir}${name}.png`;
  if (!existsSync(out)) await edit(`Paint ${fig.look} ${STYLE}`, [style], out);
} else {
  const front = `${dir}${name}-front.png`;
  if (!existsSync(front)) await edit(`Paint ${fig.look} Full body, standing, as a character reference for 3D modelling. ${TURN} ${STYLE} Strict front view.`, [style], front);
  const base = `The image is the approved full-body front reference of a creature. Paint the SAME creature, same anatomy, colours, clothing, proportions, height and scale, same A-pose with empty hands, same plain flat mid-grey background and bright even studio light, for a 3D modelling turnaround.`;
  const views = {
    back: `${base} Strict BACK view, seen from directly behind.`,
    left: `${base} Strict side PROFILE view of its LEFT side, facing the LEFT of the image, exactly 90 degrees; both feet flat.`,
    right: `${base} Strict side PROFILE view of its RIGHT side, facing the RIGHT of the image, exactly 90 degrees; both feet flat.`,
  };
  await Promise.all(Object.entries(views).map(([v, p]) => existsSync(`${dir}${name}-${v}.png`) ? null : edit(p, [front], `${dir}${name}-${v}.png`)));
}
