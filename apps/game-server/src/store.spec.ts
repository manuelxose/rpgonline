import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CampaignState } from '@aoth/game-core';
import { CampaignStore } from './store';

describe('CampaignStore (node:sqlite)', () => {
  it('keeps checkpoints across a reopen of the file (server restart) and deletes them', () => {
    const dir = mkdtempSync(join(tmpdir(), 'aoth-'));
    const path = join(dir, 'nested', 'aoth.sqlite');
    const cp: CampaignState = { index: 1, pending: ['kael'], history: [{ mapId: 'crypt_of_ashes', rounds: 12 }],
      party: { kael: { level: 2, upgrades: ['sword_strike'], equipment: { weapon: 'ember_blade' }, inventory: ['healing_potion'] } } };
    let store = new CampaignStore(path);
    store.save('ABCDEFGH', { ...cp, index: 0 });
    store.save('ABCDEFGH', cp); // upsert
    store.close();
    store = new CampaignStore(path);
    expect(store.load('ABCDEFGH')).toEqual(cp);
    expect(store.load('ZZZZZZZZ')).toBeNull();
    store.remove('ABCDEFGH');
    expect(store.load('ABCDEFGH')).toBeNull();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
});
