/**
 * Minimal ambient declarations for the Node 22 built-in modules this project
 * uses. The project intentionally has no runtime dependencies and no
 * `@types/*` packages, so every Node API we touch is declared here.
 *
 * Rules:
 *  - Only declare APIs that exist in Node 22 LTS.
 *  - Keep signatures narrow; extend them when a new call site needs more.
 */

declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  exitCode: number | undefined;
  platform: string;
  version: string;
  cwd(): string;
  exit(code?: number): never;
  hrtime: { bigint(): bigint };
  on(event: 'SIGINT' | 'SIGTERM', listener: () => void): void;
  stdout: { write(chunk: string): boolean };
  stderr: { write(chunk: string): boolean };
};

interface ImportMeta {
  readonly url: string;
  readonly dirname: string;
  readonly filename: string;
}

declare class Buffer extends Uint8Array {
  static from(data: string, encoding?: 'utf8' | 'base64' | 'hex' | 'latin1'): Buffer;
  static from(data: ArrayLike<number> | ArrayBufferLike): Buffer;
  static alloc(size: number, fill?: number): Buffer;
  static concat(list: readonly Uint8Array[], totalLength?: number): Buffer;
  static byteLength(data: string, encoding?: 'utf8' | 'base64'): number;
  toString(encoding?: 'utf8' | 'base64' | 'hex' | 'latin1'): string;
}

declare module 'node:zlib' {
  export function deflateSync(data: Uint8Array, options?: { level?: number }): Buffer;
  export function inflateSync(data: Uint8Array): Buffer;
}

declare module 'node:crypto' {
  interface Hash {
    update(data: string | Uint8Array): Hash;
    digest(encoding: 'hex' | 'base64'): string;
    digest(): Buffer;
  }
  export function createHash(algorithm: 'sha1' | 'sha256'): Hash;
  export function randomBytes(size: number): Buffer;
}

declare module 'node:path' {
  export function join(...parts: string[]): string;
  export function resolve(...parts: string[]): string;
  export function normalize(p: string): string;
  export function extname(p: string): string;
  export function dirname(p: string): string;
  export function relative(from: string, to: string): string;
  export function isAbsolute(p: string): boolean;
  export const sep: string;
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
  export function pathToFileURL(path: string): URL;
}

declare module 'node:fs' {
  export interface Stats {
    isFile(): boolean;
    isDirectory(): boolean;
    size: number;
  }
  export function readFileSync(path: string | URL): Buffer;
  export function readFileSync(path: string | URL, encoding: 'utf8'): string;
  export function writeFileSync(path: string | URL, data: string | Uint8Array): void;
  export function existsSync(path: string | URL): boolean;
  export function mkdirSync(path: string | URL, options?: { recursive?: boolean }): void;
  export function readdirSync(path: string | URL): string[];
  export function statSync(path: string | URL): Stats;
}

declare module 'node:fs/promises' {
  import type { Stats } from 'node:fs';
  export function readFile(path: string | URL): Promise<Buffer>;
  export function stat(path: string | URL): Promise<Stats>;
}

declare module 'node:http' {
  export interface IncomingMessage {
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
  }
  export interface ServerResponse {
    statusCode: number;
    setHeader(name: string, value: string | number): void;
    end(data?: string | Uint8Array): void;
    writeHead(status: number, headers?: Record<string, string | number>): ServerResponse;
  }
  export interface AddressInfo {
    port: number;
    address: string;
  }
  export interface Server {
    listen(port: number, host?: string, cb?: () => void): Server;
    close(cb?: (err?: Error) => void): Server;
    address(): AddressInfo | string | null;
    on(event: 'error', listener: (err: Error) => void): Server;
    on(event: 'upgrade', listener: (req: IncomingMessage, socket: unknown, head: Uint8Array) => void): Server;
  }
  export function createServer(handler: (req: IncomingMessage, res: ServerResponse) => void): Server;
  export function get(url: string, cb: (res: IncomingMessage & { statusCode?: number; on(ev: 'data', l: (c: Uint8Array) => void): void; on(ev: 'end', l: () => void): void }) => void): { on(ev: 'error', l: (e: Error) => void): void };
}

declare module 'node:child_process' {
  export interface SpawnSyncResult {
    status: number | null;
    stdout: string;
    stderr: string;
    error?: Error;
  }
  export function spawnSync(
    command: string,
    args: readonly string[],
    options?: { encoding: 'utf8'; maxBuffer?: number; env?: Record<string, string | undefined> },
  ): SpawnSyncResult;
}

declare module 'node:test' {
  type TestFn = (t: TestContext) => void | Promise<void>;
  interface TestOptions {
    skip?: boolean | string;
    todo?: boolean | string;
    timeout?: number;
    only?: boolean;
  }
  interface TestContext {
    name: string;
    diagnostic(message: string): void;
  }
  interface TestApi {
    (name: string, fn: TestFn): Promise<void>;
    (name: string, options: TestOptions, fn: TestFn): Promise<void>;
  }
  interface SuiteApi {
    (name: string, fn: () => void): Promise<void>;
    (name: string, options: TestOptions, fn: () => void): Promise<void>;
  }
  export const test: TestApi;
  export const it: TestApi;
  export const describe: SuiteApi;
  export function before(fn: () => void | Promise<void>): void;
  export function after(fn: () => void | Promise<void>): void;
  export function beforeEach(fn: () => void | Promise<void>): void;
}

declare module 'node:assert/strict' {
  interface AssertApi {
    (value: unknown, message?: string): asserts value;
    ok(value: unknown, message?: string): asserts value;
    equal<T>(actual: unknown, expected: T, message?: string): asserts actual is T;
    notEqual(actual: unknown, expected: unknown, message?: string): void;
    deepEqual<T>(actual: unknown, expected: T, message?: string): asserts actual is T;
    notDeepEqual(actual: unknown, expected: unknown, message?: string): void;
    throws(fn: () => unknown, expected?: RegExp | ((err: unknown) => boolean) | object, message?: string): void;
    doesNotThrow(fn: () => unknown, message?: string): void;
    rejects(p: Promise<unknown> | (() => Promise<unknown>), expected?: RegExp | object): Promise<void>;
    match(value: string, re: RegExp, message?: string): void;
    fail(message?: string): never;
  }
  const assert: AssertApi;
  export default assert;
}
