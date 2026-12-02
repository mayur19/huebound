import type { Texture } from '../render/texture.js';
import { notImplemented } from '../util/errors.js';

export const MAX_UNDO_DEPTH = 50;

export interface PaintHistory {
  readonly current: Texture;
  readonly undoDepth: number;
  readonly redoDepth: number;
}

/** Undo/redo stack storing dirty-rectangle diffs (not full copies). SPEC PAINT-030..PAINT-033. */
export function createHistory(initial: Texture): PaintHistory {
  return notImplemented('HB-019', 'createHistory');
}

export function pushEdit(h: PaintHistory, next: Texture): PaintHistory {
  return notImplemented('HB-019', 'pushEdit');
}

export function undo(h: PaintHistory): PaintHistory {
  return notImplemented('HB-019', 'undo');
}

export function redo(h: PaintHistory): PaintHistory {
  return notImplemented('HB-019', 'redo');
}

/** Bytes retained by the history's diffs (excluding `current`). */
export function historyBytes(h: PaintHistory): number {
  return notImplemented('HB-019', 'historyBytes');
}
