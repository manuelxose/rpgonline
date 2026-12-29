import { Injectable, computed, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Client, type Room } from '@colyseus/sdk';
import {
  applyCommand, autoplay, createEpicGame, type EpicLevel, redactEvents, redactState, restoreClassGear, migrateState, DRAFT_MAP_ID, HERO_IDS, rosterOf, type HeroId, ROOM_NAME, DEFAULT_SERVER_PORT,
  planArrival, type ArrivalPlan, type ArrivalReady, type ArrivalState, type GameCommand, type GameState, type LobbyAction, type LobbyState, type Msg, type Pong, type UpdateMessage, type WelcomeMessage,
} from '@aoth/game-core';
import { t, tm } from './i18n';
import { DEV } from './env';
import { ServerClock } from './server-clock';

export type Mode = 'none' | 'local' | 'online';
export type ConnStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'lost';

const SAVE_KEY = 'aoth.localSave.v1';
/** The demonstration plays on its own table: no campaign, no player's save, no online room ever sees it. */
const DEMO_KEY = 'aoth.demoSave.v1';
export const DEMO_MAP = 'root_gully';
const RECONNECT_KEY = 'aoth.reconnect.v1';
const LOCAL_PLAYER = 'local';
export const localOwners = (heroes: readonly string[]): Record<string, string> => Object.fromEntries(heroes.map((h) => [h, LOCAL_PLAYER]));

/** The party's entrance that opens a game. `began` on this page's clock (performance.now()); null while some board is still loading. */
export interface Arrival extends ArrivalPlan { began: number | null }

