import { notImplemented } from '../util/errors.js';

export const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
export const MAX_FRAME_PAYLOAD = 1 << 20;

export type Opcode = 0x0 | 0x1 | 0x2 | 0x8 | 0x9 | 0xa;

export interface WsFrame {
  readonly fin: boolean;
  readonly opcode: Opcode;
  readonly payload: Uint8Array;
}

export type DecodeResult =
  | { readonly kind: 'frame'; readonly frame: WsFrame; readonly bytesUsed: number }
  | { readonly kind: 'incomplete' }
  | { readonly kind: 'error'; readonly closeCode: 1002 | 1009; readonly reason: string };

/** base64(sha1(key + WS_GUID)) per RFC 6455 section 4.2.2. */
export function computeAcceptKey(secWebSocketKey: string): string {
  return notImplemented('HB-040', 'computeAcceptKey');
}

/** Encodes a frame; when maskKey is given the payload is masked (client-to-server). SPEC NET-050. */
export function encodeFrame(frame: WsFrame, maskKey?: Uint8Array): Uint8Array {
  return notImplemented('HB-040', 'encodeFrame');
}

/** Decodes one frame from the front of buf. Server mode requires masked frames. SPEC NET-051..NET-055. */
export function decodeFrame(buf: Uint8Array, mode: 'server' | 'client'): DecodeResult {
  return notImplemented('HB-040', 'decodeFrame');
}

/** Reassembles fragmented messages; returns completed text/binary messages and leftover state. SPEC NET-056. */
export interface Reassembler {
  readonly opcode: Opcode | null;
  readonly parts: readonly Uint8Array[];
}

export function pushFragment(r: Reassembler, frame: WsFrame): { readonly reassembler: Reassembler; readonly message: { readonly opcode: 0x1 | 0x2; readonly data: Uint8Array } | null; readonly error: string | null } {
  return notImplemented('HB-040', 'pushFragment');
}
