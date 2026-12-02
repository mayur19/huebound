export type Phase = 'lobby' | 'countdown' | 'hide' | 'seek' | 'results' | 'ended';
export type Role = 'hider' | 'seeker' | 'spectator';
export type Winner = 'hiders' | 'seekers';

export interface MatchConfig {
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly countdownMs: number;
  readonly hideMs: number;
  readonly seekMs: number;
  readonly resultsMs: number;
  /** null = automatic: every player seeks at least once (SPEC GAME-007). */
  readonly rounds: number | null;
  readonly wrongTagPenaltyMs: number;
  readonly reconnectGraceMs: number;
  /** Minimum time between two tag attempts by the same seeker. */
  readonly tagCooldownMs: number;
  /** How long a hider shimmers after moving or repainting during seek. */
  readonly wetPaintMs: number;
  /** When every hider has confirmed, the hide phase ends at most this long after the last confirmation. */
  readonly allConfirmedGraceMs: number;
}

export interface PlayerState {
  readonly id: string;
  readonly name: string;
  readonly joinOrder: number;
  readonly connected: boolean;
  readonly ready: boolean;
  readonly role: Role;
  readonly found: boolean;
  readonly foundAtMs: number | null;
  readonly score: number;
  readonly hideConfirmed: boolean;
  /** Seek-phase time until which the hider shows wet-paint shimmer; null when dry. */
  readonly wetUntilMs: number | null;
  /** Time of disconnection while a match is running; null when connected. */
  readonly disconnectedAtMs: number | null;
  /** Time of this seeker's last accepted tag attempt; null if none this round. */
  readonly lastTagAtMs: number | null;
}

export interface MatchState {
  readonly config: MatchConfig;
  readonly phase: Phase;
  /** 1-based; 0 while in the lobby. */
  readonly round: number;
  readonly totalRounds: number;
  readonly phaseStartedAtMs: number;
  readonly phaseEndsAtMs: number | null;
  readonly players: readonly PlayerState[];
  readonly nextJoinOrder: number;
  readonly lastWinner: Winner | null;
}

export type MatchEvent =
  | { readonly type: 'player_joined'; readonly playerId: string; readonly name: string; readonly atMs: number }
  | { readonly type: 'player_left'; readonly playerId: string; readonly atMs: number }
  | { readonly type: 'player_disconnected'; readonly playerId: string; readonly atMs: number }
  | { readonly type: 'player_reconnected'; readonly playerId: string; readonly atMs: number }
  | { readonly type: 'set_ready'; readonly playerId: string; readonly ready: boolean; readonly atMs: number }
  | { readonly type: 'start_requested'; readonly playerId: string; readonly atMs: number }
  | { readonly type: 'hide_confirmed'; readonly playerId: string; readonly atMs: number }
  | { readonly type: 'hider_moved'; readonly playerId: string; readonly atMs: number }
  | { readonly type: 'tag_resolved'; readonly seekerId: string; readonly targetId: string | null; readonly atMs: number }
  | { readonly type: 'tick'; readonly atMs: number };

export type RejectReason =
  | 'lobby_full'
  | 'duplicate_player'
  | 'unknown_player'
  | 'not_host'
  | 'not_enough_players'
  | 'not_all_ready'
  | 'wrong_phase'
  | 'not_a_seeker'
  | 'already_found'
  | 'cooldown'
  | 'rate_limited';

export type MatchEffect =
  | { readonly type: 'phase_changed'; readonly phase: Phase; readonly round: number }
  | { readonly type: 'hider_found'; readonly hiderId: string; readonly seekerId: string; readonly atMs: number }
  | { readonly type: 'wrong_tag'; readonly seekerId: string; readonly atMs: number }
  | { readonly type: 'round_ended'; readonly round: number; readonly winner: Winner }
  | { readonly type: 'match_ended' }
  | { readonly type: 'timer_penalty'; readonly seekerId: string; readonly penaltyMs: number; readonly newEndsAtMs: number }
  | { readonly type: 'wet_paint'; readonly hiderId: string; readonly untilMs: number }
  | { readonly type: 'player_removed'; readonly playerId: string; readonly reason: 'left' | 'timeout' }
  | { readonly type: 'host_changed'; readonly hostId: string | null }
  | { readonly type: 'rejected'; readonly reason: RejectReason; readonly event: MatchEvent['type'] };

export interface Transition {
  readonly state: MatchState;
  readonly effects: readonly MatchEffect[];
}
