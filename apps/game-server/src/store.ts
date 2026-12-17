import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { CampaignState } from '@aoth/game-core';

/**
 * Campaign checkpoints on disk (node:sqlite, built into Node 24: no service to install).
 * shortcut: one local file, one table; move behind PostgreSQL if several servers must share saves.
 */
export class CampaignStore {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      checkpoint TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
  }

  save(id: string, checkpoint: CampaignState) {
    this.db.prepare('INSERT INTO campaigns (id, checkpoint, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET checkpoint = excluded.checkpoint, updated_at = excluded.updated_at')
      .run(id, JSON.stringify(checkpoint), Date.now());
  }

  load(id: string): CampaignState | null {
    const row = this.db.prepare('SELECT checkpoint FROM campaigns WHERE id = ?').get(id) as { checkpoint: string } | undefined;
    if (!row) return null;
    try { return JSON.parse(row.checkpoint) as CampaignState; } catch { return null; }
  }

  remove(id: string) { this.db.prepare('DELETE FROM campaigns WHERE id = ?').run(id); }

  close() { this.db.close(); }
}
