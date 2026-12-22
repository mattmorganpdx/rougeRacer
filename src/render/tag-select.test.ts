import { describe, expect, it } from 'vitest';
import { MAX_TAGS, pickTags, tagFade, type TagCandidate } from './tag-select';

const SCREEN = { width: 480, height: 270 };
const HEIGHT = 16;
const car = (id: string, x: number, depth: number, y = 110): TagCandidate => ({ id, x, y, depth, width: 50, carWidth: 340 / depth });
const pick = (cars: TagCandidate[], shown: string[] = []) => [...pickTags(cars, new Set(shown), SCREEN, HEIGHT).keys()];

describe('tagFade', () => {
  it('is full for a car just ahead and gone for one beside the camera, behind it or far off', () => {
    expect(tagFade(12)).toBe(1);
    expect(tagFade(40)).toBe(1);
    for (const depth of [-10, 0, 6, 80, 400]) expect(tagFade(depth)).toBe(0);
  });

  it('only ever fades with distance once past the near end', () => {
    for (let d = 10; d < 90; d++) expect(tagFade(d + 1)).toBeLessThanOrEqual(tagFade(d));
  });
});

describe('pickTags', () => {
  it('tags the nearest few when there is room for more', () => {
    const cars = [5, 4, 3, 2, 1, 0].map((i) => car(`c${i}`, 40 + i * 70, 12 + i * 3));
    expect(pick(cars)).toEqual(['c0', 'c1', 'c2', 'c3'].slice(0, MAX_TAGS));
  });

  it('drops the further of two tags that would overlap', () => {
    expect(pick([car('far', 240, 30), car('near', 210, 14)])).toEqual(['near']);
    expect(pick([car('far', 240, 30, 80), car('near', 210, 14)])).toEqual(['near', 'far']);
  });

  it('never stands a tag on a nearer car that has none, as if naming it', () => {
    // b loses its tag to a; c is hidden behind b.
    expect(pick([car('a', 200, 12), car('b', 240, 15), car('c', 246, 30)])).toEqual(['a']);
  });

  it('leaves out tags that would be cut off by the edge of the screen', () => {
    expect(pick([car('left', 10, 12), car('right', 470, 12), car('top', 240, 12, 5)])).toEqual([]);
  });

  it('lets the car that has the tag keep it when another draws level', () => {
    const cars = [car('a', 230, 20), car('b', 250, 19.5)];
    expect(pick(cars)).toEqual(['b']);
    expect(pick(cars, ['a'])).toEqual(['a']);
  });
});
