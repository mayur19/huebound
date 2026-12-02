import type { Quat } from './quat.js';
import type { Vec3 } from './vec3.js';
import { cross, normalize, sub, dot } from './vec3.js';

/**
 * 4x4 matrix, column-major (element (row r, col c) at index c*4 + r), matching
 * the OpenGL convention. Right-handed world, camera looks down -Z.
 */
export type Mat4 = Readonly<Float64Array>;
export type Vec4 = readonly [number, number, number, number];

function make(values: readonly number[]): Mat4 {
  if (values.length !== 16) {
    throw new RangeError(`mat4: expected 16 values, got ${values.length}`);
  }
  return Float64Array.from(values);
}

export function identity(): Mat4 {
  return make([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float64Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
      out[c * 4 + r] = s;
    }
  }
  return out;
}

/** Multiplies any number of matrices left to right: compose(A, B, C) = A*B*C. */
export function compose(...ms: readonly Mat4[]): Mat4 {
  return ms.reduce((acc, m) => multiply(acc, m), identity());
}

export function translation(t: Vec3): Mat4 {
  return make([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1]);
}

export function scaling(s: Vec3): Mat4 {
  return make([s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1]);
}

export function rotationY(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return make([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

export function rotationX(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return make([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}

export function rotationZ(rad: number): Mat4 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return make([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function fromQuat(q: Quat): Mat4 {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  return make([
    1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,
    2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,
    2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,
    0, 0, 0, 1,
  ]);
}

/** OpenGL-style perspective projection; NDC z in [-1, 1]. */
export function perspective(fovYRad: number, aspect: number, near: number, far: number): Mat4 {
  if (!(near > 0) || !(far > near) || !(aspect > 0) || !(fovYRad > 0 && fovYRad < Math.PI)) {
    throw new RangeError('perspective: invalid parameters');
  }
  const f = 1 / Math.tan(fovYRad / 2);
  const nf = 1 / (near - far);
  return make([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

/** View matrix for a camera at `eye` looking at `target`. */
export function lookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const zAxis = normalize(sub(eye, target));
  const xAxis = normalize(cross(up, zAxis));
  const yAxis = cross(zAxis, xAxis);
  if (xAxis[0] === 0 && xAxis[1] === 0 && xAxis[2] === 0) {
    throw new RangeError('lookAt: up vector is parallel to view direction');
  }
  return make([
    xAxis[0], yAxis[0], zAxis[0], 0,
    xAxis[1], yAxis[1], zAxis[1], 0,
    xAxis[2], yAxis[2], zAxis[2], 0,
    -dot(xAxis, eye), -dot(yAxis, eye), -dot(zAxis, eye), 1,
  ]);
}

export function transformPoint4(m: Mat4, p: Vec3): Vec4 {
  const [x, y, z] = p;
  return [
    m[0]! * x + m[4]! * y + m[8]! * z + m[12]!,
    m[1]! * x + m[5]! * y + m[9]! * z + m[13]!,
    m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
    m[3]! * x + m[7]! * y + m[11]! * z + m[15]!,
  ];
}

/** Transforms a point (w = 1) and returns the affine xyz (no divide). */
export function transformPoint(m: Mat4, p: Vec3): Vec3 {
  const v = transformPoint4(m, p);
  return [v[0], v[1], v[2]];
}

/** Transforms a direction (w = 0). */
export function transformDir(m: Mat4, d: Vec3): Vec3 {
  const [x, y, z] = d;
  return [
    m[0]! * x + m[4]! * y + m[8]! * z,
    m[1]! * x + m[5]! * y + m[9]! * z,
    m[2]! * x + m[6]! * y + m[10]! * z,
  ];
}

export function transpose(m: Mat4): Mat4 {
  const out = new Float64Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = m[r * 4 + c]!;
  return out;
}

/** General 4x4 inverse via cofactors. Throws on singular matrices. */
export function invert(m: Mat4): Mat4 {
  const a = m;
  const b00 = a[0]! * a[5]! - a[1]! * a[4]!;
  const b01 = a[0]! * a[6]! - a[2]! * a[4]!;
  const b02 = a[0]! * a[7]! - a[3]! * a[4]!;
  const b03 = a[1]! * a[6]! - a[2]! * a[5]!;
  const b04 = a[1]! * a[7]! - a[3]! * a[5]!;
  const b05 = a[2]! * a[7]! - a[3]! * a[6]!;
  const b06 = a[8]! * a[13]! - a[9]! * a[12]!;
  const b07 = a[8]! * a[14]! - a[10]! * a[12]!;
  const b08 = a[8]! * a[15]! - a[11]! * a[12]!;
  const b09 = a[9]! * a[14]! - a[10]! * a[13]!;
  const b10 = a[9]! * a[15]! - a[11]! * a[13]!;
  const b11 = a[10]! * a[15]! - a[11]! * a[14]!;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-15) {
    throw new RangeError('invert: matrix is singular');
  }
  const d = 1 / det;
  return make([
    (a[5]! * b11 - a[6]! * b10 + a[7]! * b09) * d,
    (a[2]! * b10 - a[1]! * b11 - a[3]! * b09) * d,
    (a[13]! * b05 - a[14]! * b04 + a[15]! * b03) * d,
    (a[10]! * b04 - a[9]! * b05 - a[11]! * b03) * d,
    (a[6]! * b08 - a[4]! * b11 - a[7]! * b07) * d,
    (a[0]! * b11 - a[2]! * b08 + a[3]! * b07) * d,
    (a[14]! * b02 - a[12]! * b05 - a[15]! * b01) * d,
    (a[8]! * b05 - a[10]! * b02 + a[11]! * b01) * d,
    (a[4]! * b10 - a[5]! * b08 + a[7]! * b06) * d,
    (a[1]! * b08 - a[0]! * b10 - a[3]! * b06) * d,
    (a[12]! * b04 - a[13]! * b02 + a[15]! * b00) * d,
    (a[9]! * b02 - a[8]! * b04 - a[11]! * b00) * d,
    (a[5]! * b07 - a[4]! * b09 - a[6]! * b06) * d,
    (a[0]! * b09 - a[1]! * b07 + a[2]! * b06) * d,
    (a[13]! * b01 - a[12]! * b03 - a[14]! * b00) * d,
    (a[8]! * b03 - a[9]! * b01 + a[10]! * b00) * d,
  ]);
}
