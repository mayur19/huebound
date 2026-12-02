import type { Framebuffer, Rgb } from '../render/framebuffer.js';
import type { Texture } from '../render/texture.js';
import { notImplemented } from '../util/errors.js';

/** Mean colour of the (2r+1)^2 window around (x, y), clipped to the frame, rounded. SPEC PAINT-020. */
export function eyedropColor(fb: Framebuffer, x: number, y: number, radius: number): Rgb {
  return notImplemented('HB-019', 'eyedropColor');
}

/** Copies a size x size patch centred on (x, y) (clamped at borders) as a repeatable pattern texture. SPEC PAINT-021. */
export function eyedropPattern(fb: Framebuffer, x: number, y: number, size: number): Texture {
  return notImplemented('HB-019', 'eyedropPattern');
}
