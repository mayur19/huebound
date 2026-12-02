import type { Result } from '../util/errors.js';
import type { Rng } from '../util/rng.js';
import { notImplemented } from '../util/errors.js';

export type Visibility = 'public' | 'private';

export interface LobbyInfo {
  readonly code: string;
  readonly visibility: Visibility;
  readonly roomId: string;
  readonly maxPlayers: number;
  readonly hostId: string;
  readonly playerIds: readonly string[];
  readonly createdAtMs: number;
  readonly lastActiveAtMs: number;
  readonly inMatch: boolean;
}

export interface LobbyRegistry {
  readonly lobbies: ReadonlyMap<string, LobbyInfo>;
  /** Player id -> lobby code. A player is in at most one lobby. */
  readonly membership: ReadonlyMap<string, string>;
}

export type LobbyError = 'not_found' | 'full' | 'in_match' | 'already_in_lobby' | 'not_member' | 'invalid_code' | 'too_many_lobbies';

export const MAX_LOBBIES = 500;
export const IDLE_EXPIRY_MS = 10 * 60 * 1000;

export function createRegistry(): LobbyRegistry {
  return notImplemented('HB-051', 'createRegistry');
}

export interface CreateLobbyRequest {
  readonly hostId: string;
  readonly visibility: Visibility;
  readonly roomId: string;
  readonly maxPlayers: number;
  readonly nowMs: number;
}

/** Creates a lobby with a fresh code unique among active lobbies (re-draw on collision). SPEC LOBBY-010. */
export function createLobby(reg: LobbyRegistry, req: CreateLobbyRequest, rng: Rng): Result<{ readonly registry: LobbyRegistry; readonly lobby: LobbyInfo }, LobbyError> {
  return notImplemented('HB-051', 'createLobby');
}

/** Joins by code (normalised first). SPEC LOBBY-011. */
export function joinLobby(reg: LobbyRegistry, rawCode: string, playerId: string, nowMs: number): Result<LobbyRegistry, LobbyError> {
  return notImplemented('HB-051', 'joinLobby');
}

/** Leaves; host passes to the earliest remaining joiner; empty lobbies are deleted. SPEC LOBBY-012. */
export function leaveLobby(reg: LobbyRegistry, playerId: string, nowMs: number): Result<LobbyRegistry, LobbyError> {
  return notImplemented('HB-051', 'leaveLobby');
}

/** Public lobbies not in a match and not full; sorted by player count desc, then createdAt asc. SPEC LOBBY-013. */
export function listPublicLobbies(reg: LobbyRegistry): readonly LobbyInfo[] {
  return notImplemented('HB-051', 'listPublicLobbies');
}

/** Joins the first lobby of listPublicLobbies, or creates a public 'kitchen' lobby of 8. SPEC LOBBY-014. */
export function quickMatch(reg: LobbyRegistry, playerId: string, nowMs: number, rng: Rng): Result<{ readonly registry: LobbyRegistry; readonly code: string }, LobbyError> {
  return notImplemented('HB-051', 'quickMatch');
}

/** Removes lobbies whose lastActiveAtMs is older than IDLE_EXPIRY_MS. SPEC LOBBY-015. */
export function expireIdle(reg: LobbyRegistry, nowMs: number): LobbyRegistry {
  return notImplemented('HB-051', 'expireIdle');
}
