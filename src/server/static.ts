import { extname, join, normalize, sep } from 'node:path';

export const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

export interface StaticMount {
  /** URL prefix, must start and end with '/'. */
  readonly prefix: string;
  /** Absolute directory on disk. */
  readonly dir: string;
}

export function contentTypeFor(path: string): string | null {
  return CONTENT_TYPES[extname(path).toLowerCase()] ?? null;
}

/**
 * Maps a request URL to a file path inside one of the mounts, or null when
 * the URL is malformed, escapes the mount, or has a disallowed extension.
 */
export function resolveStaticPath(url: string, mounts: readonly StaticMount[]): string | null {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  if (pathname === '/') pathname = '/index.html';
  const mount = mounts.find((m) => pathname.startsWith(m.prefix));
  if (!mount) return null;
  const rel = normalize(pathname.slice(mount.prefix.length));
  if (rel.startsWith('..') || rel.includes(`${sep}..${sep}`) || rel.endsWith(`${sep}..`)) return null;
  const full = join(mount.dir, rel);
  const root = mount.dir.endsWith(sep) ? mount.dir : mount.dir + sep;
  if (!full.startsWith(root)) return null;
  return contentTypeFor(full) === null ? null : full;
}
