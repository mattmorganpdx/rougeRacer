import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { paintTag, TAG_HEIGHT, TAG_WIDTH, tagWidth } from './tag-art';

const paint = (place: string, name: string) => {
  const out = new Uint8Array(TAG_WIDTH * TAG_HEIGHT * 4);
  paintTag(out, { place, name, paint: 0xff0000, border: 0x00ffff });
  return out;
};
/** First and last columns with anything in them. */
const extent = (px: Uint8Array) => {
  const columns = Array.from({ length: TAG_WIDTH }, (_, x) => x).filter((x) => Array.from({ length: TAG_HEIGHT }, (_, y) => px[(y * TAG_WIDTH + x) * 4 + 3]).some(Boolean));
  return [columns[0], columns[columns.length - 1]];
};

describe('name tags', () => {
  it('have room for everyone in the cast, and are as wide as they say', () => {
    for (const { name } of ROSTER) {
      const width = tagWidth('9', name);
      expect(width).toBeLessThanOrEqual(TAG_WIDTH);
      const [from, to] = extent(paint('9', name));
      expect(to - from + 1).toBe(width);
    }
  });

  it('look different for every driver and place', () => {
    const looks = ROSTER.flatMap(({ name }) => ['1', '2', '9'].map((place) => paint(place, name).join()));
    expect(new Set(looks).size).toBe(looks.length);
  });
});
