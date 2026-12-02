import { compose, identity, rotationY, translation } from '../../src/math/mat4.js';
import { createQuad } from '../../src/mesh/primitives.js';
import { orbitToCamera } from '../../src/render/camera.js';
import type { Framebuffer } from '../../src/render/framebuffer.js';
import { createFramebuffer } from '../../src/render/framebuffer.js';
import { renderScene } from '../../src/render/scene.js';
import { createDemoScene, DEMO_ORBIT } from '../../src/client/demo-scene.js';

export interface GoldenScene {
  readonly name: string;
  readonly render: () => Framebuffer;
}

function overlappingQuads(): Framebuffer {
  const fb = createFramebuffer(96, 64);
  const scene = {
    clearColor: [255, 255, 255, 255] as const,
    nodes: [
      { id: 'red', mesh: createQuad(2, 2, [220, 40, 40]), model: translation([-0.6, 0.2, 0]), visible: true },
      { id: 'green', mesh: createQuad(2, 2, [40, 180, 60]), model: compose(translation([0.4, 0, -0.8]), rotationY(0.4)), visible: true },
      { id: 'blue', mesh: createQuad(1.2, 1.2, [40, 60, 220]), model: translation([0.2, -0.4, 0.6]), visible: true },
      { id: 'back', mesh: createQuad(8, 8, [200, 200, 160]), model: compose(translation([0, 0, -3]), identity()), visible: true },
    ],
  };
  renderScene(fb, scene, { eye: [0, 0, 4], target: [0, 0, 0], up: [0, 1, 0], fovYRad: Math.PI / 3, near: 0.1, far: 20 }, { lit: false });
  return fb;
}

function kitchen(): Framebuffer {
  const fb = createFramebuffer(160, 90);
  renderScene(fb, createDemoScene(true), orbitToCamera(DEMO_ORBIT));
  return fb;
}

export const GOLDEN_SCENES: readonly GoldenScene[] = [
  { name: 'overlapping-quads', render: overlappingQuads },
  { name: 'kitchen-orbit', render: kitchen },
];

/** Golden comparison tolerance: a pixel differs if any channel differs by more than 2. */
export const CHANNEL_TOLERANCE = 2;
/** At most this fraction of pixels may differ (absorbs edge-pixel float noise across platforms). */
export const MAX_DIFF_FRACTION = 0.005;

export function countDiffPixels(a: Uint8Array | Uint8ClampedArray, b: Uint8Array | Uint8ClampedArray): number {
  if (a.length !== b.length) throw new RangeError('countDiffPixels: size mismatch');
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    for (let k = 0; k < 4; k++) {
      if (Math.abs(a[i + k]! - b[i + k]!) > CHANNEL_TOLERANCE) {
        n++;
        break;
      }
    }
  }
  return n;
}
