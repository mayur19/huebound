import type { Vec3 } from '../math/vec3.js';

export const PROTOCOL_VERSION = 1;
/** Hard cap on a single serialized client message (bytes of UTF-16 code units). */
export const MAX_MESSAGE_CHARS = 16_384;

export type ClientMessage =
  | { readonly type: 'hello'; readonly protocol: number; readonly name: string; readonly resumeToken?: string }
  | { readonly type: 'create_lobby'; readonly visibility: 'public' | 'private'; readonly roomId: string; readonly maxPlayers: number }
  | { readonly type: 'join_lobby'; readonly code: string }
  | { readonly type: 'leave_lobby' }
  | { readonly type: 'set_ready'; readonly ready: boolean }
  | { readonly type: 'start_match' }
  | { readonly type: 'chat'; readonly text: string }
  | { readonly type: 'ping'; readonly clientTimeMs: number }
  | { readonly type: 'input'; readonly seq: number; readonly dtMs: number; readonly move: Vec3; readonly yaw: number; readonly pitch: number; readonly jump: boolean }
  | { readonly type: 'tag'; readonly seq: number; readonly origin: Vec3; readonly direction: Vec3; readonly clientTimeMs: number }
  // The messages below are specified in SPEC NET-010..NET-016 but not validated yet (HB-041).
  | { readonly type: 'select_spot'; readonly position: Vec3; readonly yaw: number }
  | { readonly type: 'select_pose'; readonly poseId: string }
  | { readonly type: 'paint_stroke'; readonly strokeId: number; readonly tool: 'brush' | 'fill' | 'stencil'; readonly color: readonly [number, number, number]; readonly radiusPx: number; readonly points: readonly (readonly [number, number])[]; readonly view: { readonly eye: Vec3; readonly target: Vec3 } }
  | { readonly type: 'undo'; readonly strokeId: number }
  | { readonly type: 'hide_confirm' }
  | { readonly type: 'viewer_queue_join'; readonly viewerName: string };

export type ClientMessageType = ClientMessage['type'];

export type ServerMessage =
  | { readonly type: 'welcome'; readonly protocol: number; readonly playerId: string; readonly resumeToken: string }
  | { readonly type: 'error'; readonly code: string; readonly message: string }
  | { readonly type: 'lobby_state'; readonly code: string; readonly players: readonly { readonly id: string; readonly name: string; readonly ready: boolean }[]; readonly hostId: string }
  | { readonly type: 'phase'; readonly phase: string; readonly round: number; readonly endsAtMs: number | null }
  | { readonly type: 'snapshot'; readonly tick: number; readonly ackSeq: number; readonly entities: readonly { readonly id: string; readonly position: Vec3; readonly yaw: number }[] }
  | { readonly type: 'chat'; readonly fromId: string; readonly text: string }
  | { readonly type: 'pong'; readonly clientTimeMs: number; readonly serverTimeMs: number };
