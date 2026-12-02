import type { Mat4 } from '../math/mat4.js';
import { lookAt, multiply, perspective } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';
import { add, UP } from '../math/vec3.js';
import { clamp } from '../math/scalar.js';

export interface Camera {
  readonly eye: Vec3;
  readonly target: Vec3;
  readonly up: Vec3;
  readonly fovYRad: number;
  readonly near: number;
  readonly far: number;
}

export interface OrbitState {
  readonly target: Vec3;
  /** Rotation around +Y in radians; 0 places the eye on +Z looking toward -Z. */
  readonly yaw: number;
  /** Elevation in radians, clamped to (-PI/2, PI/2). */
  readonly pitch: number;
  readonly distance: number;
}

export const DEFAULT_FOV_Y = Math.PI / 3;
export const DEFAULT_NEAR = 0.1;
export const DEFAULT_FAR = 100;
export const PITCH_LIMIT = Math.PI / 2 - 0.01;

export function orbitEye(o: OrbitState): Vec3 {
  const cp = Math.cos(o.pitch);
  const offset: Vec3 = [o.distance * cp * Math.sin(o.yaw), o.distance * Math.sin(o.pitch), o.distance * cp * Math.cos(o.yaw)];
  return add(o.target, offset);
}

export function orbitToCamera(o: OrbitState): Camera {
  return { eye: orbitEye(o), target: o.target, up: UP, fovYRad: DEFAULT_FOV_Y, near: DEFAULT_NEAR, far: DEFAULT_FAR };
}

export function rotateOrbit(o: OrbitState, dYaw: number, dPitch: number): OrbitState {
  return { ...o, yaw: o.yaw + dYaw, pitch: clamp(o.pitch + dPitch, -PITCH_LIMIT, PITCH_LIMIT) };
}

export function zoomOrbit(o: OrbitState, factor: number, minDist = 0.5, maxDist = 50): OrbitState {
  if (!(factor > 0)) throw new RangeError('zoomOrbit: factor must be positive');
  return { ...o, distance: clamp(o.distance * factor, minDist, maxDist) };
}

export interface CameraMatrices {
  readonly view: Mat4;
  readonly proj: Mat4;
  readonly viewProj: Mat4;
}

export function cameraMatrices(cam: Camera, aspect: number): CameraMatrices {
  const view = lookAt(cam.eye, cam.target, cam.up);
  const proj = perspective(cam.fovYRad, aspect, cam.near, cam.far);
  return { view, proj, viewProj: multiply(proj, view) };
}
