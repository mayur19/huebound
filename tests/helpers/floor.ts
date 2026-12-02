import type { Mesh } from '../../src/mesh/mesh.js';
import type { Vec3 } from '../../src/math/vec3.js';
import type { Camera } from '../../src/render/camera.js';
import { cameraMatrices } from '../../src/render/camera.js';
import { invert, transformPoint4 } from '../../src/math/mat4.js';

/** 8 m x 8 m floor quad on y = 0, centred at the origin, facing +Y, u = (x+4)/8, v = (z+4)/8. */
export function floorQuad(rgb: readonly [number, number, number] = [255, 255, 255]): Mesh {
  return {
    positions: Float32Array.from([-4, 0, -4, -4, 0, 4, 4, 0, 4, 4, 0, -4]),
    uvs: Float32Array.from([0, 0, 0, 1, 1, 1, 1, 0]),
    indices: Uint32Array.from([0, 1, 2, 0, 2, 3]),
    faceColors: Uint8Array.from([...rgb, ...rgb]),
  };
}

/** World-space ray through the centre of pixel (px, py). */
export function pixelRay(cam: Camera, width: number, height: number, px: number, py: number): { origin: Vec3; dir: Vec3 } {
  const m = cameraMatrices(cam, width / height);
  const inv = invert(m.viewProj);
  const nx = ((px + 0.5) / width) * 2 - 1;
  const ny = 1 - ((py + 0.5) / height) * 2;
  const a = transformPoint4(inv, [nx, ny, -1]);
  const b = transformPoint4(inv, [nx, ny, 1]);
  const p0: Vec3 = [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
  const p1: Vec3 = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
  const d: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  return { origin: cam.eye, dir: [d[0] / len, d[1] / len, d[2] / len] };
}
