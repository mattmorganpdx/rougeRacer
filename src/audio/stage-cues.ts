import type { Judgement } from '../bonus';
import { chordTone } from './place-cues';
import type { Song, Voice } from './song';
import type { Stinger } from './stingers';

/** Always there in a bonus stage, and what each layer adds to it. The last is the tune, out of the chorus layer. */
const ALWAYS: readonly Voice[] = ['kick', 'hat'];
const ADDED: readonly (readonly Voice[])[] = [['bass'], ['snare', 'openHat', 'tom'], ['pad'], ['arp', 'brass']];

const BANDS = [[], ...ADDED].map((_, n) => new Set([...ALWAYS, ...ADDED.slice(0, n).flat()]));

/** Who plays with this many layers. */
export const bandFor = (layers: number): ReadonlySet<Voice> => BANDS[Math.min(layers, BANDS.length - 1)];

/** Whether the tune comes in, over and above that. */
export const hasTune = (layers: number): boolean => layers > ADDED.length;

/** A gate gone through, for a start on `step` of the song: a note of the chord, higher the further right it was. */
export function gateStinger(song: Song, step: number, lane: number, result: Exclude<Judgement, 'miss'>): Stinger {
  const midi = chordTone(song, step, 79 + lane * 3, 1);
  const bell = { at: 0, midi, seconds: 0.4, sound: 'bell' as const, velocity: 0.45 };
  return { notes: result === 'perfect' ? [bell, { ...bell, midi: midi + 12, velocity: 0.25 }] : [bell] };
}

/** The note to hold through a bend: the top of the chord. */
export const heldNote = (song: Song, step: number): number => Math.max(...song.chordAt(step).tones) + 12;
