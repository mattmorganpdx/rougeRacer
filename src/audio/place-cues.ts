import type { GameEvents } from '../core/events';
import type { Song } from './song';
import type { Stinger, StingerNote } from './stingers';

export type PlaceCue = 'gain' | 'loss' | 'lead';

/** Each cue starts on a multiple of this many sixteenths: places on the eighth, the lead on the beat. */
export const CUE_GRID: Record<PlaceCue, number> = { gain: 2, loss: 2, lead: 4 };

/** Seconds from one cue to the next. */
const QUIET = 2.5;
/** Taking the lead does not wait as long. */
const QUIET_LEAD = 1;
/** Taking the lead again within this many seconds of the last time is just another place gained. */
const LEAD_AGAIN = 12;

/**
 * Decides which changes of place are worth a cue. The first of a flurry sounds at once; the rest are added up and heard
 * as one when the quiet time is over, or not at all if they cancelled out. So the last cue heard is never a lie.
 */
export class PlaceCues {
  /** The place the player has been told about; null until something changes. */
  private heard: number | null = null;
  private place = 0;
  private lastCue = -Infinity;
  private lastLead = -Infinity;

  moved({ position, previous }: Pick<GameEvents['position'], 'position' | 'previous'>): void {
    this.heard ??= previous;
    this.place = position;
  }

  /** The cue to play now, if any. Poll it while racing. */
  due(now: number): PlaceCue | null {
    if (this.heard === null || this.place === this.heard) return null;
    const leads = this.place === 1;
    if (now - this.lastCue < (leads ? QUIET_LEAD : QUIET)) return null;
    const cue = leads && now - this.lastLead >= LEAD_AGAIN ? 'lead' : this.place < this.heard ? 'gain' : 'loss';
    this.heard = this.place;
    this.lastCue = now;
    if (leads) this.lastLead = now;
    return cue;
  }

  /** A new race, or the end of one: forget whatever has not been heard. */
  reset(): void {
    this.heard = null;
    this.lastCue = -Infinity;
    this.lastLead = -Infinity;
  }
}

/** Smallest interval in a figure, semitones. Neighbouring chord tones a step apart would blur. */
const LEAP = 3;

/** The nearest note to `midi`, going `dir`, that belongs to the chord under `step`. */
export function chordTone(song: Song, step: number, midi: number, dir: 1 | -1): number {
  const classes = new Set(song.chordAt(step).tones.map((t) => t % 12));
  let m = midi;
  while (!classes.has(m % 12)) m += dir;
  return m;
}

/** One note per sixteenth from `step`, climbing or falling through whatever chord the song is on under each. */
function figure(song: Song, step: number, from: number, count: number, dir: 1 | -1, velocity: number): StingerNote[] {
  const notes: StingerNote[] = [];
  let midi = from;
  for (let i = 0; i < count; i++) {
    midi = chordTone(song, step + i, i === 0 ? midi : midi + dir * LEAP, dir);
    const last = i === count - 1;
    notes.push({ at: i * song.stepSeconds, midi, seconds: last ? 0.5 : 0.25, sound: 'bell', velocity: last ? velocity : velocity * 0.85 });
  }
  return notes;
}

/** The cue as notes, for a start on `step` of the song. */
export function placeStinger(cue: PlaceCue, song: Song, step: number): Stinger {
  switch (cue) {
    case 'gain':
      return { notes: figure(song, step, 76, 3, 1, 0.6) };
    case 'loss':
      return { notes: figure(song, step, 74, 3, -1, 0.5) };
    case 'lead': {
      const arrive = 4;
      const stab = song.chordAt(step + arrive).tones.map((midi): StingerNote => {
        return { at: arrive * song.stepSeconds, midi, seconds: 3.5 * song.stepSeconds, sound: 'brass', velocity: 0.5 };
      });
      return { notes: [...figure(song, step, 72, arrive + 1, 1, 0.65), ...stab], duck: 0.8 };
    }
  }
}