/**
 * One entry point for both play modes. Local mode runs the same game-core simulation in the
 * browser (authoritative locally); online mode sends intents to the Colyseus room and only
 * renders what the server broadcasts.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly mode = signal<Mode>('none');
  readonly you = signal<string>(LOCAL_PLAYER);
  /** Map of a game just started from nothing (not resumed) or just entered from the previous section: its mission intro may play over the first view. */
  readonly opening = signal<string | null>(null);
  /** Heroes on their way to the board: nobody acts until it is null again. Decided by the server online, here in a local game. */
  readonly arrival = signal<Arrival | null>(null);
  private arrived = '';
  private arrivals = 0;
  readonly lobby = signal<LobbyState | null>(null);
  /** Newest authoritative (redacted) snapshot. The presenter exposes the animated view. */
  readonly latest = signal<GameState | null>(null);
  readonly status = signal<ConnStatus>('idle');
  readonly latency = signal<number | null>(null);
  readonly notice = signal<{ text: string; id: number } | null>(null);
  readonly updates$ = new Subject<UpdateMessage>();
  readonly debugAllowed = computed(() => DEV && (this.mode() === 'local' || !!this.lobby()?.debug));
  readonly isHost = computed(() => this.mode() === 'local' || this.lobby()?.hostId === this.you());

  /** Local game that has just ended, with its full (unredacted) state. Emitted once, when it ends, not when the player leaves. */
  readonly finished$ = new Subject<GameState>();
  /** Seed of the local game on the table. Identifies a campaign-book mission across reloads. */
  readonly localSeed = signal<number | null>(null);

  /** The local game on the table is the demonstration (attract.ts). */
  readonly demo = signal(false);

  private localState: GameState | null = null;
  /** Where the game on the table is saved. The campaign book keeps its dungeon apart, so neither game overwrites the other. */
  private slot = SAVE_KEY;
  private room: Room | null = null;
  private seq = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private clock = new ServerClock();
  private noticeSeq = 0;

  constructor() {
    // REGLAMENTO §20.7: a save of the retired linear campaign is not migrated; the player is told and it is dropped
    try {
      if ((JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as { campaign?: unknown } | null)?.campaign) {
        localStorage.removeItem(SAVE_KEY);
        this.toast(t('oldCampaignDropped'));
      }
      localStorage.removeItem('aoth.campaignId');
    } catch { /* unreadable save: continueLocal drops it */ }
  }

  // ------------------------------------------------------------------ common
  toast(text: string) { this.notice.set({ text, id: ++this.noticeSeq }); }

  hasLocalSave(): boolean { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } }
  hasReconnect(): boolean { try { return !!sessionStorage.getItem(RECONNECT_KEY); } catch { return false; } }

  /** Heroes the current player may command. */
  myHeroes(s: GameState | null = this.latest()): string[] {
    if (!s) return [];
    return rosterOf(s).filter((h) => s.owners[h] === this.you());
  }

  send(command: GameCommand): string {
    const id = `${this.you()}-${Date.now().toString(36)}-${++this.seq}`;
    if (this.mode() === 'local') this.applyLocal(id, command);
    else this.room?.send('cmd', { id, command });
    return id;
  }

  async leave() {
    this.stopPing();
    if (this.room) {
      const r = this.room;
      this.room = null;
      try { sessionStorage.removeItem(RECONNECT_KEY); } catch { /* ignore */ }
      await r.leave(true).catch(() => undefined);
    }
    this.mode.set('none');
    this.lobby.set(null);
    this.latest.set(null);
    this.localState = null;
    this.localSeed.set(null);
    this.demo.set(false);
    this.opening.set(null);
    this.arrival.set(null);
    this.status.set('idle');
  }

  // ------------------------------------------------------------------ local mode
  startLocal(seed = newSeed(), mapId?: string, epic: EpicLevel = 'basic', heroes: readonly HeroId[] = HERO_IDS) {
    this.playLocal(createEpicGame(epic, { seed, owners: localOwners(heroes), mapId, heroes }));
  }

  startDemo(seed = newSeed(), mapId = DEMO_MAP) {
    this.playLocal(createEpicGame('basic', { seed, owners: localOwners(HERO_IDS), mapId, heroes: HERO_IDS }), DEMO_KEY);
  }

  /** Puts a prepared game on the table (campaign-book missions bring their own party). */
  playLocal(state: GameState, slot = SAVE_KEY) {
    this.slot = slot;
    this.mode.set('local');
    this.you.set(LOCAL_PLAYER);
    this.lobby.set(null);
    this.localState = state;
    this.demo.set(slot === DEMO_KEY);
    this.opening.set(this.demo() ? null : state.mapId); // it goes straight to the table
    const plan = this.demo() || state.mapId === DRAFT_MAP_ID ? null : planArrival(state, `local-${++this.arrivals}`); // the demonstration and the editor's previews go straight to the board
    this.arrival.set(plan && { ...plan, began: null });
    this.emitLocal([], undefined);
  }

  /** The local game saved in a slot, if any, as it was written. */
  savedGame(slot: string): GameState | null {
    try { return JSON.parse(localStorage.getItem(slot) ?? 'null') as GameState | null; } catch { return null; }
  }

  continueLocal(slot = SAVE_KEY): boolean {
    try {
      const raw = localStorage.getItem(slot);
      if (!raw) return false;
      this.slot = slot;
      this.localState = migrateState(JSON.parse(raw) as GameState);
      restoreClassGear(this.localState);
      this.demo.set(slot === DEMO_KEY);
      this.opening.set(null);
      this.arrival.set(null);
      this.mode.set('local');
      this.you.set(LOCAL_PLAYER);
      this.emitLocal([], undefined);
      return true;
    } catch {
      localStorage.removeItem(slot);
      return false;
    }
  }

  // ------------------------------------------------------------------ arrival
  /** The board is loaded. `skip`: this player does without the entrance. */
  arrivalReady(skip: boolean) {
    const a = this.arrival();
    if (!a) return;
    if (this.mode() === 'online') this.room?.send('arrival', { id: a.id, skip } satisfies ArrivalReady);
    else if (skip) this.arrivalOver(a.id);
    else if (a.began === null) this.arrival.set({ ...a, began: performance.now() });
  }
  /** Shown to the end: a repeated message about it is old news. */
  arrivalOver(id: string) { if (this.arrival()?.id === id) { this.arrived = id; this.arrival.set(null); } }
  private meet(s: ArrivalState | null | undefined) {
    if (!s) return this.arrival.set(null);
    const cur = this.arrival();
    if (s.id === this.arrived || (cur?.id === s.id && cur.began !== null)) return;
    const { elapsed, since, ...plan } = s, now = performance.now();
    // the moment is the server's: this page may have been too busy to read the message when it came
    this.arrival.set({ ...plan, began: elapsed === null || since === null ? null : Math.min(now, this.clock.here(since) ?? now - elapsed * 1000 - (this.latency() ?? 0) / 2) });
  }

  private applyLocal(id: string, command: GameCommand) {
    const before = this.localState;
    if (!before) return;
    if (this.arrival()) return this.toast(tm({ key: 'arriving' })); // as the server does
    if (command.type === 'debug' && command.op === 'autoplay') {
      if (!DEV) return this.toast(tm({ key: 'debugOff' }));
      const res = autoplay(before, { debug: true });
      this.localState = res.state;
      return this.emitLocal(res.events, id, before);
    }
    const res = applyCommand(before, LOCAL_PLAYER, command, { debug: DEV });
    if (!res.ok) return this.toast(tm(res.errorMsg, res.error ?? tm({ key: 'invalidAction' })));
    this.localState = res.state;
    this.emitLocal(res.events, id, before);
  }

  private emitLocal(events: UpdateMessage['events'], cmdId: string | undefined, before?: GameState) {
    const s = this.localState!;
    const snapshot = redactState(s, { debug: DEV });
    const prev = before ? redactState(before) : snapshot;
    this.localSeed.set(s.seed);
    try {
      const finished = s.phase === 'victory' || s.phase === 'defeat';
      if (s.mapId === DRAFT_MAP_ID) { /* editor drafts are not saved: the real save stays */ }
      else if (finished) localStorage.removeItem(this.slot);
      else localStorage.setItem(this.slot, JSON.stringify(s));
    } catch { /* storage full: play continues without save */ }
    const msg: UpdateMessage = { revision: s.revision, events: redactEvents(events, snapshot, prev), snapshot, cmdId, by: LOCAL_PLAYER };
    const over = (g: GameState) => g.phase === 'victory' || g.phase === 'defeat';
    if (over(s) && before && !over(before) && !this.demo()) this.finished$.next(s);
    this.latest.set(snapshot);
    this.updates$.next(msg);
  }

  // ------------------------------------------------------------------ online mode
  private endpoint(): string {
    const proto = location.protocol === 'https:' ? 'https' : 'http';
    // Production server serves the client itself; in dev the game server sits 1633 below the Angular port (4200 → 2567, see tools/dev.mjs).
    const port = DEV && location.port ? String(Number(location.port) - 1633) : location.port || DEFAULT_SERVER_PORT;
    return `${proto}://${location.hostname}:${port}`;
  }

  async createRoom(nickname: string): Promise<boolean> {
    return this.connect((c) => c.create(ROOM_NAME, { nickname, debug: DEV }));
  }

  async joinRoom(code: string, nickname: string): Promise<boolean> {
    return this.connect((c) => c.joinById(code.trim().toUpperCase(), { nickname }));
  }

  async reconnect(): Promise<boolean> {
    let token: string | null = null;
    try { token = sessionStorage.getItem(RECONNECT_KEY); } catch { /* ignore */ }
    if (!token) return false;
    const ok = await this.connect((c) => c.reconnect(token!), true);
    if (!ok) try { sessionStorage.removeItem(RECONNECT_KEY); } catch { /* ignore */ }
    return ok;
  }

  private async connect(open: (c: Client) => Promise<Room>, silent = false): Promise<boolean> {
    await this.leave();
    this.status.set('connecting');
    try {
      const room = await open(new Client(this.endpoint()));
      this.room = room;
      this.mode.set('online');
      this.you.set(room.sessionId);
      this.wire(room);
      this.status.set('connected');
      try { sessionStorage.setItem(RECONNECT_KEY, room.reconnectionToken); } catch { /* ignore */ }
      this.startPing();
      return true;
    } catch (e) {
      this.status.set('idle');
      this.mode.set('none');
      if (!silent) this.toast(errorText(e));
      return false;
    }
  }

  private wire(room: Room) {
    room.onMessage('welcome', (m: WelcomeMessage) => {
      this.you.set(m.you);
      this.lobby.set(m.lobby);
      this.meet(m.arrival);
      if (m.snapshot) {
        this.latest.set(m.snapshot);
        this.updates$.next({ revision: m.snapshot.revision, events: [], snapshot: m.snapshot });
      }
    });
    room.onMessage('lobby', (l: LobbyState) => {
      const was = this.lobby()?.status;
      this.lobby.set(l);
      if (l.status === 'lobby' && was === 'playing') { this.latest.set(null); this.arrival.set(null); }
    });
    room.onMessage('arrival', (s: ArrivalState | null) => this.meet(s));
    room.onMessage('update', (u: UpdateMessage) => {
      const cur = this.latest();
      if (cur && u.revision < cur.revision) return; // stale
      if (!cur) this.opening.set(u.snapshot.mapId); // the room has just started
      if (u.arrival) this.meet(u.arrival);
      this.latest.set(u.snapshot);
      this.updates$.next(u);
    });
    room.onMessage('rejected', (r: { cmdId: string; error: string; msg?: Msg }) => this.toast(tm(r.msg, r.error)));
    room.onMessage('duplicate', () => undefined);
    room.onMessage('notice', (n: { text: string; msg?: Msg }) => this.toast(tm(n.msg, n.text)));
    room.onMessage('pong', ({ t, now }: Pong) => this.latency.set(Math.round(this.clock.heard(t, performance.now(), now))));
    room.onDrop(() => this.status.set('reconnecting'));
    room.onReconnect(() => {
      this.status.set('connected');
      try { sessionStorage.setItem(RECONNECT_KEY, room.reconnectionToken); } catch { /* ignore */ }
    });
    room.onLeave(() => {
      if (this.room !== room) return;
      this.room = null;
      this.stopPing();
      this.status.set('lost');
      this.toast(t('connectionLost'));
    });
  }

  lobbyAction(a: LobbyAction) { this.room?.send('lobby', a); }

  private startPing() {
    this.stopPing();
    this.clock = new ServerClock();
    const ping = () => this.room?.send('ping', performance.now());
    ping();
    this.pingTimer = setInterval(ping, 2000);
  }
  private stopPing() { if (this.pingTimer) clearInterval(this.pingTimer); this.pingTimer = null; this.latency.set(null); }

  inviteLink(): string {
    const code = this.lobby()?.roomCode ?? '';
    return `${location.origin}${location.pathname}?sala=${code}`;
  }
}

function newSeed(): number { return (Math.random() * 2 ** 31) | 0; }

function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/not found|no rooms found|invalid/i.test(msg)) return t('roomNotFound');
  if (/full|locked/i.test(msg)) return t('roomFull');
  if (/ya ha comenzado/.test(msg)) return t('gameStarted');
  if (/fetch|network|ECONNREFUSED|Failed/i.test(msg)) return t('serverUnreachable');
  return msg;
}
