/** A minimal valid version-1 room package (SPEC ROOM-001). Tests clone and break it. */
export function validPackage(): Record<string, unknown> {
  return {
    format: 'huebound-room',
    version: 1,
    id: 'test-room',
    name: 'Test Room',
    size: [6, 3, 6],
    wallColor: [230, 220, 200],
    floorColor: [120, 120, 130],
    textures: [{ id: 'checker', width: 2, height: 2, rgbaBase64: Buffer.from(new Uint8Array(16).fill(200)).toString('base64') }],
    objects: [
      { id: 'table', shape: { kind: 'box', size: [1, 0.8, 1] }, position: [0, 0, 0], rotationY: 0, color: [150, 100, 60], texture: 'checker', collide: true },
      { id: 'stool', shape: { kind: 'cylinder', radius: 0.2, height: 0.5, segments: 12 }, position: [2, 0, 2], rotationY: 0, color: [60, 160, 90], collide: true },
    ],
    hiderSpawns: [[-2, 0, -2], [-2, 0, 2]],
    seekerSpawns: [[2, 0, -2]],
  };
}

/** Deep clone then apply a mutation to the clone. */
export function variant(mutate: (p: Record<string, any>) => void): Record<string, unknown> {
  const p = structuredClone(validPackage()) as Record<string, any>;
  mutate(p);
  return p;
}
