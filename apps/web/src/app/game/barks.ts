import { signal } from '@angular/core';
import { UNIT_DEFS } from '@aoth/game-core';
import { unitName } from '../core/i18n';
import type { Settings } from '../core/settings';

const BASE = 'assets/voice/';
/** Figures that share another's voice. */
const SAME: Record<string, string> = { seradyn_echo: 'seradyn', seradyn_herald: 'seradyn' };
const QUIET_MS = 5000;

export type Situation = 'select' | 'attack' | 'heroic' | 'kill' | 'miss' | 'hurt' | 'low' | 'down' | 'ally' | 'revived' | 'heal' | 'loot' | 'trap' | 'boss' | 'victory' | 'spot' | 'phase' | 'death';
type Lines = Record<string, Partial<Record<Situation, [es: string, en: string][]>>>;

/**
 * What the figures say as things happen. Texts live in assets/voice/lines.json and recordings are made beforehand (art/scripts/bark_build.py);
 * a line without a recording, or in English, is only read. One figure speaks at a time, and never holds up the game.
 */
export class Barks {
  readonly speech = signal<{ who: string; text: string } | null>(null);
  private lines: Lines = {};
  private recorded: Record<string, { text: string }> = {};
  private player = typeof Audio === 'undefined' ? null : new Audio();
  private last = new Map<string, number>();
  private until = 0;
  private quiet = 0;
  private hide?: ReturnType<typeof setTimeout>;

  constructor(private settings: () => Settings, load = (f: string): Promise<unknown> => fetch(BASE + f).then((r) => (r.ok ? r.json() : {}))) {
    void load('lines.json').then((l) => (this.lines = l as Lines), () => undefined);
    void load('es/manifest.json').then((m) => (this.recorded = m as typeof this.recorded), () => undefined);
  }

  /** `must`: a big moment, said over anything else; the rest wait for silence and only come up now and then. */
  say(defId: string, situation: Situation, chance: number | 'must' = 1, name?: string) {
    const who = SAME[defId] ?? defId, options = this.lines[who]?.[situation], now = Date.now();
    if (!options?.length || (name && UNIT_DEFS[defId]?.boss)) return; // a boss's lines tell its own story, not that of whoever wears its figure
    if (chance !== 'must' && (now < this.until || now < this.quiet || Math.random() >= chance)) return;
    const key = `${who}-${situation}`, before = this.last.get(key);
    let i = Math.floor(Math.random() * options.length);
    if (i === before) i = (i + 1) % options.length;
    if (name && options[i]![0].includes('Varkhul')) i = (i + 1) % options.length; // a cultist under another name serves someone else
    this.last.set(key, i);
    const s = this.settings(), [es, en] = options[i]!, text = s.lang === 'en' ? en : es;
    const ms = 1400 + text.length * 65;
    this.until = now + ms;
    this.quiet = this.until + QUIET_MS;
    this.speech.set({ who: unitName({ defId, name }), text });
    clearTimeout(this.hide);
    this.hide = setTimeout(() => this.speech.set(null), ms);
    this.player?.pause();
    if (this.player && s.lang !== 'en' && s.voice > 0 && this.recorded[`${key}-${i}`]?.text === es) {
      this.player.src = `${BASE}es/${key}-${i}.ogg`;
      this.player.volume = Math.min(1, s.voice);
      void this.player.play().catch(() => undefined); // refused or missing: the text is still there
    }
  }

  stop() { clearTimeout(this.hide); this.player?.pause(); this.speech.set(null); }
}
