import type { ServerMessage } from '../protocol/messages.js';
import { notImplemented } from '../util/errors.js';

/**
 * Transport-independent game host: the WebSocket layer feeds it connection
 * events and text frames; it returns messages to send. Pure and immutable so
 * it can be tested without sockets. SPEC SRV-001..SRV-010.
 */
export interface HostState {
  readonly connections: ReadonlyMap<string, { readonly playerId: string | null; readonly lobbyCode: string | null }>;
}

export interface Outgoing {
  readonly connId: string;
  readonly msg: ServerMessage;
}

export interface HostStep {
  readonly host: HostState;
  readonly out: readonly Outgoing[];
  /** Connections the transport must close. */
  readonly close: readonly string[];
}

export interface HostOptions {
  readonly seed: number;
  readonly blocklist?: readonly string[];
}

export function createHost(opts: HostOptions): HostState {
  return notImplemented('HB-046', 'createHost');
}

export function hostConnect(h: HostState, connId: string, nowMs: number): HostStep {
  return notImplemented('HB-046', 'hostConnect');
}

export function hostMessage(h: HostState, connId: string, raw: string, nowMs: number): HostStep {
  return notImplemented('HB-046', 'hostMessage');
}

export function hostDisconnect(h: HostState, connId: string, nowMs: number): HostStep {
  return notImplemented('HB-046', 'hostDisconnect');
}

export function hostTick(h: HostState, nowMs: number): HostStep {
  return notImplemented('HB-046', 'hostTick');
}
