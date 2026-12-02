import type { Result } from '../util/errors.js';
import { err, ok } from '../util/errors.js';
import type { ClientMessage } from './messages.js';
import { MAX_MESSAGE_CHARS } from './messages.js';
import type { ObjectSchema, ValidationError } from './schema.js';
import { validateObject } from './schema.js';

const NAME = /^[\p{L}\p{N} _.-]+$/u;
const JOIN_CODE = /^[A-Z0-9-]{4,12}$/i;
const ID = /^[a-z0-9-]{1,32}$/;
const WORLD = 1_000;

/** Schemas for the implemented subset of client messages (SPEC NET-002..NET-009). */
export const CLIENT_SCHEMAS: Readonly<Record<string, ObjectSchema>> = {
  hello: { protocol: { kind: 'int', min: 1, max: 1000 }, name: { kind: 'string', min: 1, max: 24, pattern: NAME }, resumeToken: { kind: 'optional', inner: { kind: 'string', min: 16, max: 128 } } },
  create_lobby: { visibility: { kind: 'enum', values: ['public', 'private'] }, roomId: { kind: 'string', min: 1, max: 32, pattern: ID }, maxPlayers: { kind: 'int', min: 2, max: 10 } },
  join_lobby: { code: { kind: 'string', min: 4, max: 12, pattern: JOIN_CODE } },
  leave_lobby: {},
  set_ready: { ready: { kind: 'bool' } },
  start_match: {},
  chat: { text: { kind: 'string', min: 1, max: 200 } },
  ping: { clientTimeMs: { kind: 'number', min: 0, max: Number.MAX_SAFE_INTEGER } },
  input: {
    seq: { kind: 'int', min: 0, max: 0x7fffffff },
    dtMs: { kind: 'int', min: 1, max: 100 },
    move: { kind: 'vec3', bound: 1 },
    yaw: { kind: 'number', min: -Math.PI * 4, max: Math.PI * 4 },
    pitch: { kind: 'number', min: -Math.PI / 2, max: Math.PI / 2 },
    jump: { kind: 'bool' },
  },
  tag: {
    seq: { kind: 'int', min: 0, max: 0x7fffffff },
    origin: { kind: 'vec3', bound: WORLD },
    direction: { kind: 'vec3', bound: 1.001 },
    clientTimeMs: { kind: 'number', min: 0, max: Number.MAX_SAFE_INTEGER },
  },
};

export type ProtocolError =
  | ValidationError
  | { readonly code: 'too_large' | 'bad_json' | 'unknown_type'; readonly field: string; readonly message: string };

/** Validates an already-parsed value as a ClientMessage. */
export function validateClientMessage(value: unknown): Result<ClientMessage, ProtocolError> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return err({ code: 'not_object', field: '', message: 'message must be a JSON object' });
  }
  const type = (value as { type?: unknown }).type;
  if (typeof type !== 'string' || !Object.hasOwn(CLIENT_SCHEMAS, type)) {
    return err({ code: 'unknown_type', field: 'type', message: `unknown message type ${String(type)}` });
  }
  const r = validateObject(value, CLIENT_SCHEMAS[type]!, ['type']);
  return r.ok ? ok(r.value as unknown as ClientMessage) : r;
}

/** Parses and validates a raw text frame. Never throws. */
export function parseClientMessage(raw: string): Result<ClientMessage, ProtocolError> {
  if (raw.length > MAX_MESSAGE_CHARS) return err({ code: 'too_large', field: '', message: `message exceeds ${MAX_MESSAGE_CHARS} characters` });
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return err({ code: 'bad_json', field: '', message: 'message is not valid JSON' });
  }
  return validateClientMessage(parsed);
}
