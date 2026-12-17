import { Room, type Client } from '@colyseus/core';
import {
  advanceCampaign, applyCommand, autoplay, canAdvanceCampaign, createGame, isCampaignComplete, redactEvents, redactState, resumeCampaign,
  retryDungeon, renderMsg, startCampaign, HERO_IDS, type Msg, type MsgKey,
  type CommandEnvelope, type GameState, type LobbyAction, type LobbyState, type PlayerInfo,
  type UpdateMessage, type WelcomeMessage, type GameEvent,
} from '@aoth/game-core';
import { CampaignStore } from './store';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const usedCodes = new Set<string>();

const randomCode = (n: number) => Array.from({ length: n }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
const CAMPAIGN_ID = /^[A-HJ-NP-Z2-9]{8}$/;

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
  /** Reconnection window in seconds. */
  static reconnectSeconds = Number(process.env.AOTH_RECONNECT_SECONDS ?? 120);
  /** Campaign checkpoints; main.ts opens the file store, tests may swap in ':memory:'. */
  static store: CampaignStore | null = null;
  private savedCheckpoint = '';

  override onCreate() {
    this.roomId = generateCode();
    this.lobby = {
      roomCode: this.roomId, hostId: '', status: 'lobby', players: [],
      claims: Object.fromEntries(HERO_IDS.map((h) => [h, null])), debug: this.debug, mode: 'dungeon',
    };
    this.onMessage('lobby', (client, msg) => this.handleLobby(client, msg));
    this.onMessage('cmd', (client, msg) => this.handleCommand(client, msg));
    this.onMessage('ping', (client, t) => client.send('pong', t));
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
    this.broadcastLobby();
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
      for (const h of HERO_IDS) if (this.lobby.claims[h] === id) this.lobby.claims[h] = null;
    } else {
      const p = this.player(id);
      if (p) p.connected = false;
    }
    if (this.lobby.hostId === id) {
      const next = this.lobby.players.find((p) => p.connected);
      this.lobby.hostId = next ? next.id : '';
    }
    this.broadcastLobby();
  }

  override onDispose() {
    usedCodes.delete(this.roomId);
  }

  // ------------------------------------------------------------------ lobby

  private player(id: string) { return this.lobby.players.find((p) => p.id === id); }

  private welcome(client: Client) {
    const msg: WelcomeMessage = { you: client.sessionId, lobby: this.lobby, snapshot: this.game ? redactState(this.game, { debug: this.debug }) : null };
    client.send('welcome', msg);
  }

  private broadcastLobby() { this.broadcast('lobby', this.lobby); }

  private handleLobby(client: Client, raw: unknown) {
    if (!isRecord(raw) || typeof raw.action !== 'string') return;
    const msg = raw as LobbyAction;
    const me = client.sessionId;
    const isHost = this.lobby.hostId === me;
    const validHero = (h: unknown): h is string => typeof h === 'string' && (HERO_IDS as readonly string[]).includes(h);
    switch (msg.action) {
      case 'nickname': { const p = this.player(me); if (p) p.nickname = cleanNick(msg.nickname); break; }
      case 'claim':
        if (this.lobby.status !== 'lobby' || !validHero(msg.heroId)) return;
        if (this.lobby.claims[msg.heroId] && this.lobby.claims[msg.heroId] !== me) return this.notice(client, 'heroTaken');
        this.lobby.claims[msg.heroId] = me;
        break;
      case 'release':
        if (this.lobby.status !== 'lobby' || !validHero(msg.heroId)) return;
        if (this.lobby.claims[msg.heroId] === me || isHost) this.lobby.claims[msg.heroId] = null;
        break;
      case 'assign':
        if (!isHost || !validHero(msg.heroId)) return;
        if (msg.playerId !== null && !this.player(String(msg.playerId))) return;
        this.lobby.claims[msg.heroId] = msg.playerId;
        if (this.game) { this.game.owners[msg.heroId] = msg.playerId ?? me; this.broadcastUpdate([], undefined, me); }
        break;
      case 'ready': { const p = this.player(me); if (p) p.ready = !!msg.ready; break; }
      case 'mode':
        if (!isHost || this.lobby.status !== 'lobby' || (msg.mode !== 'dungeon' && msg.mode !== 'campaign')) return;
        this.lobby.mode = msg.mode;
        break;
      case 'nextDungeon': {
        if (!isHost) return this.notice(client, 'hostOnlyCampaign');
        if (!this.game || !canAdvanceCampaign(this.game)) return;
        this.setGame(advanceCampaign(this.game, this.seedFrom(msg)), me);
        break;
      }
      case 'start': case 'restart': {
        if (!isHost) return this.notice(client, 'hostOnlyStart');
        if (msg.action === 'start' && this.lobby.status !== 'lobby') return;
        const notReady = this.lobby.players.filter((p) => p.id !== me && p.connected && !p.ready);
        if (msg.action === 'start' && notReady.length) return this.notice(client, 'notConfirmed', { names: notReady.map((p) => p.nickname).join(', ') });
        const owners: Record<string, string> = {};
        for (const h of HERO_IDS) {
          const c = this.lobby.claims[h];
          owners[h] = c && this.player(c) ? c : me; // the host controls unclaimed heroes
          this.lobby.claims[h] = owners[h];
        }
        const seed = this.seedFrom(msg);
        if (msg.action === 'start' && this.lobby.mode === 'campaign' && msg.campaignId !== undefined) {
          const id = String(msg.campaignId).trim().toUpperCase();
          const saved = CAMPAIGN_ID.test(id) ? CryptRoom.store?.load(id) : null;
          if (!saved) return this.notice(client, 'campaignNotFound');
          this.lobby.campaignId = id;
          this.savedCheckpoint = JSON.stringify(saved);
          this.setGame(resumeCampaign({ seed, owners, campaign: saved }), me);
          break;
        }
        // a campaign defeat retries the same dungeon with the party as it entered; anything else starts over
        const retry = msg.action === 'restart' && this.game?.campaign && this.game.phase === 'defeat';
        const next = retry ? retryDungeon(this.game!, seed)
          : this.lobby.mode === 'campaign' ? startCampaign({ seed, owners }) : createGame({ seed, owners });
        if (!retry) this.lobby.campaignId = next.campaign ? randomCode(8) : undefined;
        this.setGame(next, me);
        break;
      }
      case 'returnToLobby':
        if (!isHost) return;
        this.game = null;
        this.lobby.status = 'lobby';
        for (const p of this.lobby.players) p.ready = false;
        this.lobby.players = this.lobby.players.filter((p) => p.connected);
        for (const h of HERO_IDS) if (this.lobby.claims[h] && !this.player(this.lobby.claims[h]!)) this.lobby.claims[h] = null;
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
    this.broadcastLobby();
    this.broadcastUpdate([], undefined, by);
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

  /** Keeps the campaign checkpoint (party at the dungeon entrance, pending upgrades) on disk whenever it changes. */
  private persistCampaign() {
    const id = this.lobby.campaignId, c = this.game?.campaign, store = CryptRoom.store;
    if (!id || !c || !store) return;
    if (isCampaignComplete(this.game!)) { store.remove(id); this.savedCheckpoint = ''; return; }
    const json = JSON.stringify(c);
    if (json === this.savedCheckpoint) return;
    try { store.save(id, c); this.savedCheckpoint = json; } catch (e) { console.error('[aoth] no se pudo guardar la campaña', e); }
  }

  private broadcastUpdate(events: GameEvent[], cmdId: string | undefined, by: string, before?: GameState) {
    if (!this.game) return;
    this.persistCampaign();
    const snapshot = redactState(this.game, { debug: this.debug });
    const prev = before ? redactState(before) : snapshot;
    const msg: UpdateMessage = { revision: this.game.revision, events: redactEvents(events, snapshot, prev), snapshot, cmdId, by };
    this.broadcast('update', msg);
  }

  /** Test hook: authoritative state (never sent as-is to clients). */
  getGameForTests() { return this.game; }
}
