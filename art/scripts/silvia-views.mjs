// Owner's photo → painted full-body turnaround of Silvia on fal (nano-banana-pro/edit, $0.15 per image), as input for tripo-multi.mjs.
//   node art/scripts/silvia-views.mjs front <photo.jpg>   then   node art/scripts/silvia-views.mjs sides
// The photo is private: pass it from outside the repository, never commit it. A view already on disk is kept and bills nothing.
import { fal } from '@fal-ai/client';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
if (!process.env.FAL_KEY && existsSync(root + '.env')) process.loadEnvFile(root + '.env');
if (!process.env.FAL_KEY) throw new Error('FAL_KEY is not set (environment or .env at the repo root)');
const [mode, photo] = process.argv.slice(2);
if (!(mode === 'front' && photo) && mode !== 'sides') throw new Error('usage: silvia-views.mjs front <photo.jpg> | sides');
const dir = root + 'docs/art/silvia/title/'; mkdirSync(dir, { recursive: true });
const file = (view) => `${dir}silvia-${view}.png`;

const LOOK = 'Silvia, the Daughter of the Tide, a sea sorceress whose magic lives in her tattoos: very long, black, wet-looking curly hair falling loose over the shoulders and back, a small hoop in one nostril, a short necklace of turquoise beads with a few dark ones. Practical adventuring armour that fully covers the torso: a high-necked sleeveless jerkin of dark tooled leather with overlapping blue-black sea-dragon scales and fine antique gold filigree, a wide belt with a gold wave buckle, a split knee-length teal overskirt over dark leather trousers, tall boots, a deep sea-teal cloak with gold wave embroidery hanging behind the shoulders and leaving both arms free. Both arms are bare from shoulder to wrist and covered by ink tattoos of a coiling sea dragon and breaking waves, whose lines glow turquoise as if the sea ran under the skin.';
const STYLE = 'Painted dark high-fantasy character illustration in exactly the rendering style of the ranger portrait: rich brushwork, saturated colour, gold filigree; not a photograph. Realistic adult proportions about 7.5 heads tall, NOT chibi, NOT toy-like. Relaxed A-pose, arms clearly away from the body, both hands open and EMPTY, no weapon, no floating magic or water. Head to feet fully visible with margin. Plain flat neutral mid-grey background, bright even studio light, no scenery, no text. One single figure.';

async function paint(view, prompt, refs) {
  if (existsSync(file(view))) return console.log('kept', view);
  const image_urls = await Promise.all(refs.map((r) => fal.storage.upload(new Blob([readFileSync(r)], { type: { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' }[r.split('.').pop()] }))));
  const { data, requestId } = await fal.subscribe('fal-ai/nano-banana-pro/edit', {
    input: { prompt, image_urls, num_images: 1, aspect_ratio: '3:4', resolution: '2K', output_format: 'png' },
    onEnqueue: (id) => console.log(`queued ${view} ${id} (if this dies, fetch the result by this id; submitting again bills again)`),
  });
  const res = await fetch(data.images[0].url);
  if (!res.ok) throw new Error(`${view}: download failed, HTTP ${res.status} (request ${requestId})`);
  writeFileSync(file(view), Buffer.from(await res.arrayBuffer()));
  console.log('ok', file(view));
}

if (mode === 'front') {
  await paint('front', `The first image shows the woman this game heroine is based on: keep her likeness in the painted face (face shape, brows, brown eyes, nose, lips, skin tone, hair). The second image is only the art style. Paint the FULL BODY, standing, strict front view, as a character reference for 3D modelling, of ${LOOK} ${STYLE}`, [photo, root + 'apps/web/public/art/hero-1.webp']);
} else {
  const base = `The image is the approved full-body front reference of ${LOOK} Paint the SAME character with the same costume, tattoos, colours, proportions, height, scale and A-pose for a 3D modelling turnaround. ${STYLE}`;
  await Promise.all([
    paint('back', `${base} Strict BACK view, from directly behind: loose curls over the cloak, both tattooed arms visible.`, [file('front')]),
    paint('left', `${base} Strict side PROFILE of her LEFT side: she faces the LEFT edge of the image, exactly 90 degrees, both feet flat.`, [file('front')]),
    paint('right', `${base} Strict side PROFILE of her RIGHT side: she faces the RIGHT edge of the image, exactly 90 degrees, both feet flat.`, [file('front')]),
  ]);
}
