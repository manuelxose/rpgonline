import { describe, expect, it } from 'vitest';
import {
  ABILITIES, CONTENT_EN, HERO_IDS, ITEMS, MAPS, MESSAGES, STATUS_INFO, UNIT_DEFS, applyCommand, autoplay,
  contentText, createGame, renderMsg, type GameState, type LogEntry,
} from './index';

const SPANISH = /[áéíóúñ¿¡]|\b(el|la|los|las|del|que|usa|contra|ataque|ronda)\b/i;
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('every message exists in English with the same placeholders', () => {
    for (const [k, es] of Object.entries(MESSAGES.es)) {
      const en = MESSAGES.en[k as keyof typeof MESSAGES.en];
      expect(en, k).toBeTruthy();
      expect(placeholders(en), k).toEqual(placeholders(es));
    }
  });

  it('every unit, ability, item, status, map, area and objective has English text', () => {
    for (const [id, u] of Object.entries(UNIT_DEFS)) {
      const en = CONTENT_EN.units[id];
      expect(en?.name && en.title && en.role && en.lore, id).toBeTruthy();
      if (u.defenseLabel) expect(en!.defenseLabel, id).toBeTruthy();
      if (u.bossText) expect(Object.keys(en!.bossText ?? {}).sort(), id).toEqual(Object.keys(u.bossText).sort());
    }
    for (const id of Object.keys(ABILITIES)) expect(CONTENT_EN.abilities[id]?.description, id).toBeTruthy();
    for (const id of Object.keys(ITEMS)) expect(CONTENT_EN.items[id]?.description, id).toBeTruthy();
    for (const id of Object.keys(STATUS_INFO)) expect(CONTENT_EN.statuses[id]?.description, id).toBeTruthy();
    for (const m of Object.values(MAPS)) {
      const en = CONTENT_EN.maps[m.id];
      expect(en?.name && en.intro, m.id).toBeTruthy();
      for (const a of m.areas) expect(en!.areas[a.id], `${m.id}/${a.id}`).toBeTruthy();
      for (const o of m.objectives) expect(en!.objectives[o.id], `${m.id}/${o.id}`).toBeTruthy();
      for (const [id, t] of Object.entries(m.mission?.encounter?.texts ?? {})) expect(t.es && t.en, `${m.id}/${id}`).toBeTruthy();
    }
    expect(contentText('en', 'area:hollow_sanctum/choir')).toBe('The Choir of Echoes');
    expect(contentText('es', 'area:hollow_sanctum/choir')).toBe('El Coro de Ecos');
  });

  it('a chronicle of the three first dungeons renders in both languages: Spanish equals the stored text, English has no Spanish left', () => {
    const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));
    const lines: LogEntry[] = [];
    for (const mapId of ['crypt_of_ashes', 'drowned_forges', 'hollow_sanctum']) {
      const s: GameState = createGame({ seed: 1, owners, mapId });
      lines.push(...s.log);
      for (const e of autoplay(s, { maxCommands: 2000 }).events) if (e.type === 'log') lines.push(e.entry);
    }
    expect(lines.length).toBeGreaterThan(200);
    const keys = new Set<string>();
    for (const l of lines) {
      expect(l.msg, l.text).toBeTruthy();
      keys.add(l.msg!.key);
      expect(renderMsg('es', l.msg!)).toBe(l.text);
      const en = renderMsg('en', l.msg!);
      expect(en, en).not.toMatch(SPANISH);
      expect(en, en).not.toContain('{');
    }
    expect(keys.size).toBeGreaterThan(20);
  }, 30_000);

  it('a refused command carries a message both languages can render', () => {
    const s = createGame({ seed: 1, owners: Object.fromEntries(HERO_IDS.map((h) => [h, 'p1'])) });
    const r = applyCommand(s, 'p2', { type: 'endActivation', heroId: 'kael' });
    expect(r.ok).toBe(false);
    expect(renderMsg('es', r.errorMsg!)).toBe(r.error);
    expect(renderMsg('en', r.errorMsg!)).toBe('That hero is not yours.');
  });
});
