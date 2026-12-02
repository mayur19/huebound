import { KITCHEN } from './kitchen.js';
import type { RoomDef } from './room.js';

/** Built-in rooms. SPEC ROOM-020 requires six; only the kitchen exists so far (HB-062..HB-064). */
export const BUILTIN_ROOMS: readonly RoomDef[] = [KITCHEN];

export const REQUIRED_ROOM_IDS = ['kitchen', 'library', 'toy-workshop', 'greenhouse', 'laundry', 'attic'] as const;

export function findBuiltinRoom(id: string): RoomDef | undefined {
  return BUILTIN_ROOMS.find((r) => r.id === id);
}
