// In-game captures of a Blender set piece at the four quality presets (acceptance evidence for ashes-environments).
// Needs the dev server (ASHES_PORT, default 4200). Usage: node art/scripts/setpiece-capture.mjs [x y yaw dist]
//   defaults frame the Crypt entrance ossuary (north wall, cells 4..6): node art/scripts/setpiece-capture.mjs 5.5 13.2 0 6.5
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const PORT = process.env.ASHES_PORT || '4200';
const [x = 5.5, y = 13.2, yaw = 0, dist = 6.5] = process.argv.slice(2).map(Number);

const output = fileURLToPath(new URL('../../test-results/setpiece/', import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5, locale: 'es-ES' });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(new RegExp(`^ws://localhost:${PORT}/`), () => {});
await page.goto(`http://localhost:${PORT}/`);
const intro = page.getByTestId('intro');
if (await intro.count()) { await page.waitForFunction(() => !document.querySelector('[data-testid="intro"]')?.disabled); await intro.click(); await intro.waitFor({ state: 'detached' }).catch(() => {}); }
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board);
await page.addStyleTag({ content: '* { visibility: hidden !important } canvas { visibility: visible !important }' });
for (const quality of ['low', 'medium', 'high', 'ultra']) {
  const info = await page.evaluate(async ({ quality, x, y, yaw, dist }) => {
    const g = window.__aoth.game, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    g.settings.patch({ quality: quality === 'low' ? 'medium' : 'low' }); await sleep(300);
    g.settings.patch({ quality }); await sleep(4000); // set pieces stream in after the board
    const b = g.board; b.yaw = yaw; await b.focusOn({ x, y }, true, dist); await sleep(1500);
    const set = b.art.pieces.filter((p) => p.mesh.name.startsWith('GEO-'));
    return { quality, pieces: set.length, visible: set.filter((p) => p.mesh.visible).length, lod: set[0]?.mesh.name.includes('lod1') ? 'LOD1' : 'LOD0',
      ktx2: set.some((p) => p.mesh.material.map?.isCompressedTexture), calls: b.renderer.info.render.calls, tris: b.renderer.info.render.triangles };
  }, { quality, x, y, yaw, dist });
  await page.screenshot({ path: `${output}${quality}.png` });
  console.log(JSON.stringify(info));
}
if (errors.length) console.log('console errors:', errors.join('\n'));
await browser.close();
