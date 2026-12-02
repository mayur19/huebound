/** 8-bit Rec. 601 luma on gamma-encoded sRGB values (SPEC CAMO-004). */
export function luma601(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}
