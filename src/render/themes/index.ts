import { boardwalk } from './boardwalk';
import { laserpeak } from './laserpeak';
import type { Theme } from './types';

/** By `TrackDef.theme`. */
export const THEMES: Readonly<Record<string, Theme>> = {
  boardwalk,
  laserpeak,
};
