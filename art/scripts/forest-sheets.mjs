// Stage-1 forest sheets (trees, ground tiles) painted in the look of the Raven Pass board, using in-game captures as style reference (OpenAI image edits).
//   node art/scripts/forest-sheets.mjs <ref.jpg>...   → docs/art/tiles-trees/1-claro-{trees,tiles}.png (existing files are skipped)
// Refs: captures from art/scripts/level-capture.mjs. OPENAI_API_KEY from the environment or OPENAI_ENV_FILE (default: the repo's .env).
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const envFile = process.env.OPENAI_ENV_FILE ?? root + '.env';
if (!process.env.OPENAI_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('OPENAI_API_KEY is not set');
const refs = process.argv.slice(2);
if (!refs.length) throw new Error('usage: node art/scripts/forest-sheets.mjs <ref.jpg>...');

const REAL = process.env.FOREST_STYLE === 'real';
const STYLE = REAL ? 'The attached images are the game\'s cover art (realistic painterly dark-fantasy: rich cinematic light, weathered real materials, fine detail) plus in-game captures for layout only. Paint in the cover\'s realistic look, NOT low-poly, NOT cartoon: believable bark, moss, leaves, wet earth and stone with natural proportions, warm gold highlights and cool teal shadows, still the bright first stage with nothing corrupted. Each item is a clean isolated game asset on a plain flat mid-grey background, even soft light, no text, no labels, no numbers.' : 'The attached images are in-game captures. Match their look exactly: stylised faceted low-poly 3D game art with flat-shaded polygon facets, saturated healthy greens, olive-green faceted bushes, warm brown plank-like dirt ground with small grass tufts, soft warm sunlight, clean readable shapes, a slightly storybook dark-fantasy mood that is still bright (the first, untouched stage of the game, nothing corrupted yet). Render as a clean 3D asset sheet, NOT a painting, NOT photoreal. Plain flat mid-grey background, no text, no labels, no numbers.';
const SHEETS = {
  trees: 'Paint a 4 by 2 grid of 8 DIFFERENT trees and plants as isolated low-poly game assets, each centred in its own equal cell with wide margin, seen from the same 3/4 high game camera angle, with a tiny ground patch under each and nothing touching the neighbouring cells: (1) tall layered conifer pine, (2) a second conifer, shorter and wider, (3) broadleaf oak with a round faceted crown, (4) birch, (5) a taller broadleaf with a darker crown, (6) cluster of olive faceted bushes, (7) small flowering shrub, (8) old thick-trunked tree with big roots.',
  tiles: 'Paint a 4 by 3 grid of 12 DIFFERENT square forest-floor game tiles, each in its own equal cell, seen from the same 3/4 high game camera angle as a thin slab with small grass tufts: (1) brown plank-textured dirt, (2) dirt with grass tufts, (3) lush grass, (4) leaf litter, (5) mossy stone slabs, (6) forest path with pebbles, (7) exposed roots, (8) mud with puddles, (9) shallow stream, (10) rocky ground, (11) fallen log on dirt, (12) ferns and wildflowers.',
};
// STAGE=2-marchito|3-enfermo|4-retorcido|5-abisal repaints the attached stage-1 realistic sheets (pass them last, trees then tiles) with the same layout, one step more corrupted.
const STAGE = process.env.STAGE;
const STAGES = {
  '2-marchito': 'Stage 2, withering: grey overcast light, leaves and grass turning brown, cracked stone, first dead branches, ash in the air, a sense that something is wrong.',
  '3-enfermo': 'Stage 3, sickened: desaturated sickly green-grey palette, black veins creeping through stone and bark, fungus, bone fragments, pale fog.',
  '4-retorcido': 'Stage 4, twisted: trunks and roots contort into spirals and grasping hands, stone splits with ember-red glow in the cracks, crows, blood-dark water, cold violet shadows.',
  '5-abisal': 'Stage 5, abyssal: near-black palette, tortured shapes, ash-black bark with ember glow in its wounds, obsidian and bone terrain, ritual runes burning, only red and sickly violet light.',
};
if (STAGE) {
  if (!STAGES[STAGE]) throw new Error('STAGE must be one of ' + Object.keys(STAGES));
  const same = (n) => `The last attached image is the stage-1 sheet of ${n}. Repaint the EXACT same grid: same number of cells, same layout, same species or terrains in the same positions, same camera angle and scale, same realistic painterly style as the cover art, but at this stage of corruption, keeping each item recognisable as its stage-1 self. ${STAGES[STAGE]}`;
  SHEETS.trees = same('8 trees and plants'); SHEETS.tiles = same('12 forest-floor tiles');
}
const dir = `${root}docs/art/tiles-trees/`; mkdirSync(dir, { recursive: true });
await Promise.all(Object.entries(SHEETS).map(async ([name, what]) => {
  const out = STAGE ? `${dir}${STAGE}-real-${name}.png` : `${dir}1-claro${REAL ? '-real' : ''}-${name}.png`;
  if (existsSync(out)) return;
  const body = new FormData();
  for (const [k, v] of Object.entries({ model: 'gpt-image-2.6-sunburst', prompt: `${what} ${STYLE}`, size: '1536x1024', quality: 'high' })) body.append(k, v);
  for (const r of STAGE ? [...refs, `${dir}1-claro-real-${name}.png`] : refs) body.append('image[]', new Blob([readFileSync(r)], { type: r.endsWith('.png') ? 'image/png' : 'image/jpeg' }), r.split(/[\\/]/).pop());
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body });
  const j = await res.json();
  if (!j.data?.[0]?.b64_json) { console.log('FALLO', name, res.status, j.error?.message); return; }
  writeFileSync(out, Buffer.from(j.data[0].b64_json, 'base64'));
  console.log('ok', out);
}));
