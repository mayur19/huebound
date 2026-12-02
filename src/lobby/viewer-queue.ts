import type { Result } from '../util/errors.js';
import { notImplemented } from '../util/errors.js';

export const MAX_QUEUE_LENGTH = 200;

export interface ViewerQueueConfig {
  /** A viewer who played in one of the last `cooldownMatches` matches is skipped. */
  readonly cooldownMatches: number;
}

export interface ViewerQueue {
  readonly config: ViewerQueueConfig;
  readonly waiting: readonly { readonly name: string; readonly joinedAtMs: number }[];
  /** Names that played, most recent match last. */
  readonly recentMatches: readonly (readonly string[])[];
}

export type QueueError = 'duplicate' | 'queue_full' | 'invalid_name' | 'not_queued';

export function createViewerQueue(config: ViewerQueueConfig): ViewerQueue {
  return notImplemented('HB-053', 'createViewerQueue');
}

/** Names compare case-insensitively after trimming; 1-24 chars of the player-name charset. SPEC STREAM-001. */
export function enqueueViewer(q: ViewerQueue, name: string, nowMs: number): Result<ViewerQueue, QueueError> {
  return notImplemented('HB-053', 'enqueueViewer');
}

export function removeViewer(q: ViewerQueue, name: string): Result<ViewerQueue, QueueError> {
  return notImplemented('HB-053', 'removeViewer');
}

/** 1-based position, or null. */
export function queuePosition(q: ViewerQueue, name: string): number | null {
  return notImplemented('HB-053', 'queuePosition');
}

/** Takes up to `slots` eligible viewers in FIFO order, records them as a match. SPEC STREAM-002..STREAM-004. */
export function admitForMatch(q: ViewerQueue, slots: number): { readonly queue: ViewerQueue; readonly admitted: readonly string[] } {
  return notImplemented('HB-053', 'admitForMatch');
}

/** Streamer mode never shows the join code: every symbol becomes '*', the dash is kept. SPEC STREAM-005. */
export function redactJoinCode(display: string): string {
  return notImplemented('HB-053', 'redactJoinCode');
}
