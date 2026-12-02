/** sRGB transfer functions (IEC 61966-2-1). Channels are normalised to [0, 1]. */

export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/** 8-bit sRGB channel to linear [0, 1]. */
export function srgb8ToLinear(c8: number): number {
  if (!Number.isFinite(c8)) throw new RangeError(`srgb8ToLinear: non-finite input ${c8}`);
  return srgbToLinear(Math.min(255, Math.max(0, c8)) / 255);
}

/** Linear [0, 1] to 8-bit sRGB, rounded and clamped. */
export function linearToSrgb8(c: number): number {
  return Math.round(Math.min(1, Math.max(0, linearToSrgb(c))) * 255);
}
