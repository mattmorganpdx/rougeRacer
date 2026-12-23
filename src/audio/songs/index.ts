import { atNight, type Song } from '../song';
import { backlot } from './backlot';
import { boardwalk } from './boardwalk';
import { galleria } from './galleria';
import { laserpeak } from './laserpeak';
import { zingers } from './zingers';

/** By `TrackDef.song` or `StopDef.song`. */
export const SONGS: Record<string, Song> = {
  boardwalk,
  galleria,
  laserpeak,
  backlot,
  zingers,
};

/** Puts in some that were not needed from the start. */
export const addSongs = (more: Readonly<Record<string, Song>>): void => void Object.assign(SONGS, more);

const nights = new Map<string, Song>();

/** The song for a track. Always the same object for the same track. */
export function songFor({ song: id, night = false }: { song: string; night?: boolean }): Song {
  const song = SONGS[id];
  if (!song) throw new Error(`No song "${id}"`);
  if (!night) return song;
  const dark = nights.get(id) ?? atNight(song);
  nights.set(id, dark);
  return dark;
}
