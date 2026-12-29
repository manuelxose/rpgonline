import { expect, test as base, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

/** The owner's narrator voice is generated locally and kept out of git (docs/NARRACION.md): a clean checkout lacks it. */
const NARRATION = 'apps/web/public/assets/narration/ashes/es/';
export const ownerVoicePresent = Object.values(JSON.parse(readFileSync(NARRATION + 'manifest.json', 'utf-8')).cues as Record<string, { profile: string; src: string }>)
  .every((c) => c.profile !== 'owner' || existsSync(NARRATION + c.src));
/** The figures' lines (art/scripts/bark_build.py) stay out of git too, and the index may name some that are gone: those stay as text. */
const missingBark = (url: string) => { const f = /\/(assets\/voice\/es\/[\w.-]+)/.exec(url)?.[1]; return !!f && !existsSync('apps/web/public/' + f); };
/** The browser's 404 for one of those absent recordings: the game falls back to text, so it is not an error. */
export const missingOwnerVoice = (m: ConsoleMessage) => (!ownerVoicePresent && /\/narration\/.*\.owner\.v\d+\.ogg/.test(m.location().url)) || missingBark(m.location().url);

/** The loading screen has its own tests (intro.spec.ts); the rest start at the title. */
export const skipIntro = (context: BrowserContext) => context.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
export const test = base.extend({ context: async ({ context }, use) => { await skipIntro(context); await use(context); } });
import { botCommand, HERO_IDS, UNIT_DEFS, type GameCommand, type GameState, type HeroId } from '../packages/game-core/src/index';

/** Snapshot the client currently shows (already redacted by the server / local session). */
export function view(p: Page): Promise<GameState | null> {
  return p.evaluate(() => (window as any).__aoth?.game?.view() ?? null);
}

/** Wait until the presenter finished animating the latest update. The ending of a section waits to be read, and the player's dice to be thrown: whoever only wants the table goes on at once. */
export async function idle(p: Page, timeout = 90_000) {
  await p.waitForFunction(() => { const g = (window as any).__aoth?.game; if (g?.presenterRef()?.interlude()) g.goOn(); g?.presenterRef()?.throwDice(); return !!g?.view() && !g.busy(); }, null, { timeout });
}

export async function send(p: Page, cmd: GameCommand) {
  await p.evaluate((c) => (window as any).__aoth.game.send(c), cmd);
}

/** Make dice/animations fast so long playthroughs stay within CI time. Must run before the app boots. */
export async function fastSettings(p: Page) {
  // Ignore live-reload notifications during long campaigns. Game sockets use port 2567.
  await p.routeWebSocket(new RegExp(`^ws://localhost:${process.env['ASHES_PORT'] || '4200'}/`),()=>{});
  await p.addInitScript(() => {
    const k = 'aoth.settings.v1';
    const cur = JSON.parse(localStorage.getItem(k) ?? '{}');
    localStorage.setItem(k, JSON.stringify({ ...cur, diceSpeed: 'skip', music: 0, effects: 0, ambience: 0 }));
  });
}

export function liveBoss(s: GameState) {
  return Object.values(s.units).find((u) => UNIT_DEFS[u.defId]?.boss && !u.dead) ?? null;
}

/** What the heuristic bot would do now, thinking only about the hero whose turn it is. */
export function nextCommand(s: GameState): { acting?: HeroId; cmd: GameCommand } {
  const acting = s.activeHeroId ?? HERO_IDS.find((h) => { const u = s.units[h]; return u && !u.activated && !u.downed && !u.statuses.some((x) => x.id === 'stunned'); });
  if (s.levy?.by && !s.levy.spent) { const cmd = botCommand(s); if (cmd?.type === 'order' || cmd?.type === 'dismiss') return { acting: s.levy.by as HeroId, cmd }; } // those who fight for the heroes
  if (!acting) return { cmd: { type: 'endRound' } };
  const units = { ...s.units }; // present the others as already activated
  for (const h of HERO_IDS) if (h !== acting && units[h]) units[h] = { ...units[h]!, activated: true };
  const cmd = botCommand({ ...s, units, activeHeroId: acting === s.activeHeroId ? acting : s.activeHeroId });
  return { acting, cmd: !cmd || cmd.type === 'endRound' ? { type: 'endActivation', heroId: acting } : cmd };
}

/**
 * Plays the game through the real client UI path (GameComponent.send → session → server/local engine),
 * choosing each command with the same heuristic bot the simulator uses. `owner(heroId)` picks the page that
 * owns a hero, so in multiplayer every player only ever commands their own hero.
 */
export async function playUntilOver(pages: Page[], owner: (heroId: string) => Page, host: Page, maxCommands = 900, watch?: (s: GameState) => Promise<void>) {
  let sent = 0;
  while (sent < maxCommands) {
    await idle(host);
    const s = (await view(host))!;
    if (s.phase === 'victory' || s.phase === 'defeat') return { state: s, commands: sent };
    if (s.phase !== 'heroes') { await host.waitForTimeout(150); continue; }
    await watch?.(s);
    const { acting, cmd } = nextCommand(s), page = acting ? owner(acting) : host;
    const before = s.revision;
    await send(page, cmd);
    sent++;
    // taken or refused is read from the session: what is on screen waits for a whole monsters' turn, which can outlast any limit
    const moved = await page.waitForFunction((r) => ((window as any).__aoth?.game?.session.latest()?.revision ?? 0) > r, before, { timeout: 15_000 }).then(() => true, () => false);
    if (!moved && acting) {
      // command was refused (e.g. the bot reasoned on redacted info): close this activation and continue
      await send(page, { type: 'endActivation', heroId: acting });
      sent++;
    }
    for (const p of pages) await idle(p);
  }
  throw new Error(`game did not finish within ${maxCommands} commands`);
}

export async function expectSameRevision(pages: Page[]) {
  await expect.poll(async () => new Set(await Promise.all(pages.map(async (p) => (await view(p))?.revision))).size, { timeout: 20_000 }).toBe(1);
}

/** Jumps to the bells as a book saved before Chapter I would open there: the map comes next. The chapter has a test of its own. */
export const skipChapter = (p: Page) => p.evaluate(() => {
  const { service } = (window as any).__aothBook, b = service.prog();
  service.save({ ...b, rev: b.rev + 1, scene: 'prologue_bells', chosen: undefined, journal: [...b.journal, { kind: 'scene', scene: 'prologue_bells' }] });
});

/** What the heroes' entrance has left on the board: the `dressed` still wear its materials, which draw nothing until it plays. */
export function entrance(p: Page) {
  return p.evaluate(async () => {
    const { game } = (window as any).__aoth, board = game.board, dressed: string[] = [];
    await game.staged.ready;
    for (const [id, v] of board.units as Map<string, any>) v.mini.root.traverse((o: any) => { if (o.isMesh && !dressed.includes(id) && o.material.customProgramCacheKey().startsWith('arrival:')) dressed.push(id); });
    return { pending: !!board.arrival, held: board.held.size, dressed };
  });
}
