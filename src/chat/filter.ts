import { notImplemented } from '../util/errors.js';

export const MAX_CHAT_LENGTH = 200;

/** Placeholder blocklist; operators supply their own list via configuration. */
export const DEFAULT_BLOCKLIST: readonly string[] = ['darn', 'heck', 'frick'];

export interface FilterResult {
  readonly text: string;
  readonly flagged: boolean;
  /** True when the message became empty and must be dropped. */
  readonly dropped: boolean;
}

/** Lowercase, leetspeak folding (0>o 1>i 3>e 4>a 5>s 7>t @>a $>s), collapse 3+ repeats to 1. SPEC CHAT-002. */
export function foldForMatching(word: string): string {
  return notImplemented('HB-054', 'foldForMatching');
}

/** Sanitise + mask. SPEC CHAT-001..CHAT-005. */
export function filterChat(text: string, blocklist: readonly string[]): FilterResult {
  return notImplemented('HB-054', 'filterChat');
}
