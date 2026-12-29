import { Room, type Client } from '@colyseus/core';
import {
  applyCommand, autoplay, createGame, DICE_PROFILES, MAPS, planArrival, redactEvents, redactState, renderMsg, ROSTER, fillParty, isHeroId, validParty, type HeroId, type Msg, type MsgKey,
  type CommandEnvelope, type DiceProfileId, type GameState, type LobbyAction, type LobbyState, type PlayerInfo,
  type UpdateMessage, type WelcomeMessage, type GameEvent, type ArrivalPlan, type ArrivalState, type Pong,
} from '@aoth/game-core';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const usedCodes = new Set<string>();

const randomCode = (n: number) => Array.from({ length: n }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');

function generateCode(): string {
  for (;;) {
    const c = randomCode(5);
    if (!usedCodes.has(c)) { usedCodes.add(c); return c; }
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const cleanNick = (v: unknown) => (typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, 20) : '') || 'Aventurero';

/**
 * Authoritative room: owns lobby, hero ownership and the full GameState.
 * Clients only send intents (commands); the server validates, rolls dice and broadcasts
 * ordered domain events plus a redacted snapshot with a monotonically increasing revision.
 */
export class CryptRoom extends Room {
  override maxClients = 4;
  private lobby!: LobbyState;
  private game: GameState | null = null;
  private seenCommands = new Map<string, number>();
  // Debug commands are a server-side switch only (dev launcher / tests); clients can never enable them.
  private debug = process.env.AOTH_DEBUG === '1';
  // So is the experimental dice profile (docs/dados): AOTH_DICE=<id>, ignored without debug. No message carries it.
  private dice = this.debug && process.env.AOTH_DICE! in DICE_PROFILES ? (process.env.AOTH_DICE as DiceProfileId) : undefined;
  /** Reconnection window in seconds. */
  static reconnectSeconds = Number(process.env.AOTH_RECONNECT_SECONDS ?? 120);
  /** Longest wait for every board to load before the heroes arrive, in seconds. 0 = no arrival. */
  static arrivalWait = Number(process.env.AOTH_ARRIVAL_WAIT ?? 30);
  /** The party's entrance: `began` is null until every connected player is ready. No command is taken until it ends. */
  private arrival: { plan: ArrivalPlan; began: number | null; ready: Map<string, boolean>; wait: { clear(): void } } | null = null;
  private arrivals = 0;

  override onCreate() {
    this.roomId = generateCode();
    this.lobby = {
      roomCode: this.roomId, hostId: '', status: 'lobby', players: [],
      claims: Object.fromEntries(ROSTER.map((h) => [h, null])), debug: this.debug,
    };
    this.onMessage('lobby', (client, msg) => this.handleLobby(client, msg));
    this.onMessage('cmd', (client, msg) => this.handleCommand(client, msg));
    this.onMessage('arrival', (client, msg) => this.handleArrivalReady(client, msg));
    this.onMessage('ping', (client, t) => client.send('pong', { t, now: Date.now() } satisfies Pong));
  }

  override onJoin(client: Client, options: { nickname?: string } = {}) {
    if (this.lobby.status !== 'lobby') throw new Error('La partida ya ha comenzado.');
    const p: PlayerInfo = { id: client.sessionId, nickname: cleanNick(options.nickname), ready: false, connected: true };
    this.lobby.players.push(p);
    if (!this.lobby.hostId) this.lobby.hostId = p.id;
    this.welcome(client);
    this.broadcastLobby();
  }

  override async onDrop(client: Client) {
    const p = this.player(client.sessionId);
    if (p) p.connected = false;
    this.arrival?.ready.delete(client.sessionId); // it loads the board again when it comes back
    this.broadcastLobby();
    this.beginArrival();
    await this.allowReconnection(client, CryptRoom.reconnectSeconds);
  }

  override onReconnect(client: Client) {
    const p = this.player(client.sessionId);
    if (p) p.connected = true;
    this.welcome(client);
    this.broadcastLobby();
  }

  override onLeave(client: Client) {
    const id = client.sessionId;
    if (this.lobby.status === 'lobby') {
      this.lobby.players = this.lobby.players.filter((p) => p.id !== id);
      for (const h of ROSTER) if (this.lobby.claims[h] === id) this.lobby.claims[h] = null;
    } else {
      const p = this.player(id);
      if (p) p.connected = false;
    }
    if (this.lobby.hostId === id) {
      const next = this.lobby.players.find((p) => p.connected);
      this.lobby.hostId = next ? next.id : '';
    }
    this.beginArrival();
    this.broadcastLobby();
  }

  override onDispose() {
    usedCodes.delete(this.roomId);
  }

  // ------------------------------------------------------------------ lobby

  private player(id: string) { return this.lobby.players.find((p) => p.id === id); }

  private welcome(client: Client) {
    const msg: WelcomeMessage = { you: client.sessionId, lobby: this.lobby, snapshot: this.game ? redactState(this.game, { debug: this.debug }) : null, arrival: this.arrivalState() };
    client.send('welcome', msg);
  }

  private broadcastLobby() { this.broadcast('lobby', this.lobby); }

  private handleLobby(client: Client, raw: unknown) {
    if (!isRecord(raw) || typeof raw.action !== 'string') return;
    const msg = raw as LobbyAction;
    const me = client.sessionId;
    const isHost = this.lobby.hostId === me;
    const validHero = isHeroId;
    /** The heroes already claimed plus this one still make a legal party. */
    const fits = (h: HeroId) => validParty(ROSTER.filter((x) => x === h || this.lobby.claims[x]));
    switch (msg.action) {
      case 'nickname': { const p = this.player(me); if (p) p.nickname = cleanNick(msg.nickname); break; }
      case 'claim':
        if (this.lobby.status !== 'lobby' || !validHero(msg.heroId)) return;
        if (this.lobby.claims[msg.heroId] && this.lobby.claims[msg.heroId] !== me) return this.notice(client, 'heroTaken');
        if (!fits(msg.heroId)) return this.notice(client, 'partyLimit');
        this.lobby.claims[msg.heroId] = me;
        break;
      case 'release':
        if (this.lobby.status !== 'lobby' || !validHero(msg.heroId)) return;
        if (this.lobby.claims[msg.heroId] === me || isHost) this.lobby.claims[msg.heroId] = null;
        break;
      case 'assign':
        if (!isHost || !validHero(msg.heroId)) return;
        if (msg.playerId !== null && !this.player(String(msg.playerId))) return;
        if (this.game && !this.game.units[msg.heroId]) return; // the party is set once the game starts
        if (!this.game && msg.playerId !== null && !fits(msg.heroId)) return this.notice(client, 'partyLimit');
        this.lobby.claims[msg.heroId] = msg.playerId;
        if (this.game) { this.game.owners[msg.heroId] = msg.playerId ?? me; this.broadcastUpdate([], undefined, me); }
        break;
      case 'ready': { const p = this.player(me); if (p) p.ready = !!msg.ready; break; }
      case 'mission':
        if (!isHost || this.lobby.status !== 'lobby' || typeof msg.mapId !== 'string' || !Object.hasOwn(MAPS, msg.mapId)) return;
        this.lobby.mapId = msg.mapId;
        break;
      case 'start': case 'restart': {
        if (!isHost) return this.notice(client, 'hostOnlyStart');
        if (msg.action === 'start' && this.lobby.status !== 'lobby') return;
        const notReady = this.lobby.players.filter((p) => p.id !== me && p.connected && !p.ready);
        if (msg.action === 'start' && notReady.length) return this.notice(client, 'notConfirmed', { names: notReady.map((p) => p.nickname).join(', ') });
        const owners: Record<string, string> = {};
        const heroes = fillParty(ROSTER.filter((h) => this.lobby.claims[h] && this.player(this.lobby.claims[h]!)));
        for (const h of ROSTER) this.lobby.claims[h] = heroes.includes(h) ? this.lobby.claims[h] ?? null : null;
        for (const h of heroes) {
          const c = this.lobby.claims[h];
          owners[h] = c && this.player(c) ? c : me; // the host controls unclaimed heroes
          this.lobby.claims[h] = owners[h];
        }
        const mapId = this.debug && Object.hasOwn(MAPS, String(msg.mapId)) ? msg.mapId : undefined;
        this.setGame(createGame({ seed: this.seedFrom(msg), owners, heroes, mapId: mapId ?? this.lobby.mapId, dice: this.dice }), me);
        break;
      }
      case 'returnToLobby':
        if (!isHost) return;
        this.endArrival();
        this.game = null;
        this.lobby.status = 'lobby';
        for (const p of this.lobby.players) p.ready = false;
        this.lobby.players = this.lobby.players.filter((p) => p.connected);
        for (const h of ROSTER) if (this.lobby.claims[h] && !this.player(this.lobby.claims[h]!)) this.lobby.claims[h] = null;
        break;
      default:
        return;
    }
    this.broadcastLobby();
  }

  /** Messages carry the key so each client shows them in its own language; `text`/`error` stay Spanish. */
  private notice(client: Client, key: MsgKey, args?: Msg['args']) { const msg = { key, args }; client.send('notice', { text: renderMsg('es', msg), msg }); }
  private reject(client: Client, cmdId: string, msg: Msg) { client.send('rejected', { cmdId, error: renderMsg('es', msg), msg }); }

  private seedFrom(msg: unknown): number {
    const seed = isRecord(msg) ? msg.seed : undefined;
    return this.debug && typeof seed === 'number' ? seed : (Math.random() * 2 ** 31) | 0;
  }

  private setGame(next: GameState, by: string) {
    // revisions stay monotonic across restarts so clients never drop the new expedition as stale
    next.revision = Math.max(next.revision, (this.game?.revision ?? -1) + 1);
    this.game = next;
    this.seenCommands.clear();
    this.lobby.status = 'playing';
    this.openArrival(next);
    this.broadcastUpdate([], undefined, by); // first: a client leaves the lobby on `playing` and builds the board of the game it has
    this.broadcastLobby();
  }

  // ------------------------------------------------------------------ arrival

  private openArrival(game: GameState) {
    this.endArrival();
    const plan = CryptRoom.arrivalWait > 0 ? planArrival(game, `${this.roomId}-${++this.arrivals}`) : null;
    if (plan) this.arrival = { plan, began: null, ready: new Map(), wait: this.clock.setTimeout(() => this.beginArrival(true), CryptRoom.arrivalWait * 1000) };
  }

  private endArrival() { this.arrival?.wait.clear(); this.arrival = null; }

  /** What a client needs to join in at this very moment; nothing once it is over. */
  private arrivalState(): ArrivalState | undefined {
    const a = this.arrival;
    if (!a) return undefined;
    const elapsed = a.began === null ? null : (Date.now() - a.began) / 1000;
    if (elapsed !== null && elapsed >= a.plan.duration) { this.endArrival(); return undefined; }
    return { ...a.plan, elapsed, since: a.began };
  }

  private handleArrivalReady(client: Client, raw: unknown) {
    const a = this.arrival;
    if (!a || !isRecord(raw) || raw.id !== a.plan.id || !this.player(client.sessionId)) return;
    a.ready.set(client.sessionId, raw.skip === true || a.ready.get(client.sessionId) === true);
    if (a.began === null) return this.beginArrival();
    if (!this.lobby.players.every((p) => !p.connected || a.ready.get(p.id))) return; // under way, it is only cut short if all agree
    this.endArrival();
    this.broadcast('arrival', null);
  }

  private beginArrival(late = false) {
    const a = this.arrival;
    if (!a || a.began !== null) return;
    const present = this.lobby.players.filter((p) => p.connected);
    if (!late && (!present.length || present.some((p) => !a.ready.has(p.id)))) return;
    a.wait.clear();
    a.began = Date.now();
    if (present.length && present.every((p) => a.ready.get(p.id))) this.endArrival(); // everyone has animations off
    this.broadcast('arrival', this.arrivalState() ?? null);
  }

  // ------------------------------------------------------------------ commands

  private handleCommand(client: Client, raw: unknown) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id.length > 64 || !isRecord(raw.command) || typeof raw.command.type !== 'string') {
      this.reject(client, isRecord(raw) && typeof raw.id === 'string' ? raw.id : '', { key: 'malformedCommand' });
      return;
    }
    const env = raw as unknown as CommandEnvelope;
    const key = `${client.sessionId}:${env.id}`;
    if (this.seenCommands.has(key)) { client.send('duplicate', { cmdId: env.id }); return; }
    this.seenCommands.set(key, Date.now());
    if (this.seenCommands.size > 5000) this.seenCommands.delete(this.seenCommands.keys().next().value!);
    if (!this.game) { this.reject(client, env.id, { key: 'noGame' }); return; }
    if (this.arrivalState()) { this.reject(client, env.id, { key: 'arriving' }); return; }

    const before = this.game;
    if (env.command.type === 'debug' && env.command.op === 'autoplay') {
      if (!this.debug) { this.reject(client, env.id, { key: 'debugOff' }); return; }
      const res = autoplay(this.game, { debug: true });
      this.game = res.state;
      this.broadcastUpdate(res.events, env.id, client.sessionId, before);
      return;
    }
    const res = applyCommand(this.game, client.sessionId, env.command, { debug: this.debug });
    if (!res.ok) { this.reject(client, env.id, res.errorMsg ?? { key: 'invalidAction' }); return; }
    this.game = res.state;
    this.broadcastUpdate(res.events, env.id, client.sessionId, before);
  }

  private broadcastUpdate(events: GameEvent[], cmdId: string | undefined, by: string, before?: GameState) {
    if (!this.game) return;
    const snapshot = redactState(this.game, { debug: this.debug });
    const prev = before ? redactState(before) : snapshot;
    const msg: UpdateMessage = { revision: this.game.revision, events: redactEvents(events, snapshot, prev), snapshot, cmdId, by, arrival: this.arrivalState() };
    this.broadcast('update', msg);
  }

  /** Test hook: authoritative state (never sent as-is to clients). */
  getGameForTests() { return this.game; }
}
