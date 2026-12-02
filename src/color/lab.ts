import { linearToSrgb8, srgb8ToLinear } from './srgb.js';

export type Xyz = readonly [number, number, number];
export type Lab = readonly [number, number, number];
export type Rgb8 = readonly [number, number, number];

/** CIE D65 reference white, Y normalised to 1. */
export const D65: Xyz = [0.95047, 1.0, 1.08883];

const EPS = 216 / 24389;
const KAPPA = 24389 / 27;

export function linearRgbToXyz(r: number, g: number, b: number): Xyz {
  return [
    0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    0.0193339 * r + 0.119192 * g + 0.9503041 * b,
  ];
}

export function xyzToLinearRgb(xyz: Xyz): Xyz {
  const [x, y, z] = xyz;
  return [
    3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
    -0.969266 * x + 1.8760108 * y + 0.041556 * z,
    0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
  ];
}

function f(t: number): number {
  return t > EPS ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
}

function fInv(t: number): number {
  const t3 = t * t * t;
  return t3 > EPS ? t3 : (116 * t - 16) / KAPPA;
}

export function xyzToLab(xyz: Xyz, white: Xyz = D65): Lab {
  const fx = f(xyz[0] / white[0]);
  const fy = f(xyz[1] / white[1]);
  const fz = f(xyz[2] / white[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labToXyz(lab: Lab, white: Xyz = D65): Xyz {
  const fy = (lab[0] + 16) / 116;
  const fx = fy + lab[1] / 500;
  const fz = fy - lab[2] / 200;
  return [white[0] * fInv(fx), white[1] * fInv(fy), white[2] * fInv(fz)];
}

export function srgb8ToLab(rgb: Rgb8): Lab {
  return xyzToLab(linearRgbToXyz(srgb8ToLinear(rgb[0]), srgb8ToLinear(rgb[1]), srgb8ToLinear(rgb[2])));
}

export function labToSrgb8(lab: Lab): Rgb8 {
  const [r, g, b] = xyzToLinearRgb(labToXyz(lab));
  return [linearToSrgb8(r), linearToSrgb8(g), linearToSrgb8(b)];
}
