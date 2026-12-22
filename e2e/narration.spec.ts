import { expect, type Page } from '@playwright/test';
import { ownerVoicePresent, skipChapter, test } from './helpers';

test.skip(!ownerVoicePresent, 'the narrator recordings are generated locally (art/scripts/narration_build.py) and not in git');

// Narration of the campaign book: recording per scene, text following the voice, controls, and two readers at once.
// The prologue is recorded with the final narrator (profile `owner`, docs/NARRACION.md §5).

type Narr = { state: string; time: number; cue: string | null; volume: number; paragraphs: number };
const narr = (p: Page): Promise<Narr> => p.evaluate(() => {
  const n = (window as any).__aothNarration;
  return { state: n.state(), time: n.time(), cue: n.cue()?.id ?? null, volume: n.player.volume, paragraphs: document.querySelectorAll('.pages [data-testid=scene] .text p').length };
});
/** Jumps inside the recording, as if that much had been listened to. */
const seek = (p: Page, t: number) => p.evaluate((t) => { (window as any).__aothNarration.player.currentTime = t; }, t);
const quietTable = (p: Page) => p.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('aoth.settings.v1', JSON.stringify({ music: 0, effects: 0, ambience: 0, voice: 0.7 }));
});
async function openBook(p: Page) {
  await p.getByTestId('campaign-book').click();
  await p.getByTestId('book-open').click();
  await expect(p.getByTestId('mark-now')).toBeVisible();
  await expect(p.locator('.leaf')).toHaveCount(0);
}
const scene = (p: Page) => p.locator('.pages [data-testid=scene]');

test('el prólogo se narra con el texto sincronizado y los controles funcionan', async ({ page }) => {
  await quietTable(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await openBook(page);

  await expect(scene(page)).toHaveAttribute('data-scene', 'prologue');
  await expect.poll(async () => (await narr(page)).state).toBe('playing');
  expect((await narr(page)).cue).toBe('prologue');
  expect(await page.evaluate(() => (window as any).__aothNarration.cue().profile)).toBe('owner');
  await expect(page.locator('.pages').getByTestId('voice-temporary')).toHaveCount(0);
  expect((await narr(page)).volume).toBeCloseTo(0.7, 2);
  expect((await narr(page)).paragraphs).toBe(1);

  // the second paragraph appears when the voice reaches it, not before
  const second = await page.evaluate(() => (window as any).__aothNarration.cue().beats[1][0] as number);
  await seek(page, second - 1);
  await page.waitForTimeout(600);
  expect((await narr(page)).paragraphs).toBe(1);
  await seek(page, second + 0.2);
  await expect.poll(async () => (await narr(page)).paragraphs).toBe(2);

  // the text can be hidden without stopping the voice
  await page.locator('.pages').getByTestId('subtitles').click();
  await expect.poll(async () => (await narr(page)).paragraphs).toBe(0);
  expect((await narr(page)).state).toBe('playing');
  await page.locator('.pages').getByTestId('subtitles').click();
  await expect.poll(async () => (await narr(page)).paragraphs).toBe(2);

  // pause and resume
  await page.locator('.pages').getByTestId('pause').click();
  await expect.poll(async () => (await narr(page)).state).toBe('paused');
  const t = (await narr(page)).time;
  await page.waitForTimeout(800);
  expect((await narr(page)).time).toBeCloseTo(t, 1);
  await page.locator('.pages').getByTestId('pause').click();
  await expect.poll(async () => (await narr(page)).state).toBe('playing');

  // narrator volume is its own control
  await page.getByTestId('book-sound').click();
  await page.getByTestId('voice-volume').fill('0.3');
  await expect.poll(async () => (await narr(page)).volume).toBeCloseTo(0.3, 2);

  // replay from the beginning
  await page.locator('.pages').getByTestId('replay').click();
  await expect.poll(async () => (await narr(page)).time).toBeLessThan(2);
  expect((await narr(page)).state).toBe('playing');

  // skip: whole page at once, voice stops
  await page.locator('.pages').getByTestId('tell-all').click();
  await expect.poll(async () => (await narr(page)).state).toBe('idle');
  await expect.poll(async () => (await narr(page)).paragraphs).toBe(3);

  // next page: Chapter I has no recordings yet, so the narrator stays silent (the book ignores clicks for 350 ms after a page changes)
  await page.waitForTimeout(400);
  await page.locator('.pages').getByTestId('book-next').click();
  await expect(scene(page)).toHaveAttribute('data-scene', 'c1_lead');
  expect((await narr(page)).state).toBe('idle');

  // a page with its own recording, never two at once
  await skipChapter(page);
  await expect(scene(page)).toHaveAttribute('data-scene', 'prologue_bells');
  await expect.poll(async () => (await narr(page)).cue).toBe('prologue_bells');
  expect(await page.evaluate(() => [...document.querySelectorAll('audio')].filter((a) => !a.paused).length)).toBe(0); // the narrator is the only player, outside the DOM

  // narration off: silent at once, and the text paces itself
  await page.getByTestId('narration-on').uncheck();
  await expect.poll(async () => (await narr(page)).state).toBe('idle');
  await expect(page.locator('.pages').getByTestId('replay')).toHaveCount(0);
  await expect.poll(async () => (await narr(page)).paragraphs, { timeout: 15_000 }).toBe(3);
  expect(errors).toEqual([]);
});

test('dos lectores de la misma campaña: cada uno oye la página en la que está el grupo', async ({ context }) => {
  const a = await context.newPage(), b = await context.newPage();
  for (const p of [a, b]) await quietTable(p);
  await a.goto('/');
  await openBook(a);
  await b.goto('/');
  await openBook(b);
  await expect(scene(b)).toHaveAttribute('data-scene', 'prologue');
  await expect.poll(async () => (await narr(b)).cue).toBe('prologue');

  // A turns the page: B follows and its narrator switches, without the old scene still speaking
  await a.locator('.pages').getByTestId('tell-all').click();
  await a.waitForTimeout(400);
  await skipChapter(a);
  await expect(scene(a)).toHaveAttribute('data-scene', 'prologue_bells');
  await expect(scene(b)).toHaveAttribute('data-scene', 'prologue_bells');
  await expect.poll(async () => (await narr(b)).cue).toBe('prologue_bells');
  expect((await narr(b)).paragraphs).toBe(1);

  // a late click of B meant for the old page does not move the campaign twice
  const rev = await a.evaluate(() => (window as any).__aothBook.service.prog().rev);
  await expect.poll(() => b.evaluate(() => (window as any).__aothBook.service.prog().rev)).toBe(rev);
});
