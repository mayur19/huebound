import type { Vec3 } from '../math/vec3.js';
import type { CollisionWorld } from '../physics/collide.js';
import { notImplemented } from '../util/errors.js';

export const WALK_SPEED = 4;
export const GRAVITY = 20;
export const JUMP_SPEED = 6;

export interface MoveState {
  readonly position: Vec3;
  readonly velocityY: number;
  readonly grounded: boolean;
}

export interface MoveInput {
  readonly seq: number;
  readonly dtMs: number;
  /** move[0] = strafe right, move[2] = forward; length clamped to 1. */
  readonly move: Vec3;
  /** yaw 0 faces -Z; forward = (-sin yaw, 0, -cos yaw). */
  readonly yaw: number;
  readonly jump: boolean;
}

/** Deterministic movement step shared by client and server. SPEC NET-030..NET-033. */
export function stepMovement(world: CollisionWorld, state: MoveState, input: MoveInput): MoveState {
  return notImplemented('HB-043', 'stepMovement');
}

export interface Predictor {
  readonly state: MoveState;
  /** Inputs not yet acknowledged by the server, ascending seq. */
  readonly pending: readonly MoveInput[];
}

export function createPredictor(initial: MoveState): Predictor {
  return notImplemented('HB-043', 'createPredictor');
}

/** Applies an input locally and keeps it pending. */
export function predict(world: CollisionWorld, p: Predictor, input: MoveInput): Predictor {
  return notImplemented('HB-043', 'predict');
}

/** Server reconciliation: adopt the authoritative state for ackSeq, drop acked inputs, replay the rest. SPEC NET-034. */
export function reconcile(world: CollisionWorld, p: Predictor, serverState: MoveState, ackSeq: number): Predictor {
  return notImplemented('HB-043', 'reconcile');
}
