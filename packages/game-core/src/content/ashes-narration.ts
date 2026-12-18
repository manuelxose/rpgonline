import type { NarrationDirection } from '../narration';
import { ASHES_BOOK } from './ashes-book';

/** How each scene of «La Campaña de las Cenizas» is told. Text stays in ashes-book.ts; this is only performance. */
const BRIEFINGS = ['crypt', 'forges', 'sanctum', 'forest', 'vault', 'breach', 'mines', 'foundry', 'scriptorium', 'procession', 'watchtower', 'rootbridge', 'lastfire', 'throne'];

function own(id: string): Partial<NarrationDirection> | undefined {
  if (id === 'prologue') return { kind: 'campaign-intro', mood: 'ominous', rate: 0.92, pause: 1100, music: 'prologue' };
  if (id === 'prologue_bells') return { kind: 'campaign-intro', mood: 'ominous', rate: 0.92, pause: 1000, music: 'prologue' };
  if (/^act\d|^interlude$/.test(id)) return { kind: 'chapter-opening', mood: 'solemn', rate: 0.94, pause: 900 };
  if (id === 'crypt') return { kind: 'boss-intro', mood: 'grim', rate: 0.94, pause: 900 };
  if (BRIEFINGS.includes(id)) return { kind: 'dungeon-entrance', mood: 'ominous', rate: 0.95, pause: 800 };
  if (id.endsWith('_won')) return { kind: 'victory', mood: 'triumphant' };
  if (id.endsWith('_lost')) return { kind: 'defeat', mood: 'grim', rate: 0.94 };
  if (id === 'won' || id === 'lost' || id.startsWith('interlude_')) return { kind: 'chapter-ending', mood: 'solemn', rate: 0.94 };
  if (id.startsWith('ending_')) return { kind: 'epilogue', mood: 'solemn', rate: 0.9, pause: 1100, music: 'epilogue' };
  if (id === 'market') return { kind: 'merchant', mood: 'warm' };
  if (id.startsWith('camp')) return { kind: 'campsite', mood: 'warm' };
  return undefined;
}

export const ASHES_NARRATION: Record<string, Partial<NarrationDirection>> = Object.fromEntries(
  Object.keys(ASHES_BOOK.scenes).flatMap((id) => { const d = own(id); return d ? [[id, d]] : []; }),
);
