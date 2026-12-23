import type { StageDef } from './types';

/** By `StopDef.bonus`. */
export const STAGES: Readonly<Record<string, StageDef>> = {
  'video-1': {
    id: 'video-1',
    title: 'Soft Focus',
    song: 'softfocus',
    lanes: 3,
    seed: 1,
    parts: {
      'fade in': { gates: 2, rest: 2 },
      'close up': { gates: 2, hold: 2 },
      bloom: { gates: 3 },
      'slow pan': { gates: 2, hold: 4 },
      'bloom again': { gates: 3 },
    },
    drop: 'bloom',
  },
  'video-2': {
    id: 'video-2',
    title: 'Rewind Me',
    song: 'rewindme',
    lanes: 5,
    seed: 2,
    parts: {
      play: { gates: 2, rest: 2 },
      record: { gates: 2, hold: 4 },
      rewind: { gates: 3 },
      pause: { gates: 2, hold: 4 },
      'rewind again': { gates: 4 },
      eject: { gates: 2 },
    },
    drop: 'rewind',
  },
};
