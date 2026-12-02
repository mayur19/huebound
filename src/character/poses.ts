import type { BoneName } from '../mesh/mannequin.js';
import type { Pose } from './skeleton.js';
import { notImplemented } from '../util/errors.js';

/** Pose ids required by SPEC CHAR-010. */
export const REQUIRED_POSE_IDS = [
  'stand', 't-pose', 'sit', 'crouch', 'kneel', 'lie-back', 'lie-side', 'reach-up',
  'lean-left', 'lean-right', 'curl', 'statue',
] as const;

export function poseLibrary(): readonly Pose[] {
  return notImplemented('HB-022', 'poseLibrary');
}

export interface JointLimit {
  readonly bone: BoneName;
  /** Maximum rotation angle from bind, in radians. */
  readonly maxAngle: number;
}

/** Pose editing: returns a new pose with `bone` rotated, clamped to the joint limit table of SPEC CHAR-011. */
export function rotateJoint(pose: Pose, bone: BoneName, axis: readonly [number, number, number], radians: number): Pose {
  return notImplemented('HB-022', 'rotateJoint');
}
