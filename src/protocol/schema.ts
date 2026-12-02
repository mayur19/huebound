import type { Result } from '../util/errors.js';
import { err, ok } from '../util/errors.js';

/** Tiny declarative schema language for wire-message validation (no dependencies). */
export type FieldSpec =
  | { readonly kind: 'string'; readonly min: number; readonly max: number; readonly pattern?: RegExp }
  | { readonly kind: 'int'; readonly min: number; readonly max: number }
  | { readonly kind: 'number'; readonly min: number; readonly max: number }
  | { readonly kind: 'bool' }
  | { readonly kind: 'enum'; readonly values: readonly string[] }
  | { readonly kind: 'vec3'; readonly bound: number }
  | { readonly kind: 'optional'; readonly inner: FieldSpec };

export type ObjectSchema = Readonly<Record<string, FieldSpec>>;

export interface ValidationError {
  readonly code: 'not_object' | 'missing_field' | 'unknown_field' | 'bad_type' | 'out_of_range' | 'bad_format';
  readonly field: string;
  readonly message: string;
}

function fail(code: ValidationError['code'], field: string, message: string): ValidationError {
  return { code, field, message };
}

function checkNumber(field: string, v: unknown, min: number, max: number, int: boolean): ValidationError | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fail('bad_type', field, `${field} must be a finite number`);
  if (int && !Number.isInteger(v)) return fail('bad_type', field, `${field} must be an integer`);
  if (v < min || v > max) return fail('out_of_range', field, `${field} must be in [${min}, ${max}]`);
  return null;
}

export function checkField(field: string, spec: FieldSpec, v: unknown): ValidationError | null {
  switch (spec.kind) {
    case 'optional':
      return v === undefined ? null : checkField(field, spec.inner, v);
    case 'string': {
      if (typeof v !== 'string') return fail('bad_type', field, `${field} must be a string`);
      if (v.length < spec.min || v.length > spec.max) return fail('out_of_range', field, `${field} length must be in [${spec.min}, ${spec.max}]`);
      if (spec.pattern && !spec.pattern.test(v)) return fail('bad_format', field, `${field} has an invalid format`);
      return null;
    }
    case 'int':
      return checkNumber(field, v, spec.min, spec.max, true);
    case 'number':
      return checkNumber(field, v, spec.min, spec.max, false);
    case 'bool':
      return typeof v === 'boolean' ? null : fail('bad_type', field, `${field} must be a boolean`);
    case 'enum':
      return typeof v === 'string' && spec.values.includes(v) ? null : fail('bad_format', field, `${field} must be one of ${spec.values.join(', ')}`);
    case 'vec3': {
      if (!Array.isArray(v) || v.length !== 3) return fail('bad_type', field, `${field} must be [x, y, z]`);
      for (let i = 0; i < 3; i++) {
        const e = checkNumber(`${field}[${i}]`, v[i], -spec.bound, spec.bound, false);
        if (e) return e;
      }
      return null;
    }
  }
}

/** Validates a plain object against a schema; extra keys are rejected. */
export function validateObject(value: unknown, schema: ObjectSchema, ignore: readonly string[] = []): Result<Record<string, unknown>, ValidationError> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return err(fail('not_object', '', 'message must be a JSON object'));
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!(key in schema) && !ignore.includes(key)) return err(fail('unknown_field', key, `unknown field ${key}`));
  }
  for (const [key, spec] of Object.entries(schema)) {
    if (obj[key] === undefined && spec.kind !== 'optional') return err(fail('missing_field', key, `missing field ${key}`));
    const e = checkField(key, spec, obj[key]);
    if (e) return err(e);
  }
  return ok(obj);
}
