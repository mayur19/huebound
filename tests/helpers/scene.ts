import type { Vec3 } from '../../src/math/vec3.js';
import type { Camera } from '../../src/render/camera.js';

/** Camera at `eye` looking at `target`, 90 deg vertical fov unless given. */
export function camAt(eye: Vec3, target: Vec3, fovYRad = Math.PI / 2, near = 0.1, far = 50): Camera {
  return { eye, target, up: [0, 1, 0], fovYRad, near, far };
}

export const close = (a: number, b: number, eps: number): boolean => Math.abs(a - b) <= eps;
