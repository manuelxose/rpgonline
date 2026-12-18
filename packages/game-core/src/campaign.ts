import type { CampaignState, GameState } from './types';
import { createGame, partyOf } from './engine';
import { HERO_IDS } from './content/units';
import { startingLoadout } from './content/items';
import { CRYPT_MAP } from './content/crypt';
import { FORGES_MAP } from './content/forges';
import { SANCTUM_MAP } from './content/sanctum';

/** «La Campaña de las Cenizas»: dungeons in order. */
export const CAMPAIGN_MAPS = [CRYPT_MAP.id, FORGES_MAP.id, SANCTUM_MAP.id] as const;

export function startCampaign(opts: { seed: number; owners: Record<string, string> }): GameState {
  const party = Object.fromEntries(HERO_IDS.map((h) => [h, { level: 1, upgrades: [], ...startingLoadout(h) }]));
  return createGame({ ...opts, mapId: CAMPAIGN_MAPS[0], campaign: { index: 0, party, pending: [], history: [] } });
}

export const canAdvanceCampaign = (s: GameState): boolean =>
  !!s.campaign && s.phase === 'victory' && s.campaign.index < CAMPAIGN_MAPS.length - 1;

export const isCampaignComplete = (s: GameState): boolean =>
  !!s.campaign && s.phase === 'victory' && s.campaign.index === CAMPAIGN_MAPS.length - 1;

/** After a victory: every hero levels up and the party, with its gear, camps at the entrance of the next dungeon. */
export function advanceCampaign(s: GameState, seed: number): GameState {
  if (!canAdvanceCampaign(s)) throw new Error('No hay una mazmorra siguiente.');
  const party = partyOf(s);
  for (const p of Object.values(party)) p.level++;
  const campaign: CampaignState = {
    index: s.campaign!.index + 1, party, pending: [...HERO_IDS],
    history: [...s.campaign!.history, { mapId: s.mapId, rounds: s.round }],
  };
  const next = createGame({ seed, owners: s.owners, mapId: CAMPAIGN_MAPS[campaign.index], campaign, phase: 'camp' });
  next.revision = s.revision + 1; // monotonic so clients never drop it as stale
  return next;
}

/** A saved checkpoint resumes at the entrance of its dungeon (in camp if upgrades were still pending). */
export function resumeCampaign(opts: { seed: number; owners: Record<string, string>; campaign: CampaignState }): GameState {
  const c = opts.campaign;
  const mapId = CAMPAIGN_MAPS[c.index];
  if (!mapId) throw new Error('Campaña guardada no válida.');
  return createGame({ seed: opts.seed, owners: opts.owners, mapId, campaign: c, phase: c.pending.length ? 'camp' : undefined });
}

/** After a defeat: the same dungeon again, with the party exactly as it entered it. */
export function retryDungeon(s: GameState, seed: number): GameState {
  if (!s.campaign) throw new Error('No es una partida de campaña.');
  const next = createGame({ seed, owners: s.owners, mapId: s.mapId, campaign: { ...s.campaign, pending: [] } });
  next.revision = s.revision + 1;
  return next;
}
