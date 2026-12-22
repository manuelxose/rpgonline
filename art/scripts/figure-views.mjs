// Creatures and mission figures with no approved painting: a full-body turnaround (front, left, back, right) for tripo-multi.mjs, or one
// three-quarter view for a static figure (trellis.mjs), with OpenAI image edits. The title painting is the style reference only.
//   node art/scripts/figure-views.mjs <figure> [front|turn|portrait]   → docs/art/<figure>/<figure>-{front,left,back,right,portrait}.png | <figure>.png
// Without a stage a turnaround figure gets its four views; heroes stop at 'front' for review, then 'turn' and 'portrait'.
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
  // ---- the twelve heroes of the second roster (REGLAMENTO §2): original designs; each table sheet gave numbers only
  orsen: { hero: true, look: 'Orsen, a siege chaplain: a broad-shouldered man of fifty, cropped iron-grey hair, short grey beard, weathered brown skin. Blackened iron breastplate with a riveted bronze bell emblem, chainmail sleeves, heavy riveted iron pauldrons, an ochre-yellow quilted gambeson and a knee-length ochre tabard with charcoal trim, a leather belt with a prayer book on a chain, plated gauntlets, iron greaves over sturdy boots.' },
  ismere: { hero: true, look: 'Ismere, a silent archivist sorceress: a gaunt woman of seventy, shaved head tattooed with fine lines of ink script, pale grey eyes, dark skin. Long layered robes of deep plum and black velvet with silver thread script along the hems, a stiff high collar, a wide silver sash with hanging scroll cases and vellum strips, narrow sleeves with silver cuffs, the hem just above black slippers.' },
  nilo: { hero: true, look: 'Nilo, a rooftop thief who was a chimney sweep: a short, slight, wiry young man of twenty, soot-smudged light brown skin, messy black curls under a flat dark cap, a crooked grin. A close-fitting patched charcoal wool jacket with brass buttons, a mustard-yellow scarf, a coil of rope and small pouches at the belt, fingerless gloves, tight brown trousers with knee patches, soft soft-soled boots.' },
  vesna: { hero: true, look: 'Vesna, a storm caller: a lean woman of thirty with pale skin, short wind-swept platinum-white hair, faint lightning-shaped scars glowing pale blue on neck and hands. A long sleeveless fitted coat of slate-grey leather split in front with copper lightning-rod inlays on the shoulders, a dark teal tunic, copper bracers wound with wire, slim dark trousers, tall buckled boots.' },
  torvald: { hero: true, look: 'Torvald, a woodcutter turned warrior: a huge barrel-chested man of forty-five, bald, with a thick braided black beard with iron rings, a broken nose, ruddy skin. A heavy sleeveless brown bearskin mantle over the shoulders, a studded dark leather cuirass, bare muscular arms with blue-black bark-pattern tattoos, a very wide iron-buckled belt with a tin cup hanging from it, thick wool trousers, fur-topped boots.' },
  runa: { hero: true, look: 'Runa, a shepherdess who speaks to crows: a tall slender woman of twenty-five, brown skin, long black hair in many thin plaits tied back with small bones, dark eyes. A short mantle of glossy black crow feathers on the shoulders, a rust-red woven wool tunic to the knees with geometric embroidery, a wide leather belt with little bells, leather wraps on the forearms, dark leggings and laced felt boots.' },
  aldous: { hero: true, look: 'Aldous, a battlefield surgeon: a tall thin man of forty, olive skin, tidy dark hair greying at the temples, round wire spectacles, a trimmed moustache. A long buttoned bottle-green coat with rolled leather cuffs over a cream shirt, a worn brown leather surgeon apron with instrument loops, a satchel strap across the chest, one steel shoulder guard on the left, dark trousers, polished tall riding boots.' },
  liss: { hero: true, look: 'Liss, warden of the river ford: an athletic woman of thirty-five, East Asian features, black hair in a high tight knot, a scar across one eyebrow. A lamellar cuirass of lacquered dark-blue leather plates laced with white cord, a short grey-blue waxed half-cape on the left shoulder, a quiver of white-fletched arrows on her back, a leather archer glove and long bracer, loose dark trousers tucked into waxed knee boots.' },
  kerra: { hero: true, look: 'Kerra, an outlaw scout: a sturdy muscular woman of thirty, tan skin, sides of the head shaved with a long auburn mohawk braid, a smear of white war paint across the eyes. A cropped sleeveless jacket of dark red leather with bone toggles, wrapped linen bands on torso and arms, a hatchet-loop belt with NOTHING in it, a ragged grey hooded shawl round the neck, leather kilt over dark trousers, heavy strapped boots.' },
  sabeth: { hero: true, look: 'Sabeth, the bog widow, a seer: a stout imposing woman of fifty-five, light skin, long grey hair hanging loose under a black lace mourning veil pushed back from the face, kohl-dark eyes. Heavy black mourning gown with moss-green underskirts, a shoulder shawl of knotted peat-brown cords with amber beads and small river stones, a large amber brooch, bare forearms with rune scars, the hem just above muddy boots.' },
  ingrith: { hero: true, look: 'Ingrith, sergeant of the bridge guard: a strong upright woman of forty, fair freckled skin, short straw-blonde hair, stern grey eyes, an open-faced steel kettle helm. A bright steel cuirass with a bridge-arch emblem, layered steel tassets, a crimson-and-white quartered surcoat to mid-thigh, chainmail sleeves, articulated steel gauntlets, plate legs and sabatons.' },
  jarek: { hero: true, look: 'Jarek, a battlement runner: a lean, sinewy man of twenty-five, deep black skin, close-cropped hair with shaved patterns, a gold ear ring. A light sleeveless brigandine of burnt-orange cloth with brass rivets, one spiked iron shoulder guard on the right, a short torn grey sash trailing from the hips, bare arms with leather wrist straps, light dark trousers with leather shin guards, light boots.' },
};
const HERO_STYLE = 'Realistic adult human proportions (about 7.5 heads tall), heroic dark-fantasy realism with the painterly finish, rich materials and saturated colours of the reference (the reference is for STYLE ONLY: do not copy its characters), NOT chibi, NOT toy-like. Relaxed A-pose, legs slightly apart, arms well clear of the body, both hands open and EMPTY (no weapon, shield or staff anywhere), whole body from head to feet in frame with margin. Plain flat neutral mid-grey background, bright even studio light, no scenery, no ground shadow, no text.';
const name = process.argv[2], stage = process.argv[3];
const fig = FIGURES[name];
if (!fig) throw new Error('usage: node art/scripts/figure-views.mjs <' + Object.keys(FIGURES).join('|') + '>');
const dir = `${root}docs/art/${name}/`; mkdirSync(dir, { recursive: true });
const style = `${root}apps/web/public/art/citadel.webp`;

