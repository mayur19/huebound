/**
 * Conformance: skeleton, skinning, UV layout, poses (SPEC CHAR-001..CHAR-011).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { poseLibrary, REQUIRED_POSE_IDS, rotateJoint } from '../../src/character/poses.js';
import type { Pose } from '../../src/character/skeleton.js';
import { computeJointMatrices, createMannequinSkeleton, jointPositions } from '../../src/character/skeleton.js';
import { createSkinnedMannequin, posedMannequin, skinMesh } from '../../src/character/skinning.js';
import { fromAxisAngle } from '../../src/math/quat.js';
import type { Vec3 } from '../../src/math/vec3.js';
import { BONE_NAMES } from '../../src/mesh/mannequin.js';
import { meshBounds } from '../../src/mesh/mesh.js';

const BIND: Pose = { id: 'bind', rootOffset: [0, 0, 0], rotations: {} };
const near = (a: Vec3, b: Vec3, eps = 1e-6) => assert.ok(a.every((v, i) => Math.abs(v - b[i]!) <= eps), `${a} != ${b}`);
const joint = (pose: Pose, name: (typeof BONE_NAMES)[number]) => {
  const skel = createMannequinSkeleton();
  return jointPositions(skel, pose)[skel.bones.findIndex((b) => b.name === name)]!;
};

describe('CHAR skeleton', () => {
  it('CHAR-001a has the 11 bones in BONE_NAMES order with parents first', () => {
    const s = createMannequinSkeleton();
    assert.deepEqual(s.bones.map((b) => b.name), [...BONE_NAMES]);
    s.bones.forEach((b, i) => assert.ok(b.parent < i));
  });
  it('CHAR-001b bind-pose joint positions match the joint table', () => {
    near(joint(BIND, 'pelvis'), [0, 0.98, 0]);
    near(joint(BIND, 'head'), [0, 1.58, 0]);
    near(joint(BIND, 'lowerArm_L'), [0.22, 1.23, 0]);
    near(joint(BIND, 'lowerLeg_R'), [-0.1, 0.45, 0]);
  });
  it('CHAR-002a raising the left upper arm 90 deg about +Z moves the elbow out to the side', () => {
    near(joint({ ...BIND, rotations: { upperArm_L: fromAxisAngle([0, 0, 1], Math.PI / 2) } }, 'lowerArm_L'), [0.52, 1.53, 0]);
  });
  it('CHAR-002b parent rotation propagates to children', () => {
    near(joint({ ...BIND, rotations: { spine: fromAxisAngle([0, 1, 0], Math.PI / 2) } }, 'upperArm_L'), [0, 1.53, -0.22]);
  });
  it('CHAR-002c rootOffset translates every joint', () => {
    near(joint({ ...BIND, rootOffset: [1, -0.5, 2] }, 'head'), [1, 1.08, 2]);
  });
  it('CHAR-002d one matrix per bone', () => {
    assert.equal(computeJointMatrices(createMannequinSkeleton(), BIND).length, 11);
  });
});

describe('CHAR skinning and UVs', () => {
  it('CHAR-003a bind pose skinning reproduces the bind mesh', () => {
    const { skeleton, skinned } = createSkinnedMannequin();
    const out = skinMesh(skinned, computeJointMatrices(skeleton, BIND));
    out.positions.forEach((v, i) => assert.ok(Math.abs(v - skinned.bindMesh.positions[i]!) < 1e-5));
  });
  it('CHAR-003b weights are normalised', () => {
    const { skinned } = createSkinnedMannequin();
    for (let v = 0; v < skinned.boneWeights.length; v += 4) {
      const s = skinned.boneWeights[v]! + skinned.boneWeights[v + 1]! + skinned.boneWeights[v + 2]! + skinned.boneWeights[v + 3]!;
      assert.ok(Math.abs(s - 1) < 1e-5);
    }
  });
  it('CHAR-003c vertices fully bound to the forearm keep their distance to the elbow', () => {
    const { skeleton, skinned } = createSkinnedMannequin();
    const fore = BONE_NAMES.indexOf('lowerArm_L');
    const pose: Pose = { ...BIND, rotations: { lowerArm_L: fromAxisAngle([1, 0, 0], 1.2) } };
    const out = skinMesh(skinned, computeJointMatrices(skeleton, pose));
    const elbow0 = jointPositions(skeleton, BIND)[fore]!;
    const elbow1 = jointPositions(skeleton, pose)[fore]!;
    let checked = 0;
    for (let v = 0; v < skinned.boneWeights.length / 4; v++) {
      if (skinned.boneIndices[v * 4] !== fore || skinned.boneWeights[v * 4]! < 0.9999) continue;
      const p0 = [0, 1, 2].map((k) => skinned.bindMesh.positions[v * 3 + k]! - elbow0[k]!);
      const p1 = [0, 1, 2].map((k) => out.positions[v * 3 + k]! - elbow1[k]!);
      assert.ok(Math.abs(Math.hypot(...p0) - Math.hypot(...p1)) < 1e-4);
      checked++;
    }
    assert.ok(checked > 10);
  });
  it('CHAR-004 all UVs lie in [0, 1]', () => {
    const { skinned } = createSkinnedMannequin();
    for (const u of skinned.bindMesh.uvs) assert.ok(u >= 0 && u <= 1);
  });
  it('CHAR-005 UV triangles do not overlap (256x256 coverage test)', () => {
    const { skinned } = createSkinnedMannequin();
    const m = skinned.bindMesh;
    const cover = new Uint8Array(256 * 256);
    let overlaps = 0, covered = 0;
    for (let t = 0; t < m.indices.length / 3; t++) {
      const uv = [0, 1, 2].map((k) => [m.uvs[m.indices[t * 3 + k]! * 2]! * 256, m.uvs[m.indices[t * 3 + k]! * 2 + 1]! * 256]);
      const [a, b, c] = uv as [number[], number[], number[]];
      const area = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (c[0]! - a[0]!) * (b[1]! - a[1]!);
      if (area === 0) continue;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const px = x + 0.5, py = y + 0.5;
        const e = (p: number[], q: number[]) => ((q[0]! - p[0]!) * (py - p[1]!) - (q[1]! - p[1]!) * (px - p[0]!)) * Math.sign(area);
        if (e(a, b) > 0 && e(b, c) > 0 && e(c, a) > 0) {
          if (cover[y * 256 + x]) overlaps++; else covered++;
          cover[y * 256 + x] = 1;
        }
      }
    }
    assert.equal(overlaps, 0);
    assert.ok(covered >= 0.5 * 256 * 256, `only ${covered} texels used`);
  });
  it('CHAR-006 standing pose is 1.75-1.85 m tall with feet on y = 0', () => {
    const b = meshBounds(posedMannequin(BIND));
    assert.ok(Math.abs(b.min[1]) < 0.02);
    assert.ok(b.max[1] > 1.75 && b.max[1] < 1.85);
  });
});

describe('CHAR pose library', () => {
  it('CHAR-010a contains every required pose id exactly once', () => {
    const ids = poseLibrary().map((p) => p.id);
    for (const id of REQUIRED_POSE_IDS) assert.equal(ids.filter((x) => x === id).length, 1, id);
  });
  it('CHAR-010b all rotations are unit quaternions', () => {
    for (const p of poseLibrary()) for (const q of Object.values(p.rotations)) assert.ok(Math.abs(Math.hypot(...q!) - 1) < 1e-6, p.id);
  });
  it('CHAR-010c every pose rests on the floor (min y in [-0.01, 0.05])', () => {
    for (const p of poseLibrary()) {
      const y = meshBounds(posedMannequin(p)).min[1];
      assert.ok(y >= -0.01 && y <= 0.05, `${p.id}: ${y}`);
    }
  });
  it('CHAR-010d crouch is shorter than stand, lie-back is shorter than 0.6 m', () => {
    const lib = new Map(poseLibrary().map((p) => [p.id, p]));
    const h = (id: string) => meshBounds(posedMannequin(lib.get(id)!)).max[1];
    assert.ok(h('crouch') < h('stand') - 0.4);
    assert.ok(h('lie-back') < 0.6);
  });
  it('CHAR-011a rotateJoint clamps to the joint limit (head 60 deg)', () => {
    const p = rotateJoint(BIND, 'head', [1, 0, 0], (120 * Math.PI) / 180);
    const q = p.rotations.head!;
    assert.ok(Math.abs(2 * Math.acos(Math.min(1, Math.abs(q[3]))) - Math.PI / 3) < 1e-6);
  });
  it('CHAR-011b rotateJoint does not mutate the input pose', () => {
    const before = JSON.stringify(BIND);
    rotateJoint(BIND, 'spine', [0, 1, 0], 0.3);
    assert.equal(JSON.stringify(BIND), before);
  });
});
