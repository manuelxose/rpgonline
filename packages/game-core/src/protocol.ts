// Network protocol shared by the game server and the web client (transport-agnostic).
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
  /** 'dungeon': the crypt alone; 'campaign': the three dungeons with progression. */
  mode: 'dungeon' | 'campaign';
  /** Code under which the server keeps this campaign's checkpoint (online campaigns only). */
  campaignId?: string;
}

export type LobbyAction =
  | { action: 'nickname'; nickname: string }
  | { action: 'claim'; heroId: string }
  | { action: 'release'; heroId: string }
  | { action: 'assign'; heroId: string; playerId: string | null }
  | { action: 'ready'; ready: boolean }
  | { action: 'start'; seed?: number; /** resume a saved campaign instead of starting a new one */ campaignId?: string }
  | { action: 'restart'; seed?: number }
  | { action: 'mode'; mode: 'dungeon' | 'campaign' }
  | { action: 'nextDungeon'; seed?: number }
  | { action: 'returnToLobby' };

/** Server -> client messages. */
export interface UpdateMessage {
  revision: number;
  events: GameEvent[];
  snapshot: GameState;
  /** Command that produced this update (if any) and its author. */
  cmdId?: string;
  by?: string;
}
export interface RejectedMessage { cmdId: string; error: string }
export interface WelcomeMessage { you: string; lobby: LobbyState; snapshot: GameState | null }

export type { CommandEnvelope };
