import type { Mat4 } from '../math/mat4.js';
import type { Mesh } from '../mesh/mesh.js';
import type { Camera } from '../render/camera.js';
import type { Rgb } from '../render/framebuffer.js';
import type { Texture } from '../render/texture.js';

/** A painted mesh: geometry (with UVs) plus its body texture. */
export interface PaintTarget {
  readonly mesh: Mesh;
  readonly model: Mat4;
  readonly texture: Texture;
}

export interface PaintView {
  readonly camera: Camera;
  readonly width: number;
  readonly height: number;
}

export interface BrushStroke {
  /** Screen-space polyline in pixels (x right, y down). */
  readonly points: readonly (readonly [number, number])[];
  readonly radiusPx: number;
  readonly color: Rgb;
}

export type StencilPattern =
  | { readonly kind: 'checker'; readonly cell: number }
  | { readonly kind: 'stripes'; readonly period: number; readonly angleDeg: number }
  | { readonly kind: 'dots'; readonly spacing: number; readonly radius: number };
