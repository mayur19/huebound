import type { RoomDef } from '../rooms/room.js';
import type { HidePlan } from './hider-bot.js';
import { notImplemented } from '../util/errors.js';

export interface SeekSimulation {
  readonly foundOrder: readonly number[];
  /** Seek-relative time of each find, same order as foundOrder. */
  readonly foundAtMs: readonly number[];
  readonly wrongTags: number;
  readonly elapsedMs: number;
}

/**
 * Headless seek simulation: one seeker bot (20 Hz decisions, WALK_SPEED,
 * same tag rules as players) against static hiders. SPEC BOT-010..BOT-013.
 */
export function simulateSeek(room: RoomDef, hiders: readonly HidePlan[], seed: number, maxMs: number): SeekSimulation {
  return notImplemented('HB-071', 'simulateSeek');
}
