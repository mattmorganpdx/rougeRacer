import { describe, expect, it } from 'vitest';
import { TOUR_RUN_UP, unlockMoment } from '../core/unlock-timing';
import { finishStinger, stingersFor, type StingerName } from './stingers';

const STINGERS = stingersFor({ tonic: 'D', mode: 'minor' });

describe('finishStinger', () => {
  it('tells a win, a podium and the rest apart', () => {
    expect([1, 2, 3, 4, 9].map((p) => finishStinger(p, 9))).toEqual(['win', 'podium', 'podium', 'finish', 'finish']);
  });

  it('has no winner in a solo race and no podium for last place', () => {
    expect(finishStinger(1, 1)).toBe('finish');
    expect(finishStinger(2, 2)).toBe('finish');
    expect(finishStinger(3, 3)).toBe('finish');
  });

  it('leaves room for whatever follows a finish: a record, then a livery, on notes that fit any of the three', () => {
    for (const name of ['record', 'unlock'] as const) {
      for (const { midi } of STINGERS[name].notes) expect([2, 9]).toContain(midi % 12);
    }
    const lastOf = (name: StingerName) => Math.max(...STINGERS[name].notes.map((n) => n.at));
    for (const name of ['win', 'podium', 'finish', 'record'] as const) expect(lastOf(name)).toBeLessThan(unlockMoment(0));
    expect(lastOf('tourWin')).toBeLessThan(TOUR_RUN_UP + unlockMoment(0));
    expect(lastOf('unlock')).toBeLessThan(unlockMoment(1) - unlockMoment(0));
  });

  it('makes more of a better result', () => {
    const size = (name: 'win' | 'podium' | 'finish') => STINGERS[name].notes.length;
    expect(size('win')).toBeGreaterThan(size('podium'));
    expect(size('podium')).toBeGreaterThan(size('finish'));
  });
});

describe('stingersFor', () => {
  const minor = [0, 2, 3, 5, 7, 8, 10];
  const classes = (tonic: number, steps: number[]) => new Set(steps.map((s) => (s + tonic) % 12));
  const pitches = (name: StingerName, key: Parameters<typeof stingersFor>[0]) => stingersFor(key)[name].notes.map((n) => n.midi);

  it('moves the whole set to another key without leaving its register', () => {
    const moved = pitches('lap', { tonic: 'C', mode: 'minor' });
    expect(moved).toEqual(STINGERS.lap.notes.map((n) => n.midi - 2));
    for (const tonic of ['C', 'Eb', 'F#', 'G', 'Ab', 'B']) {
      for (const mode of ['major', 'minor'] as const) expect(Math.abs(pitches('lap', { tonic, mode })[0] - 74)).toBeLessThanOrEqual(6);
    }
  });

  it('keeps to the scale: that of the relative minor in a major key, where a win comes home to the tonic', () => {
    // G major and E minor share their notes. The time-up is meant to jar.
    const scale = classes(4, minor);
    for (const name of ['checkpoint', 'lap', 'bestLap', 'showtime', 'podium', 'finish', 'win', 'tourWin', 'bulletin', 'record', 'unlock'] as const) {
      for (const midi of pitches(name, { tonic: 'G', mode: 'major' })) expect(scale, name).toContain(midi % 12);
    }
    expect(Math.min(...stingersFor({ tonic: 'G', mode: 'major' }).win.notes.filter((n) => n.at > 0.7 && n.sound === 'brass').map((n) => n.midi)) % 12).toBe(7);
  });
});
