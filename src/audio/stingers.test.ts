import { describe, expect, it } from 'vitest';
import { unlockMoment } from '../core/unlock-timing';
import { STINGERS, finishStinger } from './stingers';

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
    const lastOf = (name: keyof typeof STINGERS) => Math.max(...STINGERS[name].notes.map((n) => n.at));
    for (const name of ['win', 'podium', 'finish', 'record'] as const) expect(lastOf(name)).toBeLessThan(unlockMoment(0));
    expect(lastOf('unlock')).toBeLessThan(unlockMoment(1) - unlockMoment(0));
  });

  it('makes more of a better result', () => {
    const size = (name: 'win' | 'podium' | 'finish') => STINGERS[name].notes.length;
    expect(size('win')).toBeGreaterThan(size('podium'));
    expect(size('podium')).toBeGreaterThan(size('finish'));
  });
});
