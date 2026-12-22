import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { neighbour } from './select';

describe('neighbour', () => {
  it('goes along the whole cast and round again, either way', () => {
    for (const step of [1, -1]) {
      const seen = [ROSTER[0].id];
      while (seen.length < ROSTER.length) seen.push(neighbour(ROSTER, seen.at(-1)!, step));
      expect(new Set(seen).size).toBe(ROSTER.length);
      expect(neighbour(ROSTER, seen.at(-1)!, step)).toBe(ROSTER[0].id);
    }
  });
});
