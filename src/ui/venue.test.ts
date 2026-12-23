import { describe, expect, it } from 'vitest';
import { nextVenue } from '../race/venue-pick';
import { neonBoardwalk, neonBoardwalkVenue } from '../track/tracks/neon-boardwalk';
import type { VenueDef } from '../track/types';
import { placeName } from './format';
import { nextVariant } from './venue';

const long: VenueDef = { ...neonBoardwalkVenue, id: 'long', extended: neonBoardwalk };
const short: VenueDef = { ...neonBoardwalkVenue, id: 'short', extended: undefined };
const venues = [long, short];

describe('the venue screen', () => {
  it('goes along the tour and round the end, in the same variant where there is one', () => {
    expect(nextVenue(venues, { venue: long, variant: 'night' }, 1)).toEqual(['short', 'night']);
    expect(nextVenue(venues, { venue: short, variant: 'night' }, 1)).toEqual(['long', 'night']);
    expect(nextVenue(venues, { venue: long, variant: 'extended' }, -1)).toEqual(['short', 'standard']);
  });

  it('goes through the variants the venue has, and round', () => {
    expect(nextVariant(long, 'night', 1)).toBe('extended');
    expect(nextVariant(long, 'standard', -1)).toBe('extended');
    expect(nextVariant(short, 'night', 1)).toBe('standard');
  });
});

describe('placeName', () => {
  it('mentions the variant unless it is the standard one', () => {
    expect(placeName(neonBoardwalk, 'standard')).toBe('NEON BOARDWALK');
    expect(placeName(neonBoardwalk, 'reverse')).toBe('NEON BOARDWALK · REVERSE');
  });
});
