import { describe, expect, it } from 'vitest';
import { compactVenue, tallVenue, thinVenue } from '../dev/fake-tour';
import type { Standing } from '../race/racers';
import { ROSTER } from '../race/roster';
import { neonBoardwalkVenue } from '../track/tracks/neon-boardwalk';
import type { VariantId, VenueDef } from '../track/types';
import { trackOf } from '../track/variants';
import { classification, holder, towerRows } from './field';
import { fitMap, startArrow } from './minimap';
import { RaceTiming, type Timed } from './timing';

/** The first `total` of the roster, player first, with the player in `place` and the others in order around them. */
const field = (place: number, total: number) =>
  ROSTER.slice(0, total).map((driver, i) => ({
    id: driver.id, driver, isPlayer: i === 0, position: i === 0 ? place : i < place ? i : i + 1, bestLap: null as number | null,
  }));

describe('towerRows', () => {
  const rows = (place: number, total: number) =>
    towerRows(field(place, total), (ahead, behind) => ahead.position * 10 + behind.position).map((r) => [r.racer.position, r.near, r.gap]);

  it('is in race order and keeps only the neighbours when collapsed, with the gaps to them', () => {
    expect(rows(3, 5)).toEqual([
      [1, null, null],
      [2, 0, 23],
      [3, null, null],
      [4, 1, 34],
      [5, null, null],
    ]);
  });

  it('closes up when there is nobody ahead or nobody behind', () => {
    expect(rows(1, 3)).toEqual([[1, null, null], [2, 0, 12], [3, null, null]]);
    expect(rows(3, 3)).toEqual([[1, null, null], [2, 0, 23], [3, null, null]]);
  });
});

describe('RaceTiming', () => {
  const car = (id: string, progress: number) => ({ id, car: { progress } }) satisfies Timed;
  /** Two cars at constant speeds, `behind` starting `head` metres back, timed at an awkward frame rate. */
  const chase = (speeds: [ahead: number, behind: number], head: number, seconds: number) => {
    const timing = new RaceTiming();
    const [ahead, behind] = [car('a', -8), car('b', -8 - head)];
    const cars = [ahead, behind];
    for (let f = 0; f <= 100; f++) {
      const t = (f / 100) * seconds;
      ahead.car.progress = -8 + speeds[0] * t;
      behind.car.progress = -8 - head + speeds[1] * t;
      timing.record(cars, t);
    }
    return timing.gap(ahead, behind);
  };

  it('measures how long ago the car ahead was here', () => {
    // The one behind is at 360, where the other was after 368 / 50 = 7.36 s
    expect(chase([50, 40], 32, 10)).toBeCloseTo(10 - 7.36, 5);
  });

  it('is exact for cars closer together than the timing points', () => {
    expect(chase([20, 20], 2, 5.3)).toBeCloseTo(0.1, 5);
  });

  it('has no gap on the grid, and none to a car that is not ahead', () => {
    const timing = new RaceTiming();
    const [a, b] = [car('a', -8), car('b', -40)];
    timing.record([a, b], 0);
    expect(timing.gap(a, b)).toBeNull();
    expect(timing.gap(b, a)).toBe(0);
  });

  it('keeps growing while the car behind stands still', () => {
    const timing = new RaceTiming();
    const [a, b] = [car('a', 0), car('b', -1)];
    const cars = [a, b];
    for (let t = 0; t <= 10; t++) {
      a.car.progress = t * 10;
      b.car.progress = Math.min(20, t * 10 - 1);
      timing.record(cars, t);
    }
    expect(timing.gap(a, b)).toBeCloseTo(8);
  });

  it('forgets everything with a new field', () => {
    const timing = new RaceTiming();
    const cars = [car('a', 0), car('b', -5)];
    for (let t = 0; t <= 5; t++) {
      cars.forEach((c, i) => (c.car.progress = t * 20 - i * 5));
      timing.record(cars, t);
    }
    expect(timing.gap(cars[0], cars[1])).toBeGreaterThan(0);
    const next = [car('a', 0), car('b', -5)];
    timing.record(next, 0);
    expect(timing.gap(next[0], next[1])).toBeNull();
  });
});

