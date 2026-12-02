import type { RoomDef, RoomObject } from './room.js';

const WOOD: readonly [number, number, number] = [150, 102, 60];
const TILE: readonly [number, number, number] = [214, 206, 188];

function box(id: string, size: readonly [number, number, number], position: readonly [number, number, number], color: readonly [number, number, number], rotationY = 0): RoomObject {
  return { id, shape: { kind: 'box', size }, position, rotationY, color, collide: true };
}

/** The first built-in room: a small, simple kitchen. Original layout. */
export const KITCHEN: RoomDef = {
  id: 'kitchen',
  name: 'Sunny Kitchen',
  size: [8, 3, 8],
  wallColor: [232, 222, 196],
  floorColor: [120, 140, 150],
  objects: [
    box('counter', [5, 0.9, 0.7], [0, 0, -3.6], TILE),
    box('counter-top', [5.1, 0.06, 0.8], [0, 0.9, -3.6], [90, 90, 96]),
    box('fridge', [0.9, 2, 0.8], [-3.4, 0, -3.5], [236, 240, 244]),
    box('table', [1.6, 0.08, 1], [0.5, 0.72, 0], WOOD),
    box('table-leg-1', [0.08, 0.72, 0.08], [-0.2, 0, -0.4], WOOD),
    box('table-leg-2', [0.08, 0.72, 0.08], [1.2, 0, -0.4], WOOD),
    box('table-leg-3', [0.08, 0.72, 0.08], [-0.2, 0, 0.4], WOOD),
    box('table-leg-4', [0.08, 0.72, 0.08], [1.2, 0, 0.4], WOOD),
    box('chair-1', [0.45, 0.45, 0.45], [0.5, 0, 0.9], [200, 70, 60]),
    box('chair-2', [0.45, 0.45, 0.45], [0.5, 0, -0.9], [60, 120, 200]),
    box('shelf', [0.4, 1.8, 1.6], [3.75, 0, 1.5], WOOD),
    { id: 'stool', shape: { kind: 'cylinder', radius: 0.2, height: 0.6, segments: 12 }, position: [-2, 0, 1.5], rotationY: 0, color: [70, 160, 90], collide: true },
    { id: 'plant-pot', shape: { kind: 'cylinder', radius: 0.25, height: 0.45, segments: 12 }, position: [-3.4, 0, 3.3], rotationY: 0, color: [170, 90, 50], collide: true },
    box('rug', [2.4, 0.01, 1.6], [0.5, 0, 0], [130, 50, 90]),
  ],
  hiderSpawns: [[0, 0, 2.5], [-1, 0, 2.5], [1, 0, 2.5]],
  seekerSpawns: [[0, 0, 3.5]],
};
