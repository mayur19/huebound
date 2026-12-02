import type { Result } from '../util/errors.js';
import type { CvdType } from '../a11y/color-assist.js';
import { notImplemented } from '../util/errors.js';

export interface Settings {
  readonly version: 1;
  readonly playerName: string;
  readonly mouseSensitivity: number;
  readonly invertY: boolean;
  readonly fovDeg: number;
  readonly renderScale: 0.5 | 0.75 | 1;
  readonly colorAssist: CvdType | 'off';
  readonly reducedMotion: boolean;
  readonly streamerMode: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  playerName: 'Painter',
  mouseSensitivity: 1,
  invertY: false,
  fovDeg: 70,
  renderScale: 1,
  colorAssist: 'off',
  reducedMotion: false,
  streamerMode: false,
};

/** Parses stored settings; unknown keys dropped, invalid values replaced by defaults, never throws. SPEC UI-010. */
export function parseSettings(text: string | null): Settings {
  return notImplemented('HB-091', 'parseSettings');
}

/** Strict validation for a settings patch from the UI. SPEC UI-011. */
export function applySettingsPatch(s: Settings, patch: unknown): Result<Settings, string> {
  return notImplemented('HB-091', 'applySettingsPatch');
}
