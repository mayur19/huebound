import type { RoomDef } from './room.js';
import type { Texture } from '../render/texture.js';
import { notImplemented } from '../util/errors.js';

export const ROOM_FORMAT = 'huebound-room';
export const ROOM_FORMAT_VERSION = 1;
export const MAX_PACKAGE_BYTES = 4 * 1024 * 1024;
export const MAX_ROOM_TRIANGLES = 20_000;

export type RoomErrorCode =
  | 'E_NOT_OBJECT' | 'E_FORMAT' | 'E_VERSION' | 'E_FIELD' | 'E_UNKNOWN_FIELD' | 'E_ID' | 'E_DUP_ID'
  | 'E_SIZE' | 'E_COLOR' | 'E_SHAPE' | 'E_TEXTURE_SIZE' | 'E_TEXTURE_DATA' | 'E_TEXTURE_REF'
  | 'E_OUT_OF_BOUNDS' | 'E_SPAWN' | 'E_TRIANGLE_BUDGET' | 'E_PACKAGE_SIZE' | 'E_JSON';

export interface RoomError {
  readonly code: RoomErrorCode;
  /** JSON-pointer style path, e.g. "/objects/3/shape/size". */
  readonly path: string;
}

export interface RoomPackage {
  readonly room: RoomDef;
  readonly textures: ReadonlyMap<string, Texture>;
  /** Object id -> texture id. */
  readonly objectTextures: ReadonlyMap<string, string>;
}

/** Validates a parsed package and reports every error found (sorted by path, then code). SPEC ROOM-001..ROOM-015. */
export function validateRoomPackage(value: unknown): readonly RoomError[] {
  return notImplemented('HB-060', 'validateRoomPackage');
}

/** Parses text (JSON), validates, and builds the package. */
export function parseRoomPackage(text: string): { readonly ok: true; readonly pkg: RoomPackage } | { readonly ok: false; readonly errors: readonly RoomError[] } {
  return notImplemented('HB-060', 'parseRoomPackage');
}

/** Canonical serialisation: keys in schema order, 2-space indent, trailing newline. SPEC ROOM-016. */
export function serializeRoomPackage(pkg: RoomPackage): string {
  return notImplemented('HB-061', 'serializeRoomPackage');
}
