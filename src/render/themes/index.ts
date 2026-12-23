import { backlot } from './backlot';
import { boardwalk } from './boardwalk';
import { galleria } from './galleria';
import { laserpeak } from './laserpeak';
import type { Theme } from './types';

/** By `TrackDef.theme`. */
export const THEMES: Readonly<Record<string, Theme>> = {
  boardwalk,
  galleria,
  laserpeak,
  backlot,
};
