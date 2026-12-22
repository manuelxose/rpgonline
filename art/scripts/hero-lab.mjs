// Plays every card of the given heroes (all by default) in /dev/animation-lab and records what happened, for tools/animation-matrix.ts.
//   node art/scripts/hero-lab.mjs [hero,hero|decks]   (decks: class cards bought with XP and cards of found weapons)
//      needs the dev server (ASHES_PORT, 4200 by default) and Chrome
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const OUT = 'docs/art/qa/heroes/lab.json', only = process.argv[2]?.split(',');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const all = await (async () => { const p = await tab(); const r = await p.evaluate(() => window.__lab.roster); await p.close(); return only ?? [...r, 'decks']; })();
async function tab() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'es-ES' });
  await page.goto(`http://localhost:${process.env.ASHES_PORT || 4200}/dev/animation-lab`);
  await page.waitForFunction(() => window.__lab?.board);
  return page;
}
// two tabs at once: a few minutes for the sixteen
const queue = [...all], rows = [];
await Promise.all([0, 1].map(async () => { const p = await tab(); for (let h; (h = queue.shift());) rows.push(...await p.evaluate((x) => x === 'decks' ? window.__lab.playDecks(2) : window.__lab.playAll([x], 2), h)); await p.close(); }));
await browser.close();
mkdirSync('docs/art/qa/heroes', { recursive: true });
const kept = only && existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')).filter((r) => !only.includes(r.hero) && !rows.some((x) => x.hero === r.hero && x.ability === r.ability)) : [];
writeFileSync(OUT, JSON.stringify([...kept, ...rows].sort((a, b) => a.hero.localeCompare(b.hero)), null, 1));
for (const r of rows.filter((x) => x.error)) console.log(r.hero, r.ability, r.error);
console.log(rows.length, 'cartas');
