/** Error thrown by stub functions whose implementation is tracked by a task. */
export class NotImplementedError extends Error {
  readonly ticket: string;

  constructor(ticket: string, what: string) {
    super(`${what} is not implemented yet (see ${ticket} in docs/TASKS.md)`);
    this.name = 'NotImplementedError';
    this.ticket = ticket;
  }
}

/** Throws a NotImplementedError. Typed `never` so stubs satisfy any return type. */
export function notImplemented(ticket: string, what: string): never {
  throw new NotImplementedError(ticket, what);
}

/** Discriminated result type used by validators instead of throwing. */
export type Result<T, E = string> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
