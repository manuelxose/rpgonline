// Provisional plates of the specializations: each card's own emblem engraved on vellum, one frame and ink per specialization.
// They are ART_PENDING, not final illustrations: the painted ones replace these files under the same names.
//   pnpm exec tsx art/scripts/spec-plates.mjs [id…]
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { SPEC_GLYPHS } from '../../apps/web/src/app/ui/spec-glyphs.ts';
import { CLASSES, ITEMS } from '../../packages/game-core/src/index.ts';

const OUT = new URL('../../apps/web/public/assets/illustrations/', import.meta.url);
/** Ink, second ink and how many sides the frame has. */
const LOOK = {
  reaper: ['#7a1f1c', '#c4622d', 4], bastion: ['#2f3f57', '#8fa3bd', 6], breaker: ['#6b2d12', '#c9762f', 3],
  sealwright: ['#8a4a10', '#e09a3c', 5], ashkeeper: ['#46403d', '#9c958c', 7], veilwright: ['#3b3a7d', '#8f8fe0', 8],
  watcher: ['#2f5a34', '#7fae6a', 5], gloomweaver: ['#3f2f5c', '#8a76b0', 9], veinseeker: ['#70571a', '#d8b04a', 6],
  embermediator: ['#1f5c55', '#6fc0ae', 8], lightwarden: ['#8a6414', '#e6c05a', 12], echochronicler: ['#74421a', '#d29a4c', 10],
  dawnsmith: ['#8a3a10', '#ff8a2a', 8], sunreaper: ['#7d5a08', '#f2b824', 12], lastcaller: ['#1d5673', '#4fb4ec', 6], greyknight: ['#4b4a45', '#b8ae96', 4],
};
const specOf = (id) => Object.values(CLASSES).find((k) => [k.basic, ...k.deck.map((d) => d.ability), ...k.gear, ...k.gear.map((g) => ITEMS[g].classSkill)].includes(id)).id;

function plate(id) {
  const [ink, tint, sides] = LOOK[specOf(id)], gear = id in ITEMS;
  const ring = (r, turn = 0) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * 2 * Math.PI - Math.PI / 2 + turn; return `${256 + r * Math.cos(a)},${256 + r * Math.sin(a)}`; }).join(' ');
  const rays = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI, r = i % 3 ? 232 : 246; return `M${256 + 214 * Math.cos(a)} ${256 + 214 * Math.sin(a)}L${256 + r * Math.cos(a)} ${256 + r * Math.sin(a)}`; }).join('');
  const glyph = (stroke, width, extra = '') => `<path d="${SPEC_GLYPHS[id]}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="v" cx=".45" cy=".4" r=".8"><stop offset="0" stop-color="#f3e6c6"/><stop offset=".62" stop-color="#dcc492"/><stop offset="1" stop-color="#8d6a3a"/></radialGradient>
    <radialGradient id="t"><stop offset="0" stop-color="${tint}" stop-opacity=".62"/><stop offset="1" stop-color="${tint}" stop-opacity=".12"/></radialGradient>
    <filter id="g" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .18  0 0 0 0 .07  .9 0 0 0 -.33"/></filter>
    <filter id="r" x="-.1" y="-.1" width="1.2" height="1.2"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
    <pattern id="h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0H7" stroke="${ink}" stroke-width="1.500" opacity=".5"/></pattern>
  </defs>
  <rect width="512" height="512" fill="url(#v)"/><rect width="512" height="512" filter="url(#g)"/>
  <g filter="url(#r)">
    <circle cx="256" cy="256" r="206" fill="url(#t)"/><path d="${rays}" stroke="${ink}" stroke-width="2.500" opacity=".7"/>
    <circle cx="256" cy="256" r="206" fill="url(#h)" opacity=".5"/>
    <polygon points="${ring(206)}" fill="${gear ? 'none' : '#f0dfb6'}" fill-opacity=".66" stroke="${ink}" stroke-width="4"/>
    <polygon points="${ring(206, Math.PI / sides)}" fill="${gear ? '#f0dfb6' : 'none'}" fill-opacity=".66" stroke="${ink}" stroke-width="2"/>
    <circle cx="256" cy="256" r="206" fill="none" stroke="${ink}" stroke-width="5"/>
    <g transform="translate(94 94) scale(13.500)">${glyph('#fbf0d2', 2.6)}${glyph(ink, 1.55)}${glyph(tint, .42, 'opacity=".95"')}</g>
  </g>
  <rect x="9" y="9" width="494" height="494" fill="none" stroke="${ink}" stroke-width="3" opacity=".75"/><rect x="17" y="17" width="478" height="478" fill="none" stroke="${ink}" stroke-width="1.200" opacity=".6"/></svg>`;
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SPEC_GLYPHS);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const page = await browser.newPage();
for (const id of ids) {
  const url = await page.evaluate(async (svg) => {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await im.decode();
    const c = new OffscreenCanvas(256, 256);
    c.getContext('2d').drawImage(im, 0, 0, 256, 256);
    const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: .82 })).arrayBuffer());
    let s = ''; for (const x of b) s += String.fromCharCode(x);
    return btoa(s);
  }, plate(id));
  writeFileSync(new URL(`${id}.webp`, OUT), Buffer.from(url, 'base64'));
}
await browser.close();
console.log(`${ids.length} plates`);
