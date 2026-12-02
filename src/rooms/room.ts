import { compose, rotationY, translation } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';
import type { Mesh } from '../mesh/mesh.js';
import { mergeMeshes, transformMesh } from '../mesh/mesh.js';
import { createBox, createCylinder } from '../mesh/primitives.js';
import type { Rgb } from '../render/framebuffer.js';

export type RoomShape =
  | { readonly kind: 'box'; readonly size: Vec3 }
  | { readonly kind: 'cylinder'; readonly radius: number; readonly height: number; readonly segments: number };

export interface RoomObject {
  readonly id: string;
  readonly shape: RoomShape;
  /** Position of the object's base centre (y = bottom face). */
  readonly position: Vec3;
  readonly rotationY: number;
  readonly color: Rgb;
  readonly collide: boolean;
}

export interface RoomDef {
  readonly id: string;
  readonly name: string;
  /** Interior size (x, y, z) in metres; the room spans [-x/2, x/2] x [0, y] x [-z/2, z/2]. */
  readonly size: Vec3;
  readonly wallColor: Rgb;
  readonly floorColor: Rgb;
  readonly objects: readonly RoomObject[];
  readonly hiderSpawns: readonly Vec3[];
  readonly seekerSpawns: readonly Vec3[];
}

export interface Aabb {
  readonly min: Vec3;
  readonly max: Vec3;
}

function shapeHeight(s: RoomShape): number {
  return s.kind === 'box' ? s.size[1] : s.height;
}

function buildObject(o: RoomObject): Mesh {
  const local = o.shape.kind === 'box'
    ? createBox(o.shape.size, o.color)
    : createCylinder(o.shape.radius, o.shape.height, o.shape.segments, o.color);
  const lift: Vec3 = [o.position[0], o.position[1] + shapeHeight(o.shape) / 2, o.position[2]];
  return transformMesh(local, compose(translation(lift), rotationY(o.rotationY)));
}

/** Triangles 10 and 11 of createBox are the -Y face (the floor of an inward shell). */
const SHELL_FLOOR_TRIANGLES = [10, 11] as const;

function buildShell(def: RoomDef): Mesh {
  const [sx, sy, sz] = def.size;
  const shell = transformMesh(createBox([sx, sy, sz], def.wallColor, true), translation([0, sy / 2, 0]));
  const faceColors = Uint8Array.from(shell.faceColors);
  for (const t of SHELL_FLOOR_TRIANGLES) faceColors.set(def.floorColor, t * 3);
  return { ...shell, faceColors };
}

/** Builds one merged render mesh for the whole room. */
export function buildRoomMesh(def: RoomDef): Mesh {
  return mergeMeshes([buildShell(def), ...def.objects.map(buildObject)]);
}

/** Conservative world-space AABB of a room object (rotation-aware for boxes). */
export function objectAabb(o: RoomObject): Aabb {
  const h = shapeHeight(o.shape);
  let hx: number;
  let hz: number;
  if (o.shape.kind === 'box') {
    const c = Math.abs(Math.cos(o.rotationY));
    const s = Math.abs(Math.sin(o.rotationY));
    hx = (o.shape.size[0] * c + o.shape.size[2] * s) / 2;
    hz = (o.shape.size[0] * s + o.shape.size[2] * c) / 2;
  } else {
    hx = o.shape.radius;
    hz = o.shape.radius;
  }
  const [x, y, z] = o.position;
  return { min: [x - hx, y, z - hz], max: [x + hx, y + h, z + hz] };
}

/** Collision boxes for every object flagged `collide`. */
export function collisionAabbs(def: RoomDef): readonly Aabb[] {
  return def.objects.filter((o) => o.collide).map(objectAabb);
}
