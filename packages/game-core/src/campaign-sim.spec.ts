import { describe, expect, it } from 'vitest';
import { ASHES_BOOK, decided, relicOwner, restoreBook, simulateCampaign, startBook, type Victor } from './index';

const run = (winners: Victor[], seed = 11) => simulateCampaign(ASHES_BOOK, startBook(ASHES_BOOK, seed), decided(winners));

describe('a whole campaign', () => {
  it.each(['heroes', 'hollow'] as const)('reaches its end with %s winning every mission, and its relics with whoever won them', (by) => {
    const { visits, end } = run([by]);
    expect([end.phase, visits.every((v) => v.by === by)]).toEqual(['end', true]);
    const relics = visits.flatMap((v) => (v.account.relics ?? []).map((r) => r.id));
    expect(relics.length).toBeGreaterThanOrEqual(6);
    expect(new Set(relics).size).toBe(relics.length);
    expect(relics.every((id) => relicOwner(end, id) === by)).toBe(true);
    expect(new Set(end.ledger!.map((t) => t.id)).size).toBe(end.ledger!.length);
    expect(end.ledger!.reduce((gold, t) => { expect(t.gold[0], t.id).toBeGreaterThanOrEqual(0); expect(t.gold[1], t.id).toBeGreaterThanOrEqual(0); return gold + t.gold[1] - t.gold[0]; }, 0)).toBeLessThan(3000);
    expect(restoreBook(ASHES_BOOK, JSON.parse(JSON.stringify(end)))).not.toBeNull();
  });
  it('is the same again from the same seed, and changes nothing it was given', () => {
    const start = startBook(ASHES_BOOK, 5), before = JSON.stringify(start), a = simulateCampaign(ASHES_BOOK, start, decided(['heroes', 'hollow'])), b = simulateCampaign(ASHES_BOOK, start, decided(['heroes', 'hollow']));
    expect(a).toEqual(b);
    expect(JSON.stringify(start)).toBe(before);
  });
});
