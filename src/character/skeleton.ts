import type { Mat4 } from '../math/mat4.js';
import type { Quat } from '../math/quat.js';
import type { Vec3 } from '../math/vec3.js';
import type { BoneName } from '../mesh/mannequin.js';
import { notImplemented } from '../util/errors.js';

export interface Bone {
  readonly name: BoneName;
  /** Index of the parent bone, -1 for the root (pelvis). Parents precede children. */
  readonly parent: number;
  /** Joint position relative to the parent joint in the bind pose (metres). */
  readonly offset: Vec3;
}

export interface Skeleton {
  readonly bones: readonly Bone[];
}

/** Local joint rotations by bone name; missing bones use identity. */
export interface Pose {
  readonly id: string;
  readonly rootOffset: Vec3;
  readonly rotations: Readonly<Partial<Record<BoneName, Quat>>>;
}

/** The mannequin skeleton with the joint table of SPEC CHAR-001. */
export function createMannequinSkeleton(): Skeleton {
  return notImplemented('HB-020', 'createMannequinSkeleton');
}

/** World-space joint matrices: W[i] = W[parent] * T(offset) * R(rotation); root adds rootOffset. SPEC CHAR-002. */
export function computeJointMatrices(skeleton: Skeleton, pose: Pose): readonly Mat4[] {
  return notImplemented('HB-020', 'computeJointMatrices');
}

/** World-space joint positions (translation column of each joint matrix). */
export function jointPositions(skeleton: Skeleton, pose: Pose): readonly Vec3[] {
  return notImplemented('HB-020', 'jointPositions');
}
