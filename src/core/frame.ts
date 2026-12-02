/**
 * Frames are the unit of exact comparison. A frame is an RGBA8 colour buffer
 * plus a 24-bit integer depth buffer. Two renders of the same input MUST
 * produce byte-identical colour buffers on any machine and with any worker
 * count. SPEC DET-001..DET-006.
 */
import { sha256Hex } from './sha256.js';

export const DEPTH_BITS = 24;
export const DEPTH_MAX = (1 << DEPTH_BITS) - 1;
export const MAX_FRAME_DIMENSION = 4096;

export type Rgba8 = readonly [number, number, number, number];

export interface Frame {
  readonly width: number;
  readonly height: number;
  /** Row-major RGBA8, row 0 at the top. */
  readonly color: Uint8Array;
  /** Row-major quantised depth in [0, DEPTH_MAX]; DEPTH_MAX is the far plane. */
  readonly depth: Uint32Array;
}

export interface PixelDifference {
  readonly x: number;
  readonly y: number;
  readonly expected: Rgba8;
  readonly actual: Rgba8;
  /** Number of pixels whose RGBA differs. */
  readonly differingPixels: number;
}

function checkSize(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError(`frame: invalid size ${width}x${height}`);
  }
  if (width > MAX_FRAME_DIMENSION || height > MAX_FRAME_DIMENSION) {
    throw new RangeError(`frame: size exceeds ${MAX_FRAME_DIMENSION}`);
  }
}

/** A new frame cleared to `clear` with every depth at DEPTH_MAX. */
export function createFrame(width: number, height: number, clear: Rgba8 = [0, 0, 0, 255]): Frame {
  checkSize(width, height);
  const color = new Uint8Array(width * height * 4);
  for (let i = 0; i < color.length; i += 4) {
    color[i] = clear[0];
    color[i + 1] = clear[1];
    color[i + 2] = clear[2];
    color[i + 3] = clear[3];
  }
  return { width, height, color, depth: new Uint32Array(width * height).fill(DEPTH_MAX) };
}

export function framePixel(f: Frame, x: number, y: number): Rgba8 {
  if (x < 0 || y < 0 || x >= f.width || y >= f.height) {
    throw new RangeError(`framePixel: (${x}, ${y}) outside ${f.width}x${f.height}`);
  }
  const i = (y * f.width + x) * 4;
  return [f.color[i]!, f.color[i + 1]!, f.color[i + 2]!, f.color[i + 3]!];
}

/**
 * SHA-256 over a fixed header (width, height as little-endian u32) followed
 * by the colour bytes. Depth is not hashed. SPEC FREP-004.
 */
export function frameHash(f: Pick<Frame, 'width' | 'height' | 'color'>): string {
  const bytes = new Uint8Array(8 + f.color.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, f.width, true);
  view.setUint32(4, f.height, true);
  bytes.set(f.color, 8);
  return sha256Hex(bytes);
}

/**
 * First differing pixel in row-major order, or null when the colour buffers
 * are identical. Any single differing byte counts. SPEC DET-002.
 */
export function firstDifference(expected: Frame, actual: Frame): PixelDifference | null {
  if (expected.width !== actual.width || expected.height !== actual.height) {
    throw new RangeError(`firstDifference: size ${expected.width}x${expected.height} vs ${actual.width}x${actual.height}`);
  }
  let first = -1;
  let count = 0;
  const a = expected.color;
  const b = actual.color;
  for (let p = 0; p < a.length; p += 4) {
    if (a[p] !== b[p] || a[p + 1] !== b[p + 1] || a[p + 2] !== b[p + 2] || a[p + 3] !== b[p + 3]) {
      if (first < 0) first = p / 4;
      count++;
    }
  }
  if (first < 0) return null;
  const x = first % expected.width;
  const y = Math.floor(first / expected.width);
  return { x, y, expected: framePixel(expected, x, y), actual: framePixel(actual, x, y), differingPixels: count };
}
