// A person's photo → painted full-body turnaround of a hero on fal (nano-banana-pro/edit, $0.15 per image), as input for tripo-multi.mjs.
//   node art/scripts/photo-hero-views.mjs <hero> front <photo>   then   node art/scripts/photo-hero-views.mjs <hero> sides
// The photo is private: pass it from outside the repository, never commit it. A view already on disk is kept and bills nothing.
// FAL_KEY comes from the environment (node --env-file=<path>) or the git-ignored .env at the repo root.
import { fal } from '@fal-ai/client';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
if (!process.env.FAL_KEY && existsSync(root + '.env')) process.loadEnvFile(root + '.env');
if (!process.env.FAL_KEY) throw new Error('FAL_KEY is not set (environment or .env at the repo root)');
const HEROES = {
  dorrin: 'Dorrin the Sunsmith, a DWARF master smith, unmistakably a fantasy dwarf and not a short human: about 4.5 heads tall, very broad shoulders and barrel chest, short thick powerful legs, massive forearms, big hands, a large head, heavy brow, broad nose. A great mass of dark brown-black loose curls standing up and out around the head, and a very full dense dark curly beard and moustache reaching the middle of the chest, its lower end held by two engraved gold rings. Over the eyes he wears dark forge goggles shaped like classic thick black-framed sunglasses, with smoked lenses reflecting a trace of amber fire and small gold rivets at the temples. A calm, warm, confident half-smile. A crimson-red heavy wool hooded mantle, hood down and bunched around the neck, short enough to leave both arms free. Under it a blackened steel breastplate with a hammered gold sun emblem, a dark leather smith apron split in front down to the knees with glowing-amber rune stitching, bare muscular forearms with a few old burn scars and wide gold-trimmed leather bracers, a broad belt with a gold sun buckle and small smith tools, dark wool trousers, heavy iron-capped boots.',
};
const [name, mode, photo] = process.argv.slice(2), look = HEROES[name];
if (!look || (!(mode === 'front' && photo) && mode !== 'sides')) throw new Error(`usage: photo-hero-views.mjs <${Object.keys(HEROES).join('|')}> front <photo> | sides`);
const dir = `${root}docs/art/${name}/title/`; mkdirSync(dir, { recursive: true });
const file = (view) => `${dir}${name}-${view}.png`;
const STYLE = 'Painted dark high-fantasy character illustration in exactly the rendering style of the ranger portrait: rich brushwork, saturated colour, gold filigree; not a photograph. Believable anatomy for the race, NOT chibi, NOT cartoon, NOT toy-like. Relaxed A-pose, arms clearly away from the body, legs slightly apart, both hands open and EMPTY, no weapon, no floating magic. Head to feet fully visible with margin. Plain flat neutral mid-grey background, bright even studio light, no scenery, no text. One single figure.';

async function paint(view, prompt, refs) {
  if (existsSync(file(view))) return console.log('kept', view);
  const type = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };
  const image_urls = await Promise.all(refs.map((r) => fal.storage.upload(new Blob([readFileSync(r)], { type: type[r.split('.').pop()] }))));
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
  await paint('front', `The first image shows the person this game hero is based on: keep the likeness recognisable in the painted face (hair, beard, face shape, nose, smile, skin tone, dark glasses), translated to the race described. The second image is only the art style. Paint the FULL BODY, standing, strict front view, as a character reference for 3D modelling, of ${look} ${STYLE}`, [photo, root + 'apps/web/public/art/hero-1.webp']);
} else {
  const base = `The image is the approved full-body front reference of ${look} Paint the SAME character with the same costume, colours, proportions, height, scale and A-pose for a 3D modelling turnaround. ${STYLE}`;
  await Promise.all([
    paint('back', `${base} Strict BACK view, from directly behind: the curls and the lowered crimson hood over the mantle.`, [file('front')]),
    // one profile only: the other side is its mirror image (photo-hero-finish.py), and asking for "left" and "right" turned just the head
    paint('right', `Orthographic SIDE ELEVATION of the character in the image, for a 3D modelling turnaround: the camera has moved 90 degrees around him, so we look straight at his shoulder. The WHOLE body is turned, not only the head: chest, belly, belt buckle, knees and boot toes all point to the RIGHT edge of the image. Only ONE arm is visible, hanging straight down in front of the torso's side, and it hides the other; the two legs overlap into one, both boots in pure profile. The chest emblem and the buckle are NOT visible except as a thin edge at the right contour. The face is a pure profile with one lens visible, the beard juts out to the right, the crimson hood lies on the upper back at the left. Same costume, colours, height, scale and proportions as the image. ${STYLE}`, [file('front')]),
  ]);
}
