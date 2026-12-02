import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as m4 from '../../src/math/mat4.js';
import * as q from '../../src/math/quat.js';
import * as v3 from '../../src/math/vec3.js';
import type { Vec3 } from '../../src/math/vec3.js';

const near = (a: Vec3, b: Vec3, eps = 1e-9): void => assert.ok(v3.equals(a, b, eps), `${a} != ${b}`);

describe('vec3', () => {
  it('cross follows the right-hand rule', () => near(v3.cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]));
  it('normalize returns unit length and leaves zero alone', () => {
    assert.ok(Math.abs(v3.length(v3.normalize([3, 4, 12])) - 1) < 1e-12);
    near(v3.normalize([0, 0, 0]), [0, 0, 0]);
  });
  it('operations do not mutate inputs', () => {
    const a: Vec3 = Object.freeze([1, 2, 3]) as Vec3;
    v3.add(a, a); v3.scale(a, 2); v3.normalize(a);
    assert.deepEqual(a, [1, 2, 3]);
  });
});

describe('mat4', () => {
  it('identity * M = M', () => {
    const m = m4.translation([1, 2, 3]);
    assert.deepEqual(Array.from(m4.multiply(m4.identity(), m)), Array.from(m));
  });
  it('translation moves points but not directions', () => {
    near(m4.transformPoint(m4.translation([1, 2, 3]), [1, 1, 1]), [2, 3, 4]);
    near(m4.transformDir(m4.translation([1, 2, 3]), [1, 1, 1]), [1, 1, 1]);
  });
  it('rotationY(90deg) maps +X to -Z', () => near(m4.transformPoint(m4.rotationY(Math.PI / 2), [1, 0, 0]), [0, 0, -1], 1e-12));
  it('rotationX(90deg) maps +Y to +Z', () => near(m4.transformPoint(m4.rotationX(Math.PI / 2), [0, 1, 0]), [0, 0, 1], 1e-12));
  it('invert(M) * M = I', () => {
    const m = m4.compose(m4.translation([1, -2, 3]), m4.rotationY(0.7), m4.scaling([2, 3, 4]));
    const r = m4.multiply(m4.invert(m), m);
    Array.from(m4.identity()).forEach((v, i) => assert.ok(Math.abs(r[i]! - v) < 1e-12));
  });
  it('invert throws on singular matrices', () => assert.throws(() => m4.invert(m4.scaling([1, 0, 1])), RangeError));
  it('lookAt puts the target on the -Z axis', () => {
    const view = m4.lookAt([3, 4, 5], [0, 1, 0], [0, 1, 0]);
    const p = m4.transformPoint(view, [0, 1, 0]);
    assert.ok(Math.abs(p[0]) < 1e-12 && Math.abs(p[1]) < 1e-12 && p[2] < 0);
  });
  it('perspective maps near/far to NDC -1/+1', () => {
    const p = m4.perspective(Math.PI / 2, 1, 1, 10);
    const n = m4.transformPoint4(p, [0, 0, -1]);
    const f = m4.transformPoint4(p, [0, 0, -10]);
    assert.ok(Math.abs(n[2] / n[3] + 1) < 1e-12 && Math.abs(f[2] / f[3] - 1) < 1e-12);
  });
  it('perspective rejects invalid parameters', () => assert.throws(() => m4.perspective(1, 1, 0, 10), RangeError));
});

describe('quat', () => {
  it('rotates like the equivalent matrix', () => {
    const qq = q.fromAxisAngle([0, 1, 0], 0.9);
    near(q.rotateVec(qq, [1, 2, 3]), m4.transformPoint(m4.rotationY(0.9), [1, 2, 3]), 1e-12);
    near(m4.transformPoint(m4.fromQuat(qq), [1, 2, 3]), m4.transformPoint(m4.rotationY(0.9), [1, 2, 3]), 1e-12);
  });
  it('multiply composes rotations', () => {
    const a = q.fromAxisAngle([0, 0, 1], 0.3);
    const b = q.fromAxisAngle([0, 0, 1], 0.4);
    near(q.rotateVec(q.multiply(a, b), [1, 0, 0]), q.rotateVec(q.fromAxisAngle([0, 0, 1], 0.7), [1, 0, 0]), 1e-12);
  });
  it('slerp hits the endpoints and the midpoint', () => {
    const a = q.IDENTITY_QUAT;
    const b = q.fromAxisAngle([0, 1, 0], Math.PI / 2);
    near(q.rotateVec(q.slerp(a, b, 0.5), [1, 0, 0]), q.rotateVec(q.fromAxisAngle([0, 1, 0], Math.PI / 4), [1, 0, 0]), 1e-9);
    near(q.rotateVec(q.slerp(a, b, 1), [1, 0, 0]), q.rotateVec(b, [1, 0, 0]), 1e-9);
  });
});
