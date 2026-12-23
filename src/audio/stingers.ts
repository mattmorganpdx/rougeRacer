import { TOUR_RUN_UP } from '../core/unlock-timing';
import { type Key, pitchClass } from './song';

/** One-shot musical cues, as data. Written in D minor and its relatives, and moved to the key of the song by `stingersFor`. */
export interface StingerNote {
  /** Seconds after the cue starts. */
  at: number;
  midi: number;
  seconds: number;
  sound: 'beep' | 'bell' | 'brass';
  /** 0..1 */
  velocity: number;
}

export interface Stinger {
  notes: StingerNote[];
  /** Seconds to hold the music down so the cue reads. */
  duck?: number;
}

type Sound = StingerNote['sound'];

const run = (sound: Sound, midis: number[], gap: number, seconds: number, velocity: number, at = 0): StingerNote[] =>
  midis.map((midi, i) => ({ at: at + i * gap, midi, seconds, sound, velocity }));

const stab = (sound: Sound, midis: number[], at: number, seconds: number, velocity: number): StingerNote[] =>
  run(sound, midis, 0, seconds, velocity, at);

const lap = [...run('bell', [74, 77, 81, 86], 0.08, 0.35, 0.8)];
/** The whole tune: up through G minor and A to a big D major. */
const win = [
  ...stab('brass', [55, 62, 67, 70], 0, 0.14, 0.6),
  ...stab('brass', [55, 62, 67, 74], 0.24, 0.1, 0.6),
  ...stab('brass', [57, 61, 64, 76], 0.36, 0.32, 0.65),
  ...stab('brass', [50, 62, 66, 69, 78], 0.78, 1.7, 0.65),
  ...run('bell', [74, 78, 81, 86], 0.09, 0.5, 0.6, 0.8),
  ...run('bell', [78, 81, 86, 90], 0.09, 0.6, 0.55, 1.25),
];
/** The same tune for a song in a major key: the usual cadence, home to F, the relative major of D minor. */
const winMajor = [
  ...stab('brass', [55, 62, 67, 70], 0, 0.14, 0.6),
  ...stab('brass', [55, 62, 67, 74], 0.24, 0.1, 0.6),
  ...stab('brass', [48, 60, 64, 70, 76], 0.36, 0.32, 0.6),
  ...stab('brass', [53, 65, 69, 72, 77], 0.78, 1.7, 0.65),
  ...run('bell', [77, 81, 84, 89], 0.09, 0.5, 0.6, 0.8),
  ...run('bell', [81, 84, 89, 93], 0.09, 0.6, 0.55, 1.25),
];
/** For a whole tour, the tune after a run-up of its own. */
const tourWin = (tune: StingerNote[]): StingerNote[] => [
  ...stab('brass', [50, 57, 62, 65], 0, 0.3, 0.55),
  ...stab('brass', [53, 60, 65, 69], 0.4, 0.3, 0.58),
  ...stab('brass', [55, 62, 67, 70], 0.8, 0.3, 0.6),
  ...run('bell', [74, 77, 81, 82, 86], 0.08, 0.3, 0.5, 0.86),
  ...tune.map((n) => ({ ...n, at: n.at + TOUR_RUN_UP })),
];
/** The same opening, settling on the bright relative major instead. */
const podium = [
  ...stab('brass', [55, 62, 67, 70], 0, 0.14, 0.55),
  ...stab('brass', [55, 62, 67, 74], 0.24, 0.1, 0.55),
  ...stab('brass', [53, 60, 65, 69, 72], 0.48, 1.1, 0.6),
  ...run('bell', [77, 81, 84], 0.09, 0.5, 0.55, 0.5),
];
/** Home, no fuss. */
const finish = [
  ...stab('brass', [48, 55, 60, 64], 0, 0.2, 0.5),
  ...stab('brass', [50, 57, 62, 65], 0.3, 0.9, 0.5),
  ...run('bell', [74, 81], 0.12, 0.4, 0.45, 0.32),
];

