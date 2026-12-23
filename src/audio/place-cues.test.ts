import { describe, expect, it } from 'vitest';
import { type PlaceCue, PlaceCues, placeStinger } from './place-cues';
import { boardwalk } from './songs/boardwalk';

/** Feed a list of [time, place] changes, polling at 60 Hz, and log what sounds. */
function listen(changes: [number, number][], from: number, seconds = 30): [number, PlaceCue][] {
  const cues = new PlaceCues();
  const queue = [...changes];
  const heard: [number, PlaceCue][] = [];
  let place = from;
  for (let frame = 0; frame < seconds * 60; frame++) {
    const now = frame / 60;
    while (queue.length && queue[0][0] <= now) {
      const [, position] = queue.shift()!;
      cues.moved({ position, previous: place });
      place = position;
    }
    const cue = cues.due(now);
    if (cue) heard.push([now, cue]);
  }
  return heard;
}

const kinds = (heard: [number, PlaceCue][]) => heard.map(([, cue]) => cue);

describe('PlaceCues', () => {
  it('sounds a lone change at once, and only once', () => {
    expect(listen([[5, 7]], 8)).toEqual([[5, 'gain']]);
    expect(listen([[5, 8]], 7)).toEqual([[5, 'loss']]);
    expect(listen([[5, 1]], 2)).toEqual([[5, 'lead']]);
    expect(listen([[5, 2]], 1)).toEqual([[5, 'loss']]);
    expect(listen([], 4)).toEqual([]);
  });

  it('thins out a pack fight and never leaves the wrong impression', () => {
    const fight = Array.from({ length: 40 }, (_, i): [number, number] => [5 + i * 0.4, i % 2 ? 5 : 4]);
    const heard = listen(fight, 5);
    expect(heard.length).toBeGreaterThan(1);
    for (let i = 1; i < heard.length; i++) expect(heard[i][0] - heard[i - 1][0]).toBeGreaterThanOrEqual(2.5);
    // Started 5th, ended 5th: as many up as down.
    expect(kinds(heard).filter((c) => c === 'gain')).toHaveLength(heard.length / 2);
  });

  it('adds up what happened in the quiet time', () => {
    expect(kinds(listen([[5, 7], [6, 6], [6.5, 5]], 8))).toEqual(['gain', 'gain']);
    expect(kinds(listen([[5, 7], [6, 8], [6.5, 7]], 8))).toEqual(['gain']);
  });

  it('brings the lead in sooner than other places', () => {
    const heard = listen([[5, 2], [5.4, 1]], 3);
    expect(kinds(heard)).toEqual(['gain', 'lead']);
    expect(heard[1][0]).toBeCloseTo(6, 1);
  });

  it('keeps the big cue for the first time in a fight for the lead', () => {
    expect(kinds(listen([[2, 1], [6, 2], [10, 1], [25, 2], [29, 1]], 2))).toEqual(['lead', 'loss', 'gain', 'loss', 'lead']);
  });

  it('forgets everything on a new race', () => {
    const cues = new PlaceCues();
    cues.moved({ position: 3, previous: 4 });
    cues.reset();
    expect(cues.due(1)).toBeNull();
    cues.moved({ position: 8, previous: 9 });
    expect(cues.due(1)).toBe('gain');
  });
});

describe('placeStinger', () => {
  const steps = Array.from({ length: boardwalk.steps }, (_, i) => i);
  const melody = (cue: PlaceCue, step: number) => placeStinger(cue, boardwalk, step).notes.filter((n) => n.sound === 'bell');

  it('uses only notes of the chord the song is on as each one sounds', () => {
    for (const cue of ['gain', 'loss', 'lead'] as const) {
      for (const step of steps) {
        for (const n of placeStinger(cue, boardwalk, step).notes) {
          const under = boardwalk.chordAt(step + Math.round(n.at / boardwalk.stepSeconds)).tones.map((t) => t % 12);
          expect(under, `${cue} at step ${step}`).toContain(n.midi % 12);
        }
      }
    }
  });

  it('rises for a place gained and the lead, and falls for one lost, a sixteenth apart', () => {
    for (const step of steps) {
      for (const [cue, dir] of [['gain', 1], ['lead', 1], ['loss', -1]] as const) {
        const notes = melody(cue, step);
        for (let i = 1; i < notes.length; i++) {
          expect((notes[i].midi - notes[i - 1].midi) * dir).toBeGreaterThanOrEqual(3);
          expect(notes[i].at - notes[i - 1].at).toBeCloseTo(boardwalk.stepSeconds);
        }
      }
    }
  });

  it('keeps to a register where it can be heard and does not squeak', () => {
    for (const cue of ['gain', 'loss', 'lead'] as const) {
      for (const n of steps.flatMap((s) => melody(cue, s))) {
        expect(n.midi).toBeGreaterThanOrEqual(55);
        expect(n.midi).toBeLessThanOrEqual(100);
      }
    }
  });

  it('makes more of the lead', () => {
    expect(placeStinger('lead', boardwalk, 0).notes.length).toBeGreaterThan(2 * placeStinger('gain', boardwalk, 0).notes.length);
  });
});
