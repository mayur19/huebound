import type { Rgb } from '../../src/render/framebuffer.js';

/** Solid RGBA8 image. */
export function solidImage(width: number, height: number, rgb: Rgb): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = rgb[0]; out[i + 1] = rgb[1]; out[i + 2] = rgb[2]; out[i + 3] = 255;
  }
  return out;
}

/** Rectangle mask [x0, x1) x [y0, y1). */
export function rectMask(width: number, height: number, x0: number, y0: number, x1: number, y1: number): Uint8Array {
  const m = new Uint8Array(width * height);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * width + x] = 1;
  return m;
}

/** Copy of `base` with `rgb` written wherever mask = 1. */
export function paintMask(base: Uint8ClampedArray, mask: Uint8Array, rgb: Rgb): Uint8ClampedArray {
  const out = Uint8ClampedArray.from(base);
  mask.forEach((v, p) => {
    if (v) { out[p * 4] = rgb[0]; out[p * 4 + 1] = rgb[1]; out[p * 4 + 2] = rgb[2]; out[p * 4 + 3] = 255; }
  });
  return out;
}

/** Copy of `base` with fn(x, y) written wherever mask = 1. */
export function paintMaskFn(base: Uint8ClampedArray, mask: Uint8Array, width: number, fn: (x: number, y: number) => Rgb): Uint8ClampedArray {
  const out = Uint8ClampedArray.from(base);
  mask.forEach((v, p) => {
    if (!v) return;
    const c = fn(p % width, Math.floor(p / width));
    out[p * 4] = c[0]; out[p * 4 + 1] = c[1]; out[p * 4 + 2] = c[2]; out[p * 4 + 3] = 255;
  });
  return out;
}

/** Image from a per-pixel function. */
export function imageFromFn(width: number, height: number, fn: (x: number, y: number) => Rgb): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = fn(x, y);
    const i = (y * width + x) * 4;
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
  }
  return out;
}
