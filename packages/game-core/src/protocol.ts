// Network protocol shared by the game server and the web client (transport-agnostic).
import type { ArrivalState } from './arrival';
import type { CommandEnvelope, GameEvent, GameState } from './types';

export const ROOM_NAME = 'crypt';
export const DEFAULT_SERVER_PORT = 2567;

export interface PlayerInfo {
  id: string;
  nickname: string;
  ready: boolean;
  connected: boolean;
}

export interface LobbyState {
  roomCode: string;
  hostId: string;
  status: 'lobby' | 'playing';
  players: PlayerInfo[];
  /** heroId -> playerId (null = unclaimed). */
  claims: Record<string, string | null>;
  debug: boolean;
  /** The mission the host picked; none is the Crypt of Ashes. */
  mapId?: string;
}

export type LobbyAction =
  | { action: 'nickname'; nickname: string }
  | { action: 'claim'; heroId: string }
  | { action: 'release'; heroId: string }
  | { action: 'assign'; heroId: string; playerId: string | null }
  | { action: 'ready'; ready: boolean }
  | { action: 'mission'; mapId: string }
  | { action: 'start' | 'restart'; seed?: number; mapId?: string } // seed and map are only heeded by a debug server
  | { action: 'returnToLobby' };

/** Server -> client messages. */
export interface UpdateMessage {
  revision: number;
  events: GameEvent[];
  snapshot: GameState;
  /** Command that produced this update (if any) and its author. */
  cmdId?: string;
  by?: string;
  /** The party's entrance, with the update that opens a game. Then an `arrival` message starts it (or null calls it off). */
  arrival?: ArrivalState;
}
export interface RejectedMessage { cmdId: string; error: string }
export interface WelcomeMessage { you: string; lobby: LobbyState; snapshot: GameState | null; arrival?: ArrivalState }
/** Server -> client `pong`: the ping as it came, on the client's clock, and the server's time (ms). */
export interface Pong { t: number; now: number }
/** Client -> server `arrival`: board loaded, ready to show it. `skip`: this player does without it; it is not shown, or ends there, if all do. */
export interface ArrivalReady { id: string; skip?: boolean }

export type { CommandEnvelope };
