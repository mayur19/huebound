import type { Mat4 } from '../math/mat4.js';
import type { Mesh } from '../mesh/mesh.js';
import type { Pose, Skeleton } from './skeleton.js';
import { notImplemented } from '../util/errors.js';

export interface SkinnedMesh {
  readonly bindMesh: Mesh;
  /** Up to 4 bone indices per vertex. */
  readonly boneIndices: Uint8Array;
  /** 4 weights per vertex summing to 1. */
  readonly boneWeights: Float32Array;
  /** Inverse bind matrices, one per bone. */
  readonly inverseBind: readonly Mat4[];
}

/** Linear blend skinning. SPEC CHAR-003. */
export function skinMesh(skinned: SkinnedMesh, jointMatrices: readonly Mat4[]): Mesh {
  return notImplemented('HB-021', 'skinMesh');
}

/** Skinned, UV-unwrapped mannequin (SPEC CHAR-004..CHAR-006). Body texture is 256x256. */
export function createSkinnedMannequin(): { readonly skeleton: Skeleton; readonly skinned: SkinnedMesh } {
  return notImplemented('HB-021', 'createSkinnedMannequin');
}

/** Convenience: pose and skin in one step, returning a world-space mesh at the origin. */
export function posedMannequin(pose: Pose): Mesh {
  return notImplemented('HB-021', 'posedMannequin');
}
