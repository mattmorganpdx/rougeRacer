import { describe, expect, it } from 'vitest';
import { lineDuration } from './commentary';
import { LINES, MAX_LINE_LENGTH } from './lines';

describe('line bank', () => {
  const all = Object.entries(LINES);

  it.each(all)('%s has at least six beats, some with a reply', (category, beats) => {
    expect(beats.length).toBeGreaterThanOrEqual(6);
    if (category !== 'countdown') expect(beats.some((b) => b.length === 2)).toBe(true);
    expect(beats.some((b) => b.length === 1)).toBe(true);
  });

  it('keeps every line short enough to read at speed', () => {
    const tooLong = all.flatMap(([, beats]) => beats.flat()).filter((l) => l.text.length > MAX_LINE_LENGTH);
    expect(tooLong).toEqual([]);
  });

  it('never writes the same line twice', () => {
    const texts = all.flatMap(([, beats]) => beats.flat().map((l) => l.text));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('fits every countdown beat inside the three-second lights', () => {
    for (const beat of LINES.countdown) {
      const total = beat.reduce((sum, l, i) => sum + lineDuration(l, i === beat.length - 1), 0);
      expect(total).toBeLessThan(3);
    }
  });
});
