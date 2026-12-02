import { compose, identity, rotationY, translation } from '../math/mat4.js';
import { createMannequin } from '../mesh/mannequin.js';
import type { OrbitState } from '../render/camera.js';
import type { Scene } from '../render/scene.js';
import { KITCHEN } from '../rooms/kitchen.js';
import { buildRoomMesh } from '../rooms/room.js';

export const DEMO_ORBIT: OrbitState = { target: [0, 1, 0], yaw: 0.6, pitch: 0.45, distance: 9 };

/** The kitchen with one white mannequin standing by the table. */
export function createDemoScene(showMannequin = true): Scene {
  return {
    clearColor: [24, 24, 30, 255],
    nodes: [
      { id: 'room', mesh: buildRoomMesh(KITCHEN), model: identity(), visible: true },
      { id: 'mannequin', mesh: createMannequin().mesh, model: compose(translation([-1.2, 0, 0.6]), rotationY(0.5)), visible: showMannequin },
    ],
  };
}
