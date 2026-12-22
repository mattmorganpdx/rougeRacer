import type { TrackDef } from '../types';
import { neonBoardwalk } from './neon-boardwalk';

/** Every track in the game. Tests validate each one, and `pnpm map` can draw it. */
export const trackDefs: readonly TrackDef[] = [neonBoardwalk];
