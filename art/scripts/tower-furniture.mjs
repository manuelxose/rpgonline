// Furniture of the Raven Tower's upper storeys (render/art/tower-pieces.ts, FURNITURE): text → image (fal-ai/flux/dev,
// about $0.025) → mesh (trellis.mjs, about $0.02) → game GLB (about 6000 triangles, meshopt + WebP), billed to FAL_KEY.
//   node art/scripts/tower-furniture.mjs [name...]
// An image or raw mesh already on disk is kept, so a second run only rebuilds the game GLBs and bills nothing.
import { fal } from '@fal-ai/client';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, getBounds, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../../', import.meta.url));
if (!process.env.FAL_KEY && existsSync(root + '.env')) process.loadEnvFile(root + '.env');

const STYLE = 'Single isolated dark-fantasy game prop, whole object in frame, centred, three-quarter view from slightly above, '
  + 'realistic hand-painted textures, abandoned for decades in a cursed tower: rot, rust, dust, cobwebs. '
  + 'Plain light grey background, soft even studio light, no cast shadow, no floor, no text.';
// turn: quarter turns about the vertical that bring the mesh's front to +Z and its long side to X (checked on a render).
// floor: Trellis sometimes models the ground under the prop as a grey plate; triangles wholly under this share of the height go.
const PIECES = {
  rack: { prompt: 'A sturdy medieval wooden weapon rack holding three rusted swords and two corroded halberds, splintered rotten wood, black thorny roots creeping up one side.' },
  armour: { prompt: 'A medieval armour stand: a dented corroded suit of plate armour with a raven-crest helmet on a wooden post, rust streaks, a torn black tabard, black thorn vines winding round the legs.' },
  shelf: { floor: .035, prompt: 'A tall medieval wooden bookshelf with sagging rotten shelves full of mouldy leather books, a heap of fallen books at its foot, tar-black roots bursting through the wood, a crow skull on one shelf.' },
  lectern: { prompt: 'A carved gothic wooden lectern carrying a huge open ancient tome with pages stained black, melted candle stubs, a raven-feather quill, rot and cobwebs.' },
  bed: { turn: 1, prompt: 'A medieval soldier\'s wooden bed seen from its long side, rotten straw mattress, torn mouldy grey blanket, cracked headboard, black thorny roots growing through the mattress.' },
  chest: { floor: .035, prompt: 'An old iron-bound wooden chest with its lid ajar, rusted bands and a broken lock, rotten wood, black slime seeping out, a few tarnished coins.' },
  table: { prompt: 'A long medieval refectory table with a bench on each side, pewter plates of rotten food, toppled tankards, melted candles, a dead crow, black mould creeping over the boards.' },
  barrels: { floor: .035, prompt: 'A tight cluster of three old wooden barrels and a broken crate with rusted hoops, one barrel split open and spilling black rot, grain sacks, pale mushrooms.' },
  roots: { floor: .035, prompt: 'A mound of twisted black thorny roots erupting through cracked flagstones, bright ember-orange glowing cracks and veins in the bark, crow skulls and black feathers tangled in it, ash.' },
  shrine: { prompt: 'A small desecrated gothic stone altar with a cracked raven idol statue on top, melted black candles, bones and crow skulls, a torn rotted purple cloth, glowing ember-orange runes.' },
  roost: { floor: .035, prompt: 'A stout wooden raven roost: a thick post with heavy crossbars, big nests of twigs, black feathers, droppings, crow skulls hung on cords, two dead ravens.' },
  alchemy: { prompt: 'A heavy medieval alchemist\'s workbench crowded with dusty flasks, a cracked alembic, a mortar, a skull and burnt books, black ichor dripping off the edge, one flask glowing sickly violet.' },
};
const TRIANGLES = 6000;

const wanted = process.argv.slice(2);
const names = Object.keys(PIECES).filter((n) => !wanted.length || wanted.includes(n));
const refs = root + 'docs/art/tower-furniture/', raws = root + 'test-results/tower-furniture/';
mkdirSync(refs, { recursive: true });
mkdirSync(raws, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

await Promise.all(names.map(async (name, index) => {
  const { prompt, turn = 0, floor = 0 } = PIECES[name];
  const image = `${refs}${name}.jpg`, raw = `${raws}${name}.glb`;
  if (!existsSync(image)) {
    const { data } = await fal.subscribe('fal-ai/flux/dev', {
      input: { prompt: `${prompt} ${STYLE}`, image_size: 'square_hd', num_images: 1, output_format: 'jpeg', seed: 7300 + index },
    });
    const res = await fetch(data.images[0].url);
    if (!res.ok) throw new Error(`${name}: image download failed, HTTP ${res.status}`);
    writeFileSync(image, await sharp(Buffer.from(await res.arrayBuffer())).jpeg({ quality: 80, mozjpeg: true }).toBuffer());
  }
  if (!existsSync(raw)) execFileSync(process.execPath, [root + 'art/scripts/trellis.mjs', image, raw], { stdio: 'inherit' });

  const doc = await io.read(raw);
  const triangles = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
  await doc.transform(weld());
  if (floor) for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const y = Array.from({ length: prim.getAttribute('POSITION').getCount() }, (_, i) => prim.getAttribute('POSITION').getElement(i, [])[1]);
    const lo = y.reduce((a, b) => Math.min(a, b)), cut = lo + (y.reduce((a, b) => Math.max(a, b)) - lo) * floor;
    const corners = prim.getIndices().getArray();
    prim.getIndices().setArray(corners.filter((_, i) => { const t = i - i % 3; return [0, 1, 2].some((k) => y[corners[t + k]] > cut); }));
    compactPrimitive(prim);
  }
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, TRIANGLES / triangles), error: .02 }));
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const pivot = doc.createNode('turn').setRotation([0, Math.sin(turn * Math.PI / 4), 0, Math.cos(turn * Math.PI / 4)]);
  for (const child of scene.listChildren()) pivot.addChild(child);
  scene.addChild(pivot);
  const { min, max } = getBounds(scene);
  // kept uncompressed beside the raw mesh: Blender reads this one, not the meshopt GLB
  mkdirSync(raws + 'cut', { recursive: true });
  await io.write(`${raws}cut/${name}.glb`, doc);
  const out = `${root}apps/web/public/assets/models/environment/raven_${name}.glb`;
  execFileSync(process.execPath, [root + 'tools/optimize-glb.mjs', `${raws}cut/${name}.glb`, out, '--webp'], { cwd: root, stdio: 'inherit' });
  console.log(`${name}: ${Math.round(triangles)} triangles, width ${(max[0] - min[0]).toFixed(2)} height ${(max[1] - min[1]).toFixed(2)} depth ${(max[2] - min[2]).toFixed(2)}`);
}));
