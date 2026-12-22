import { describe, expect, it } from 'vitest';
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

  it('makes more of a better result', () => {
    const size = (name: 'win' | 'podium' | 'finish') => STINGERS[name].notes.length;
    expect(size('win')).toBeGreaterThan(size('podium'));
    expect(size('podium')).toBeGreaterThan(size('finish'));
  });
});
