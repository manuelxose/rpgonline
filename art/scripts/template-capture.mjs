// Captures one of the world creator's starting points as the creator itself would play it: opens the editor, loads the option, presses play.
// node art/scripts/template-capture.mjs <option: __tpl_dungeon, __blank…> <name> [x,y,dist,yawSteps,pitch]...   → test-results/levels/tpl-<name>-<i>.jpg
import { chromium } from '@playwright/test';
const [option = '__tpl_dungeon', name = 'dungeon', ...shots] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto(`http://localhost:${port}`);
  await page.getByTestId('open-editor').click();
  await page.getByTestId('ed-load').selectOption(option);
  if (process.env.EDITOR_SHOT) await page.screenshot({ path: `test-results/levels/tpl-${name}-editor.jpg`, quality: 85 });
  await page.getByTestId('ed-play').click();
  await page.waitForFunction(() => window.__aoth?.game?.board?.map.def.id === 'editor_draft' && !window.__aoth.game.busy());
  await page.addStyleTag({ content: '* { visibility: hidden } canvas.board-canvas { visibility: visible }' });
  await page.evaluate(() => { const b = window.__aoth.game.board; b.fog.fill(2); b.matricesDirty = true; b.setOverlay([]); });
  await page.waitForTimeout(2500);
  for (const [i, shot] of (shots.length ? shots : ['12,10,28,0,0.9']).entries()) {
    const [x, y, dist, yaw, pitch] = shot.split(',').map(Number);
    await page.evaluate(({ x, y, dist, yaw, pitch }) => { const b = window.__aoth.game.board; b.yaw = Math.PI / 4 + (yaw || 0) * Math.PI / 2; b.yawIndex = yaw || 0; b.updateCutaway(true); if (pitch) b.pitch = pitch; b.focusOn({ x, y }, true, dist || 18); }, { x, y, dist, yaw, pitch });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/levels/tpl-${name}-${i}.jpg`, quality: 88 });
  }
  console.log(errors.length ? 'errores: ' + errors.slice(0, 5).join('\n') : 'sin errores');
} finally { await browser.close(); }