async function edit(prompt, refs, outPath, tries = 6) {
  const body = new FormData();
  for (const [k, v] of Object.entries({ model: 'gpt-image-2.6-sunburst', prompt, size: '1152x1536', quality: 'high' })) body.append(k, v);
  for (const r of refs) body.append('image[]', new Blob([readFileSync(r)], { type: r.endsWith('.webp') ? 'image/webp' : 'image/png' }), r.split('/').pop());
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body });
  const out = await res.json();
  // the per-minute limit is refused unbilled: wait it out, or a sibling view already paid for dies with the process
  if (res.status === 429 && tries > 1) { await new Promise((r) => setTimeout(r, 30000)); return edit(prompt, refs, outPath, tries - 1); }
  if (!out.data?.[0]?.b64_json) throw new Error(`${outPath}: ${res.status} ${out.error?.message}`);
  writeFileSync(outPath, Buffer.from(out.data[0].b64_json, 'base64'));
  console.log('ok', outPath);
}

if (fig.hero) {
  const at = (v) => `${dir}${name}-${v}.png`;
  const once = (v, prompt, refs) => existsSync(at(v)) ? null : edit(prompt, refs, at(v));
  await once('front', `Paint the full body, standing, as a character reference for 3D modelling, of ${fig.look} ${HERO_STYLE} Strict front view.`, [style]);
  const same = 'The image is the approved full-body front reference of a character. Paint the SAME person, same face, costume, colours, proportions, height and scale, same A-pose with empty hands, same plain flat mid-grey background and bright even studio light, for a 3D modelling turnaround.';
  if (stage === 'turn') await Promise.all([
    once('back', `${same} Strict BACK view, seen from directly behind. No weapon and no shield on the back.`, [at('front')]),
    once('left', `${same} Strict side PROFILE view of the LEFT side, facing the LEFT of the image, exactly 90 degrees; both feet flat.`, [at('front')]),
    once('right', `${same} Strict side PROFILE view of the RIGHT side, facing the RIGHT of the image, exactly 90 degrees; both feet flat.`, [at('front')]),
  ]);
  if (stage === 'portrait') await once('portrait', 'The first image is the approved full-body reference of a character; the second is an approved portrait of another hero, for STYLE ONLY. Paint a square-composed bust portrait of the FIRST character, exactly the same person and costume, filling the frame from the chest up, face lit and centred in the upper half, same rich painterly dark-fantasy finish and moody coloured backdrop as the second image. No text, no frame.', [at('front'), `${root}apps/web/public/art/hero-1.webp`]);
} else if (!fig.turn) {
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
