import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ASHES_BOOK, VIGIL_BOOK, BLOOD_BOOK, type CampaignBook, bookGame, bookStep, castBook, entrance, fillParty, missionReport, placeOf, restoreBook, startBook, type HeroId,
  type BookAction, type BookProgress, type GameState, type Victor,
} from '@aoth/game-core';
import { DEV } from './env';
import { localOwners, SessionService } from './session';
import { SettingsService } from './settings';

export const BOOKS = [ASHES_BOOK, VIGIL_BOOK, BLOOD_BOOK];
function slot(book: CampaignBook, key: string) {
  return book.id === ASHES_BOOK.id ? key : key + '.' + book.id;
}
const SAVE = 'aoth.book.v2';
/** Books from before the illustrated version. Read once and left in place. */
const OLD_SAVE = 'aoth.book.v1';
/** The book's own dungeon, left half-way. */
const RUN = 'aoth.bookRun.v1';
/** Copy of a book from before the catalogue of items, as it was: the way back if the new one is not wanted (docs/OBJETOS.md). */
const BEFORE_ITEMS = 'aoth.book.before-items';
/** Copy of a book that could not be read, so starting again does not destroy it. */
const DAMAGED = 'aoth.book.damaged';

function load(book: CampaignBook): BookProgress | null {
  const read = (key: string) => { try { return restoreBook(book, JSON.parse(localStorage.getItem(slot(book, key)) ?? 'null')); } catch { return null; } };
  try {
    const raw = localStorage.getItem(slot(book, SAVE)), p = read(SAVE);
    if (p && raw && !('ledger' in JSON.parse(raw)) && !localStorage.getItem(slot(book, BEFORE_ITEMS))) localStorage.setItem(slot(book, BEFORE_ITEMS), raw);
    if (p || !raw) return p ?? (book.id === ASHES_BOOK.id ? read(OLD_SAVE) : null);
    localStorage.setItem(slot(book, DAMAGED), raw);
  } catch { /* storage blocked: play without saving */ }
  return null;
}
const seed = () => (Math.random() * 2 ** 31) | 0;

/**
 * Owns the shared campaign state: the only place that calls `bookStep`, saves, and turns a finished dungeon into a result.
 * Today the authority is this browser. Online it will be the server: same reducer, same `rev` check (docs/CAMPANA.md).
 */
@Injectable({ providedIn: 'root' })
export class CampaignService {
  private session = inject(SessionService);
  readonly books = BOOKS;
  private settings = inject(SettingsService);
  private written = signal(ASHES_BOOK);
  private get saveKey() { return slot(this.written(), SAVE); }
  private get runKey() {
    // These places changed boards after books were already in play. Keep the snapshots of the old ones separate.
    const redrawn: Record<string, string> = this.written() === BLOOD_BOOK ? { rellegar: '.valley', acolito: '.islands' } : {};
    return slot(this.written(), RUN + (redrawn[this.prog()?.target ?? ''] ?? ''));
  }

  select(book: CampaignBook) {
    const p = load(book);
    this.written.set(book);
    this.prog.set(p);
    this.opened.set(p?.run?.seed ?? null);
    this.damaged.set(!p && this.stored(this.saveKey));
  }

  readonly prog = signal<BookProgress | null>(load(this.written()));
  /** The open book as its party reads it: each absent hero's part belongs to a stand-in. */
  readonly book = computed(() => { const p = this.prog(); return p ? castBook(this.written(), Object.keys(p.party)) : this.written(); });
  /** There was a saved book, but it cannot be read. */
  readonly damaged = signal(!this.prog() && this.stored(this.saveKey));
  /** Seed of the last mission opened from the book: still known after its result has been collected. */
  private opened = signal<number | null>(this.prog()?.run?.seed ?? null);
  /** The local game on the table is a mission of the book. */
  readonly atTable = computed(() => this.session.localSeed() !== null && this.session.localSeed() === this.opened());
  /** The dungeon in progress is saved and can be resumed. One left half-way on a board the mission has since changed for its own starts again. */
  resumable(): boolean {
    const run = this.prog()?.run, saved = run && this.session.savedGame(this.runKey);
    return !!saved && saved.seed === run.seed && (saved.firstMapId ?? saved.mapId) === placeOf(this.book(), run.mission).mapId;
  }
  private stored(key: string) { try { return !!localStorage.getItem(key); } catch { return false; } }

  constructor() {
    this.session.finished$.subscribe((s) => this.collect(s));
    // another tab turned a page: follow it, so two tabs never write over each other
    addEventListener('storage', (e) => { if (e.key === this.saveKey) this.prog.set(load(this.written())); });
    const active = this.book;
    if (DEV) (window as unknown as { __aothBook?: unknown }).__aothBook = { service: this, get book() { return active(); }, simulate: (by: Victor, loot?: string[]) => this.simulate(by, loot) };
  }

  begin(heroes: readonly HeroId[] = fillParty(this.settings.s.party)) { this.forget(); this.damaged.set(false); this.save(startBook(this.written(), seed(), heroes)); }
  /** Drops the dungeon left half-way: nobody can finish it any more. */
  private forget() { this.opened.set(null); try { localStorage.removeItem(this.runKey); } catch { /* nothing was saved */ } }

  /** Applies a step on the page the reader was looking at. Returns false, with a notice, when it is refused. */
  act(a: BookAction, rev?: number): boolean {
    const p = this.prog();
    if (!p) return false;
    try {
      const next = bookStep(this.book(), p, a, rev);
      if (a.type === 'retreat') this.forget();
      this.save(next);
      return true;
    } catch (e) { this.session.toast((e as Error).message); return false; }
  }

  /** Enters the current mission, or goes back to the table if it was left half-way. */
  play(): boolean {
    if (this.resumable() && this.session.continueLocal(this.runKey)) { this.opened.set(this.prog()!.run!.seed); return true; }
    if (!this.act({ type: 'start', seed: seed() })) return false;
    const p = this.prog()!;
    this.opened.set(p.run!.seed);
    this.session.playLocal(bookGame(this.book(), p, localOwners(Object.keys(p.party))), this.runKey);
    return true;
  }

  private collect(s: GameState) {
    const run = this.prog()?.run, report = missionReport(s);
    if (run && report && run.seed === report.seed) this.act({ type: 'resolve', report });
  }

  /** Development and tests only: writes an outcome for the current mission without playing it, built or not. */
  private simulate(by: Victor, loot: string[] = []) {
    const p = this.prog();
    const real = p && entrance(this.book(), p);
    if (!DEV || !real) return;
    const mapId = real.mapId ?? 'simulated', n = seed();
    const book = { ...this.book(), places: this.book().places.map((x) => (x.id === real.id ? { ...x, mapId } : x)) };
    const run = bookStep(book, p, { type: 'start', seed: n });
    this.save(bookStep(book, run, { type: 'resolve', report: { seed: n, mapId, by, rounds: 0, kills: 0, party: p.party, hp: {}, loot } }));
  }

  private save(p: BookProgress) {
    this.prog.set(p);
    try { localStorage.setItem(this.saveKey, JSON.stringify(p)); } catch { /* storage full or blocked: progress stays in memory */ }
  }
}