describe('classification', () => {
  const racers = field(3, 5);
  const byPlace = [...racers].sort((a, b) => a.position - b.position);
  const standing = (place: number, rest: Partial<Standing> = {}): Standing => ({
    id: byPlace[place - 1].id,
    position: place,
    finishTime: null,
    gap: null,
    lapsDown: 0,
    ...rest,
  });
  const timed = racers.map((r) => ({ ...r, bestLap: ({ glim: 61, [byPlace[0].id]: 60 })[r.id] ?? null }));

  it('gives the winner a time, finishers their gap, and the rest laps or the gap on the road', () => {
    const rows = classification(
      [
        standing(1, { finishTime: 190, gap: 0 }),
        standing(2, { finishTime: 191.5, gap: 1.5 }),
        standing(3, { finishTime: 260, gap: 70 }),
        standing(4),
        standing(5, { lapsDown: 1 }),
      ],
      timed,
      (id) => (id === byPlace[3].id ? 12.5 : null),
    );
    expect(rows.map((r) => r.time)).toEqual([`3'10.00"`, '+1.50', `+1'10.00"`, '+12.50', '+1 LAP']);
    expect(rows.map((r) => r.isPlayer)).toEqual([false, false, true, false, false]);
    expect(rows.map((r) => r.fastest)).toEqual([true, false, false, false, false]);
    expect(rows.map((r) => r.bestLap)).toEqual([`1'00.00"`, '--', `1'01.00"`, '--', '--']);
  });

  it('has no times to give when nobody has finished and nothing has been timed', () => {
    const rows = classification([standing(1), standing(2)], racers, () => null);
    expect(rows.map((r) => r.time)).toEqual(['LEADER', '--']);
    expect(rows.some((r) => r.fastest)).toBe(false);
  });
});

describe('fitMap', () => {
  it('fits the points inside the margin, undistorted, north up and east (-x) to the right', () => {
    const { width, height, project } = fitMap([{ x: 0, z: 0 }, { x: -200, z: 100 }], 100, 10);
    expect([width, height]).toEqual([100, 60]);
    expect(project(0, 0)).toEqual({ x: 10, y: 50 });
    expect(project(-200, 100)).toEqual({ x: 90, y: 10 });
  });

  it.each([neonBoardwalkVenue, compactVenue, thinVenue, tallVenue])('keeps the whole of $name on the map, with no room to spare', (venue) => {
    const points = trackOf(venue, 'standard')!.samples.map((s) => s.pos);
    const { width, height, project } = fitMap(points, 100, 7);
    const at = points.map((p) => project(p.x, p.z));
    for (const [side, along] of [[width, at.map((p) => p.x)], [height, at.map((p) => p.y)]] as const) {
      expect(Math.min(...along)).toBeCloseTo(7);
      expect(Math.max(...along)).toBeCloseTo(side - 7);
    }
    expect(Math.max(width, height)).toBeCloseTo(100);
  });
});

describe('startArrow', () => {
  const arrow = (venue: VenueDef, variant: VariantId) => {
    const track = trackOf(venue, variant)!;
    const fit = fitMap(track.samples.map((s) => s.pos), 100, 7);
    const start = fit.project(track.samples[0].pos.x, track.samples[0].pos.z);
    const { x, y, turn } = startArrow(track, fit);
    return { dx: x - start.x, dy: y - start.y, turn };
  };

  it('is a little past the start line, pointing the way the race goes', () => {
    // Off to the north, which is up, and off to the east, which is right.
    const north = arrow(tallVenue, 'standard');
    expect(north.turn).toBeCloseTo(0, 0);
    expect(north.dx).toBeCloseTo(0, 0);
    expect(north.dy).toBeCloseTo(-9, 0);
    const east = arrow(thinVenue, 'standard');
    expect(east.turn).toBeCloseTo(90, 0);
    expect(east.dx).toBeCloseTo(9, 0);
  });

  it('turns round in reverse, on the other side of the line', () => {
    for (const venue of [thinVenue, tallVenue]) {
      const [there, back] = [arrow(venue, 'standard'), arrow(venue, 'reverse')];
      expect(Math.abs(there.turn - back.turn)).toBeCloseTo(180, 0);
      expect(there.dx + back.dx).toBeCloseTo(0, 0);
      expect(there.dy + back.dy).toBeCloseTo(0, 0);
    }
  });
});

describe('holder', () => {
  const roster = [{ id: 'kit', name: 'Kit' }];

  it('marks a time that was set with help, and both if there is both', () => {
    expect(holder(roster, 'kit', false, true)).toBe('KIT (H)');
    expect(holder(roster, 'kit', true, true)).toBe('KIT (M+H)');
    expect(holder(roster, null, true, true)).toBe('');
  });

  it('names whoever set a record, and their gearbox if it was a manual', () => {
    expect(holder(roster, 'kit')).toBe('KIT');
    expect(holder(roster, 'kit', true)).toBe('KIT (M)');
    expect(holder(roster, 'someone who left', true)).toBe('');
    expect(holder(roster, null)).toBe('');
  });
});