const IN_D_MINOR = {
  countdown: { notes: run('beep', [69], 0, 0.16, 0.8) },
  go: { notes: [...run('beep', [81], 0, 0.5, 0.8), ...stab('brass', [50, 62, 69], 0, 0.4, 0.5)] },
  checkpoint: { notes: run('bell', [81, 86, 89], 0.07, 0.3, 0.8), duck: 0.3 },
  lap: { notes: lap, duck: 0.5 },
  bestLap: { notes: [...lap, ...run('bell', [89, 93, 98], 0.06, 0.45, 0.7, 0.34)], duck: 0.7 },
  glamFull: { notes: run('bell', [86, 88, 93, 96, 100, 98], 0.045, 0.3, 0.55) },
  showtime: { notes: run('bell', [62, 69, 74, 81, 86, 93], 0.035, 0.5, 0.7) },
  lowTime: { notes: run('beep', [88, 88], 0.12, 0.08, 1), duck: 0.35 },
  /** Somebody is up to something, and the player is who it is for or who is doing it. One for each trick: see `trick-cues.ts`. */
  trickCones: { notes: [...run('brass', [57, 63], 0.13, 0.11, 0.6), ...run('beep', [81, 87, 81, 87], 0.09, 0.06, 0.6, 0.26)], duck: 0.7 },
  /** Ta-da, and up goes the lamp. */
  trickSpotlight: { notes: [...stab('brass', [62, 69, 74], 0, 0.12, 0.55), ...stab('brass', [65, 70, 77], 0.16, 0.4, 0.55), ...run('bell', [82, 86, 89, 94], 0.05, 0.3, 0.6, 0.3)], duck: 0.8 },
  /** A door that slides, and clunks. */
  trickLoophole: { notes: [...run('beep', [57, 59, 61, 63, 65, 67, 69], 0.05, 0.05, 0.6), ...stab('brass', [50, 57], 0.4, 0.16, 0.6), ...run('bell', [81, 81], 0.12, 0.12, 0.6, 0.45)], duck: 0.7 },
  /** Something slides downhill, and says sorry. */
  trickSlick: { notes: [...run('bell', [89, 86, 83, 80, 77, 74], 0.055, 0.12, 0.65), ...run('brass', [65, 62], 0.2, 0.16, 0.5, 0.42)], duck: 0.8 },
  /** One long note next to another that it does not get on with. */
  trickFeedback: { notes: [...stab('beep', [82, 83], 0, 0.6, 0.45), ...run('beep', [88, 89, 88, 89, 88], 0.09, 0.08, 0.5, 0.2)], duck: 0.8 },
  /** Bad news from an office. */
  trickInquiry: { notes: [...stab('brass', [50, 57, 62], 0, 0.18, 0.55), ...stab('brass', [50, 57, 62], 0.3, 0.18, 0.55), ...stab('brass', [48, 56, 63], 0.6, 0.7, 0.6)], duck: 1.2 },
  trickEncore: { notes: run('bell', [74, 81, 86, 93, 81, 88, 93, 100], 0.045, 0.4, 0.6), duck: 0.5 },
  /** So kind, and one note of it wrong. */
  trickBouquet: { notes: [...run('bell', [77, 81, 84, 88], 0.07, 0.4, 0.55), ...run('bell', [87], 0, 0.5, 0.5, 0.32), ...stab('brass', [53, 60, 64], 0.02, 0.5, 0.35)], duck: 0.5 },
  trickDodged: { notes: run('bell', [86, 93, 98], 0.06, 0.25, 0.55) },
  win: { notes: win, duck: 2.4 },
  tourWin: { notes: tourWin(win), duck: 3.8 },
  podium: { notes: podium, duck: 1.6 },
  finish: { notes: finish, duck: 1.3 },
  /** Follows one of the three above; only D and A, so that it fits them all, in either mode. */
  record: { notes: run('bell', [86, 93, 98, 105], 0.08, 0.6, 0.55, 1.75), duck: 2.6 },
  /** Comes after any of those, so only D and A again. */
  unlock: {
    notes: [
      ...stab('brass', [50, 57, 62, 69], 0, 0.1, 0.5),
      ...stab('brass', [57, 62, 69, 74], 0.14, 0.5, 0.5),
      ...run('bell', [81, 86, 93, 86, 93, 98], 0.06, 0.45, 0.5, 0.16),
    ],
    duck: 1,
  },
  timeUp: {
    notes: [...run('brass', [69, 65, 62], 0.2, 0.18, 0.7), ...stab('brass', [38, 50, 56], 0.6, 1.1, 0.7)],
    duck: 1.8,
  },
  confirm: { notes: run('beep', [81, 86], 0.06, 0.07, 0.5) },
  /** We interrupt this tour. After the `confirm` that led there. */
  bulletin: { notes: [...run('bell', [81, 77, 74, 81, 86], 0.11, 0.35, 0.6, 0.2), ...stab('brass', [50, 57, 62], 0.64, 0.35, 0.4)], duck: 1 },
  /** The highlight on the select screen has moved. Heard many times in a row, so it stays out of the way. */
  move: { notes: run('beep', [74], 0, 0.04, 0.3) },
  pause: { notes: run('beep', [81, 74], 0.06, 0.07, 0.5) },
} satisfies Record<string, Stinger>;

export type StingerName = keyof typeof IN_D_MINOR;
export type Stingers = Readonly<Record<StingerName, Stinger>>;

export const STINGER_NAMES = Object.keys(IN_D_MINOR) as StingerName[];

const D = 2;
const F = 5;

/** The set for a song in this key. A major key takes the notes of its relative minor, and a win of its own. */
export function stingersFor({ tonic, mode }: Key): Stingers {
  const up = pitchClass(tonic) - (mode === 'minor' ? D : F);
  // The nearest way there, so that the register stays about the same.
  const shift = up > 6 ? up - 12 : up < -5 ? up + 12 : up;
  const set: Stingers = mode === 'minor' ? IN_D_MINOR : { ...IN_D_MINOR, win: { ...IN_D_MINOR.win, notes: winMajor }, tourWin: { ...IN_D_MINOR.tourWin, notes: tourWin(winMajor) } };
  const moved = (stinger: Stinger): Stinger => ({ ...stinger, notes: stinger.notes.map((n) => ({ ...n, midi: n.midi + shift })) });
  return Object.fromEntries(STINGER_NAMES.map((name) => [name, moved(set[name])])) as Stingers;
}

/** What greets the player at the flag. Last of three is not a podium, and a solo race has no winner. */
export function finishStinger(position: number, total: number): 'win' | 'podium' | 'finish' {
  if (position === 1 && total > 1) return 'win';
  return position <= 3 && position < total ? 'podium' : 'finish';
}
