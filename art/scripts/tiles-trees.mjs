// Contact sheets of ASHES terrain tiles and trees across 5 stages of corruption (OpenAI image API, one image per sheet).
//   node art/scripts/tiles-trees.mjs [stage...]   → docs/art/tiles-trees/<stage>-{tiles,trees}.png (existing files are skipped)
// OPENAI_API_KEY: environment, or the .env named by OPENAI_ENV_FILE (default: the repo's git-ignored .env).
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const envFile = process.env.OPENAI_ENV_FILE ?? root + '.env';
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set (environment, or OPENAI_ENV_FILE)');

const STAGES = {
  '1-sereno': 'Stage 1, still serene: late-afternoon light, muted but healthy colours, only a faint dark-fantasy gloom, weathered and mossy, nothing yet wrong.',
  '2-marchito': 'Stage 2, withering: grey overcast light, leaves and grass turning brown, cracked stone, first dead branches, ash in the air, a sense that something is wrong.',
  '3-enfermo': 'Stage 3, sickened: desaturated sickly green-grey palette, black veins creeping through stone and bark, fungus, bone fragments, pale fog.',
  '4-retorcido': 'Stage 4, twisted: trunks and roots contort into spirals and grasping hands, stone splits with ember-red glow in the cracks, crows, blood-dark water, cold violet shadows.',
  '5-abisal': 'Stage 5, abyssal: near-black palette, tortured shapes, ash-black bark with ember glow in its wounds, obsidian and bone terrain, ritual runes burning, only red and sickly violet light.',
};
const TILES = 'a 4 by 3 grid of 12 DIFFERENT square game-board terrain tiles, each seen straight top-down or in a 3/4 isometric view with a thin dark gap between them: (1) dungeon flagstone floor, (2) shallow water, (3) deep water, (4) mud and dirt path, (5) grass and undergrowth, (6) raised stone platform, (7) ritual rune floor with glowing glyphs, (8) stone stairs, (9) pit or chasm edge, (10) lava or ember cracks, (11) rubble and fallen masonry, (12) boulder-strewn rocky ground. Each tile must clearly look like its terrain and different from the others.';
const TREES = 'a 4 by 2 grid of 8 DIFFERENT trees and plants as isolated game assets, each seen from a 3/4 high angle on a small ground patch: (1) tall conifer pine, (2) broadleaf oak, (3) birch, (4) willow, (5) dense thicket of brambles, (6) bush with berries or flowers, (7) dead gnarled tree with no leaves, (8) ancient giant tree with thick roots. Each must be a clearly distinct species and silhouette.';
const SHEETS = { tiles: TILES, trees: TREES };
const STYLE = 'Painterly dark-fantasy concept art for a 3D tactical RPG, consistent lighting and scale across the sheet, plain neutral dark-grey background, no text, no labels, no numbers, no watermark.';

const dir = `${root}docs/art/tiles-trees/`; mkdirSync(dir, { recursive: true });
const wanted = process.argv.slice(2);
const stages = Object.keys(STAGES).filter((s) => !wanted.length || wanted.some((w) => s.includes(w)));

await Promise.all(stages.flatMap((stage) => Object.entries(SHEETS).map(async ([name, what]) => {
  const out = `${dir}${stage}-${name}.png`;
  if (existsSync(out)) return;
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-image-2.6-sunburst', prompt: `A contact sheet: ${what} ${STAGES[stage]} ${STYLE}`, size: '1536x1024', quality: 'high' }),
  });
  const body = await res.json();
  if (!body.data?.[0]?.b64_json) { console.log('FALLO', out, res.status, body.error?.message); return; }
  writeFileSync(out, Buffer.from(body.data[0].b64_json, 'base64'));
  console.log('ok', out);
})));
