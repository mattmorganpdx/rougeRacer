import type { Song } from '../song';
import { rewindme } from './rewindme';
import { softfocus } from './softfocus';

/** The songs of the Music Videos, by `StageDef.song`. They come with the stages (`bonus/play.ts`) and join `SONGS` then. */
export const VIDEO_SONGS: Readonly<Record<string, Song>> = { softfocus, rewindme };
