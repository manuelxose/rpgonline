import { expect, type Page } from '@playwright/test';
import { test } from './helpers';

/** Every play and pause of the title theme, in order (the player is not in the page). */
const theme = (page: Page) => page.evaluate(() => (window as unknown as { __theme: string[] }).__theme);

/** What leaves the page for the speakers, in dB. */
const level = (page: Page) => page.evaluate(() => {
  const out = (window as unknown as { __out?: AnalyserNode }).__out, wave = new Float32Array(32768);
  out?.getFloatTimeDomainData(wave);
  return 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length + 1e-12);
});

test.use({ launchOptions: { args: ['--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required'] } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { __theme: string[] }).__theme = []);
    for (const name of ['play', 'pause'] as const) {
      const original = HTMLMediaElement.prototype[name] as () => unknown;
      (HTMLMediaElement.prototype as unknown as Record<string, unknown>)[name] = function (this: HTMLMediaElement) {
        if (this.src.endsWith('/title.ogg')) log.push(name);
        return original.call(this);
      };
    }
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: unknown, ...rest: unknown[]) => AudioNode;
    (AudioNode.prototype as unknown as { connect: typeof connect }).connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) {
        const out = new AnalyserNode(this.context, { fftSize: 32768 });
        (window as unknown as { __out: AnalyserNode }).__out = out;
        connect.call(this, out);
      }
      return connect.call(this, to, ...rest);
    };
  });
});

test('la portada se mueve y su música suena hasta entrar en la partida', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('aoth-menu-scene canvas.ready')).toBeVisible();
  await page.waitForTimeout(1500); // the fade from the still painting
  const cape = { x: 600, y: 640, width: 260, height: 260 };
  const before = await page.screenshot({ clip: cape });
  await page.waitForTimeout(700);
  expect(before.equals(await page.screenshot({ clip: cape }))).toBe(false);

  // the browser keeps it silent until the player touches something, and the page says so
  expect(await level(page)).toBeLessThan(-90);
  await page.getByTestId('sound-hint').click();
  await expect(page.getByTestId('sound-hint')).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(await level(page)).toBeGreaterThan(-32); // heard from the first bar, not only once it grows
  await page.getByTestId('new-game').click();
  await expect(page.locator('aoth-menu-scene')).toHaveCount(0);
  await expect.poll(async () => (await theme(page)).at(-1)).toBe('pause');
  expect(errors).toEqual([]);
});

test('con movimiento reducido queda la ilustración fija', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await expect(page.locator('aoth-menu-scene')).toHaveCount(0);
});

test('una partida guardada de la campaña antigua por niveles se avisa y se descarta (§20.7)', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('aoth.localSave.v1', JSON.stringify({ mapId: 'crypt_of_ashes', campaign: { index: 1, party: {}, pending: [], history: [] } }));
    }
  });
  await page.goto('/');
  await expect(page.getByTestId('toast')).toContainText('campaña antigua');
  await expect(page.getByTestId('new-campaign')).toHaveCount(0);
  await expect(page.getByTestId('continue')).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('aoth.localSave.v1'))).toBeNull();
});
