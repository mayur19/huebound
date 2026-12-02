import type { Mat4 } from '../math/mat4.js';
import type { Mesh } from '../mesh/mesh.js';
import type { Camera } from './camera.js';
import { cameraMatrices } from './camera.js';
import type { Framebuffer, Rgba } from './framebuffer.js';
import { clearFramebuffer } from './framebuffer.js';
import type { DrawOptions, DrawStats } from './pipeline.js';
import { drawMesh } from './pipeline.js';

export interface SceneNode {
  readonly id: string;
  readonly mesh: Mesh;
  readonly model: Mat4;
  readonly visible: boolean;
}

export interface Scene {
  readonly nodes: readonly SceneNode[];
  readonly clearColor: Rgba;
}

export interface FrameStats {
  readonly triangles: number;
  readonly drawn: number;
  readonly culled: number;
  readonly nearRejected: number;
}

/** Clears the framebuffer and draws every visible node. */
export function renderScene(fb: Framebuffer, scene: Scene, camera: Camera, opts: DrawOptions = {}): FrameStats {
  clearFramebuffer(fb, scene.clearColor);
  const cam = cameraMatrices(camera, fb.width / fb.height);
  const stats: DrawStats[] = scene.nodes.filter((n) => n.visible).map((n) => drawMesh(fb, n.mesh, n.model, cam, opts));
  return stats.reduce<FrameStats>(
    (acc, s) => ({ triangles: acc.triangles + s.trianglesIn, drawn: acc.drawn + s.drawn, culled: acc.culled + s.culled, nearRejected: acc.nearRejected + s.nearRejected }),
    { triangles: 0, drawn: 0, culled: 0, nearRejected: 0 },
  );
}
