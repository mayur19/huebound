import type { Rgba } from './framebuffer.js';
import { notImplemented } from '../util/errors.js';

/** RGBA8 texture; texel (0, 0) is the top-left, u grows right, v grows down. */
export interface Texture {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export type WrapMode = 'repeat' | 'clamp';
export type FilterMode = 'nearest' | 'bilinear' | 'trilinear';

export const MAX_TEXTURE_SIZE = 2048;

export function createTexture(width: number, height: number, data?: Uint8ClampedArray): Texture {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > MAX_TEXTURE_SIZE || height > MAX_TEXTURE_SIZE) {
    throw new RangeError(`createTexture: invalid size ${width}x${height}`);
  }
  if (data !== undefined && data.length !== width * height * 4) {
    throw new RangeError(`createTexture: expected ${width * height * 4} bytes, got ${data.length}`);
  }
  return { width, height, data: data ? Uint8ClampedArray.from(data) : new Uint8ClampedArray(width * height * 4) };
}

/** Builds a texture from a per-texel colour function. */
export function textureFromFn(width: number, height: number, fn: (x: number, y: number) => Rgba): Texture {
  const t = createTexture(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) t.data.set(fn(x, y), (y * width + x) * 4);
  }
  return t;
}

export function getTexel(t: Texture, x: number, y: number): Rgba {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= t.width || y >= t.height) {
    throw new RangeError(`getTexel: (${x}, ${y}) outside ${t.width}x${t.height}`);
  }
  const i = (y * t.width + x) * 4;
  return [t.data[i]!, t.data[i + 1]!, t.data[i + 2]!, t.data[i + 3]!];
}

/** Nearest-texel sample; texel centres are at ((i + 0.5) / w, (j + 0.5) / h). SPEC REN-030. */
export function sampleNearest(t: Texture, u: number, v: number, wrap: WrapMode): Rgba {
  return notImplemented('HB-004', 'sampleNearest');
}

/** Bilinear sample, channels rounded to the nearest integer. SPEC REN-031. */
export function sampleBilinear(t: Texture, u: number, v: number, wrap: WrapMode): Rgba {
  return notImplemented('HB-004', 'sampleBilinear');
}

/** Mip chain: level 0 is the input; each level box-filters 2x2 down to 1x1. SPEC REN-033. */
export function buildMipChain(t: Texture): readonly Texture[] {
  return notImplemented('HB-005', 'buildMipChain');
}

/**
 * Level of detail from screen-space UV derivatives (in UV units per pixel):
 * lod = log2(max(|(dudx*w, dvdx*h)|, |(dudy*w, dvdy*h)|)), clamped to [0, levels-1]. SPEC REN-034.
 */
export function selectLod(dudx: number, dvdx: number, dudy: number, dvdy: number, width: number, height: number, levels: number): number {
  return notImplemented('HB-005', 'selectLod');
}

/** Trilinear sample between floor(lod) and ceil(lod). SPEC REN-035. */
export function sampleTrilinear(chain: readonly Texture[], u: number, v: number, lod: number, wrap: WrapMode): Rgba {
  return notImplemented('HB-005', 'sampleTrilinear');
}
