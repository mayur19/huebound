import type { Vec3 } from '../math/vec3.js';
import type { Texture } from '../render/texture.js';
import type { RoomDef } from '../rooms/room.js';
import { notImplemented } from '../util/errors.js';

export interface HidePlan {
  readonly position: Vec3;
  readonly yaw: number;
  readonly poseId: string;
  /** 256x256 body texture. */
  readonly texture: Texture;
  /** The bot's own evaluation with camouflageScore (0..100). */
  readonly expectedScore: number;
}

export interface HiderBotOptions {
  readonly seed: number;
  /** Candidate spots evaluated (default 24). */
  readonly candidates?: number;
}

/** Chooses spot, pose and paint maximising the camouflage metric. Deterministic per seed. SPEC BOT-001..BOT-004. */
export function planHide(room: RoomDef, opts: HiderBotOptions): HidePlan {
  return notImplemented('HB-070', 'planHide');
}
