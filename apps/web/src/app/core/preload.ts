import { initPhysics } from '../render/dice-physics';

const list = (pattern: string, names: string) => names.split(' ').map((n) => pattern.replace('*', n));

/** What the title, the first pages of the book and any dungeon need, so that nothing pops in later. */
const FILES = [
  ...list('art/*.webp', 'citadel citadel-plate citadel-cloth citadel-flow citadel-light chapter-0 chapter-1 chapter-2 hero-0 hero-1 hero-2 hero-3 hero-4'),
  'assets/music/title.ogg',
  ...list('assets/campaign/*.webp', 'endpaper page-left page-right page-edge page-edge-v cover-front cover-back spine'),
  ...list('assets/textures/floors/*.webp', 'limestone-color limestone-normal limestone-roughness'),
  ...list('assets/textures/walls/*.webp', 'limestone-color limestone-normal'),
  ...list('assets/models/characters/*.glb', 'kael sylra eldric maelis hollow_guard grave_archer ashen_cultist crypt_brute varkhul goblin_archer barghest barghest-captain ash_hound hero-clips'),
  'assets/models/gear/class-gear.glb',
];
const FONTS = ['600 20px Cinzel', '400 16px "Alegreya Sans"'];

/** Brings everything into the browser cache. A file that fails or a slow line never keeps the player out: it loads when needed. */
export async function preload(progress: (done: number) => void, patience = 20_000) {
  let done = 0;
  const jobs = [
    ...FILES.map((f) => fetch(f).then((r) => r.arrayBuffer())),
    ...FONTS.map((f) => document.fonts.load(f)),
    initPhysics(),
  ].map((job) => (job as Promise<unknown>).catch(() => {}).then(() => progress(++done / (FILES.length + FONTS.length + 1))));
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, patience))]);
}
