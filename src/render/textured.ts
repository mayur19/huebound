import type { Mat4 } from '../math/mat4.js';
import type { Mesh } from '../mesh/mesh.js';
import type { CameraMatrices } from './camera.js';
import type { Framebuffer } from './framebuffer.js';
import type { DrawOptions, DrawStats } from './pipeline.js';
import type { FilterMode, Texture, WrapMode } from './texture.js';
import { notImplemented } from '../util/errors.js';

export type ShadingMode = 'unlit' | 'flat' | 'gouraud';

export interface TexturedDrawOptions extends DrawOptions {
  readonly texture: Texture;
  readonly filter: FilterMode;
  readonly wrap: WrapMode;
  readonly shading: ShadingMode;
}

/**
 * Full pipeline: near-plane clipping, perspective-correct UV interpolation
 * (interpolate u/w, v/w, 1/w), texture sampling, flat or Gouraud lighting.
 * Final colour = round(texel * faceColor/255 * intensity). SPEC REN-040..REN-048.
 */
export function drawTexturedMesh(fb: Framebuffer, mesh: Mesh, model: Mat4, cam: CameraMatrices, opts: TexturedDrawOptions): DrawStats {
  return notImplemented('HB-006', 'drawTexturedMesh');
}
