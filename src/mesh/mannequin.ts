import { compose, rotationZ, translation } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';
import type { Rgb } from '../render/framebuffer.js';
import type { Mesh } from './mesh.js';
import { mergeMeshes, transformMesh, triangleCount } from './mesh.js';
import { createBox, createCylinder } from './primitives.js';

/** Bone names shared with the (future) skeleton in src/character. */
export const BONE_NAMES = [
  'pelvis', 'spine', 'head',
  'upperArm_L', 'lowerArm_L', 'upperArm_R', 'lowerArm_R',
  'upperLeg_L', 'lowerLeg_L', 'upperLeg_R', 'lowerLeg_R',
] as const;
export type BoneName = (typeof BONE_NAMES)[number];

export interface MannequinPart {
  readonly bone: BoneName;
  readonly firstTriangle: number;
  readonly triangleCount: number;
}

export interface Mannequin {
  readonly mesh: Mesh;
  readonly parts: readonly MannequinPart[];
  /** Total standing height in metres (feet at y = 0). */
  readonly height: number;
}

export const MANNEQUIN_WHITE: Rgb = [240, 240, 236];
const LIMB_SEGMENTS = 8;

interface PartSpec {
  readonly bone: BoneName;
  readonly build: () => Mesh;
  readonly at: Vec3;
  readonly tiltZ?: number;
}

function limb(radius: number, length: number, rgb: Rgb): () => Mesh {
  return () => createCylinder(radius, length, LIMB_SEGMENTS, rgb);
}

function partSpecs(rgb: Rgb): readonly PartSpec[] {
  return [
    { bone: 'pelvis', build: () => createBox([0.34, 0.16, 0.2], rgb), at: [0, 0.98, 0] },
    { bone: 'spine', build: () => createBox([0.4, 0.5, 0.22], rgb), at: [0, 1.31, 0] },
    { bone: 'head', build: () => createBox([0.2, 0.24, 0.22], rgb), at: [0, 1.68, 0] },
    { bone: 'upperArm_L', build: limb(0.05, 0.3, rgb), at: [0.25, 1.38, 0], tiltZ: 0.12 },
    { bone: 'lowerArm_L', build: limb(0.045, 0.3, rgb), at: [0.29, 1.08, 0], tiltZ: 0.08 },
    { bone: 'upperArm_R', build: limb(0.05, 0.3, rgb), at: [-0.25, 1.38, 0], tiltZ: -0.12 },
    { bone: 'lowerArm_R', build: limb(0.045, 0.3, rgb), at: [-0.29, 1.08, 0], tiltZ: -0.08 },
    { bone: 'upperLeg_L', build: limb(0.07, 0.45, rgb), at: [0.1, 0.68, 0] },
    { bone: 'lowerLeg_L', build: limb(0.06, 0.45, rgb), at: [0.1, 0.225, 0] },
    { bone: 'upperLeg_R', build: limb(0.07, 0.45, rgb), at: [-0.1, 0.68, 0] },
    { bone: 'lowerLeg_R', build: limb(0.06, 0.45, rgb), at: [-0.1, 0.225, 0] },
  ];
}

/**
 * Builds the v0 mannequin from primitives in a neutral standing pose,
 * feet at y = 0, facing +Z. Real skinning replaces this in HB-020.
 */
export function createMannequin(rgb: Rgb = MANNEQUIN_WHITE): Mannequin {
  const placed = partSpecs(rgb).map((spec) => ({
    bone: spec.bone,
    mesh: transformMesh(spec.build(), compose(translation(spec.at), rotationZ(spec.tiltZ ?? 0))),
  }));
  let first = 0;
  const parts = placed.map((p) => {
    const count = triangleCount(p.mesh);
    const part: MannequinPart = { bone: p.bone, firstTriangle: first, triangleCount: count };
    first += count;
    return part;
  });
  return { mesh: mergeMeshes(placed.map((p) => p.mesh)), parts, height: 1.8 };
}
