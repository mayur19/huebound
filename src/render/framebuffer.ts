/**
 * RGBA8 color buffer plus a float depth buffer. Framebuffers are the one
 * sanctioned mutable structure in the renderer: they are hot-path scratch
 * memory, written in place for performance.
 */
export interface Framebuffer {
  readonly width: number;
  readonly height: number;
  /** Row-major RGBA, row 0 is the TOP of the image. Length = width*height*4. */
  readonly color: Uint8ClampedArray;
  /** Row-major depth in [0, 1]; 1 = far plane. Length = width*height. */
  readonly depth: Float32Array;
}

export type Rgba = readonly [number, number, number, number];
export type Rgb = readonly [number, number, number];

export const MAX_DIMENSION = 4096;

export function createFramebuffer(width: number, height: number): Framebuffer {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError(`createFramebuffer: invalid size ${width}x${height}`);
  }
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new RangeError(`createFramebuffer: size exceeds ${MAX_DIMENSION}`);
  }
  return {
    width,
    height,
    color: new Uint8ClampedArray(width * height * 4),
    depth: new Float32Array(width * height).fill(1),
  };
}

export function clearFramebuffer(fb: Framebuffer, rgba: Rgba): void {
  const c = fb.color;
  for (let i = 0; i < c.length; i += 4) {
    c[i] = rgba[0];
    c[i + 1] = rgba[1];
    c[i + 2] = rgba[2];
    c[i + 3] = rgba[3];
  }
  fb.depth.fill(1);
}

export function getPixel(fb: Framebuffer, x: number, y: number): Rgba {
  if (x < 0 || y < 0 || x >= fb.width || y >= fb.height) {
    throw new RangeError(`getPixel: (${x}, ${y}) outside ${fb.width}x${fb.height}`);
  }
  const i = (y * fb.width + x) * 4;
  return [fb.color[i]!, fb.color[i + 1]!, fb.color[i + 2]!, fb.color[i + 3]!];
}

export function getDepth(fb: Framebuffer, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= fb.width || y >= fb.height) {
    throw new RangeError(`getDepth: (${x}, ${y}) outside ${fb.width}x${fb.height}`);
  }
  return fb.depth[y * fb.width + x]!;
}

/** Counts pixels whose RGB equals the given color. */
export function countPixels(fb: Framebuffer, rgb: Rgb): number {
  let n = 0;
  const c = fb.color;
  for (let i = 0; i < c.length; i += 4) {
    if (c[i] === rgb[0] && c[i + 1] === rgb[1] && c[i + 2] === rgb[2]) n++;
  }
  return n;
}
