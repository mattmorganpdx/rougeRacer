import { describe, expect, it } from 'vitest';
import { compactVenue, fakeVenues, thinVenue } from '../dev/fake-tour';
import { markOf, posterSize, tally, ticketsFor } from './venue-marks';

const log = { 'fake-thin': ['finish', 'win'], 'fake-thin:night': ['finish'], 'fake-compact:extended': ['finish'], 'gone-from-the-tour': ['win'] } as const;

describe('progress round the venues', () => {
  it('marks the best the player has done, by variant', () => {
    expect(markOf(log, 'fake-thin', 'standard')).toBe('win');
    expect(markOf(log, 'fake-thin', 'night')).toBe('finish');
    expect(markOf(log, 'fake-thin', 'reverse')).toBeNull();
    expect(markOf({}, 'fake-tall', 'standard')).toBeNull();
  });

  it('has a ticket for every variant, on sale or not', () => {
    expect(ticketsFor(thinVenue, log)).toEqual([
      { variant: 'standard', onSale: true, mark: 'win' },
      { variant: 'reverse', onSale: true, mark: null },
      { variant: 'night', onSale: true, mark: 'finish' },
      { variant: 'extended', onSale: false, mark: null },
    ]);
    expect(ticketsFor(compactVenue, log)[3]).toEqual({ variant: 'extended', onSale: true, mark: 'finish' });
  });

  it('counts what there is to race, and a win as finished too', () => {
    expect(tally(fakeVenues, log)).toEqual({ finished: 3, won: 1, of: 10 });
    expect(tally([thinVenue], {})).toEqual({ finished: 0, won: 0, of: 3 });
  });
});

describe('posterSize', () => {
  it('goes by the longest word', () => {
    expect(posterSize('Laser Peak')).toBe(posterSize('Peak'));
    expect(posterSize('Neon Boardwalk')).toBeLessThan(posterSize('Laser Peak'));
  });
});
