/** One-shot musical cues, as data. All in D minor or its relatives so they sit on top of the song. */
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
const finish = [
  ...stab('brass', [55, 62, 67, 70], 0, 0.14, 0.6),
  ...stab('brass', [55, 62, 67, 74], 0.24, 0.1, 0.6),
  ...stab('brass', [57, 61, 64, 76], 0.36, 0.32, 0.65),
  ...stab('brass', [50, 62, 66, 69, 78], 0.78, 1.3, 0.65),
  ...run('bell', [74, 78, 81, 86], 0.09, 0.5, 0.6, 0.8),
];

export const STINGERS = {
  countdown: { notes: run('beep', [69], 0, 0.16, 0.8) },
  go: { notes: [...run('beep', [81], 0, 0.5, 0.8), ...stab('brass', [50, 62, 69], 0, 0.4, 0.5)] },
  checkpoint: { notes: run('bell', [81, 86, 89], 0.07, 0.3, 0.8), duck: 0.3 },
  lap: { notes: lap, duck: 0.5 },
  bestLap: { notes: [...lap, ...run('bell', [89, 93, 98], 0.06, 0.45, 0.7, 0.34)], duck: 0.7 },
  glamFull: { notes: run('bell', [86, 88, 93, 96, 100, 98], 0.045, 0.3, 0.55) },
  showtime: { notes: run('bell', [62, 69, 74, 81, 86, 93], 0.035, 0.5, 0.7) },
  lowTime: { notes: run('beep', [88, 88], 0.12, 0.08, 1), duck: 0.35 },
  finish: { notes: finish, duck: 2 },
  record: { notes: [...finish, ...run('bell', [86, 90, 93, 98, 102], 0.07, 0.6, 0.6, 1.3)], duck: 2.4 },
  timeUp: {
    notes: [...run('brass', [69, 65, 62], 0.2, 0.18, 0.7), ...stab('brass', [38, 50, 56], 0.6, 1.1, 0.7)],
    duck: 1.8,
  },
  confirm: { notes: run('beep', [81, 86], 0.06, 0.07, 0.5) },
  pause: { notes: run('beep', [81, 74], 0.06, 0.07, 0.5) },
} satisfies Record<string, Stinger>;

export type StingerName = keyof typeof STINGERS;
