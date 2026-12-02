import type { Camera } from './camera.js';
import type { Framebuffer } from './framebuffer.js';
import type { RoomDef } from '../rooms/room.js';
import { notImplemented } from '../util/errors.js';

export interface RoomFrameStats {
  readonly objectsTotal: number;
  readonly objectsVisible: number;
  readonly trianglesDrawn: number;
}

/**
 * Renders a room with per-object BVH frustum culling, textures, Gouraud
 * lighting and near clipping. Budget: 33 ms at 640x360 on one core. SPEC REN-070.
 */
export function renderRoomFrame(fb: Framebuffer, room: RoomDef, camera: Camera): RoomFrameStats {
  return notImplemented('HB-010', 'renderRoomFrame');
}
