import { boardwalk } from './boardwalk';
import type { Theme } from './types';

/** By `TrackDef.theme`. */
export const THEMES: Readonly<Record<string, Theme>> = {
  boardwalk,
};
