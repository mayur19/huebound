import type { Vec3 } from '../math/vec3.js';
import { normalize } from '../math/vec3.js';
import type { Rgb } from './framebuffer.js';

export interface Lighting {
  /** Direction the light travels (from the light toward the scene), unit length. */
  readonly direction: Vec3;
  readonly ambient: number;
  readonly diffuse: number;
}

export const DEFAULT_LIGHTING: Lighting = {
  direction: normalize([-0.4, -1, -0.6]),
  ambient: 0.35,
  diffuse: 0.65,
};

/** Lambert intensity for a unit normal: ambient + diffuse * max(0, n . -L). */
export function lambert(normal: Vec3, light: Lighting): number {
  const d = -(normal[0] * light.direction[0] + normal[1] * light.direction[1] + normal[2] * light.direction[2]);
  return light.ambient + light.diffuse * Math.max(0, d);
}

/** Scales an sRGB color by an intensity, rounding and clamping to 0-255. */
export function shade(rgb: Rgb, intensity: number): Rgb {
  const f = (c: number): number => Math.min(255, Math.max(0, Math.round(c * intensity)));
  return [f(rgb[0]), f(rgb[1]), f(rgb[2])];
}
