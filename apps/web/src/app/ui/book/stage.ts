import type { Beat } from '@aoth/game-core';

/** I: left edge. D: right edge. C: alone in the middle. */
export type Side = 'I' | 'D' | 'C';
export interface Stage { seats: { who: string; side: Side }[]; speaker?: string }

/**
 * Who is on the page after these lines: at most one portrait per side, the last to speak from it. A line without a side
 * keeps the speaker where they were, or puts them opposite the last voice. Narration leaves everybody listening, and so does the Hollow.
 */
export function stageOf(beats: readonly Beat[]): Stage {
  let seats: Stage['seats'] = [], last: Side = 'D';
  for (const { who, pos } of beats) {
    if (!who || who === 'hueco') continue;
    const side: Side = pos ?? seats.find((s) => s.who === who)?.side ?? (last === 'I' ? 'D' : 'I');
    seats = [...(side === 'C' ? [] : seats.filter((s) => s.who !== who && s.side !== side && s.side !== 'C')), { who, side }];
    last = side;
  }
  return { seats, speaker: beats.at(-1)?.who };
}

/** Handwriting of each voice. The Hollow borrows the one of whoever said the words first (Beat.echo). */
const HANDS: Record<string, string> = Object.fromEntries(Object.entries({
  court: 'bastian eldric aldous ismere ingrith sabeth', mine: 'noa jimena lope nilo orsen dorrin elias', wax: 'candela maelis vesna silvia anselmo', steel: 'kael torvald jarek sylra liss kerra runa inigo manveth martino tiso garran portero varkhul',
}).flatMap(([hand, who]) => who.split(' ').map((w) => [w, hand])));
export const handOf = (b: Beat): string | undefined => (b.who === 'hueco' ? (b.echo && HANDS[b.echo]) || 'nobody' : HANDS[b.who ?? '']);
