import { describe, expect, it } from 'vitest';
import { buildTrack } from '../build';
import { findCorners, trackStats } from '../inspect';
import { zoneAt } from '../query';
import type { Track } from '../types';
import { galleriaLoop, galleriaLoopVenue } from './galleria-loop';

const standard = buildTrack(galleriaLoop);
const extended = buildTrack(galleriaLoopVenue.extended!);
const inZone = (track: Track, kind: string) => track.samples.filter((c) => zoneAt(track, c.s)?.kind === kind);

describe('galleria loop', () => {
  const stats = trackStats(standard);

  it('is short, narrow in places and full of tight corners', () => {
    expect(stats.length).toBeGreaterThan(2350);
    expect(stats.length).toBeLessThan(2550);
    expect(stats.minWidth).toBeLessThanOrEqual(15);
    expect(findCorners(standard).filter((c) => c.minRadius < 40).length).toBeGreaterThanOrEqual(6);
  });

  it('goes half way round the fountain, in the round hall', () => {
    const round = findCorners(standard).find((c) => zoneAt(standard, (c.from + c.to) / 2)?.kind === 'atrium' && c.turn > 0)!;
    expect(round.turn).toBeCloseTo(Math.PI, 0);
  });

  it('climbs to the roof on one ramp and comes down on the other, and is flat everywhere else', () => {
    const roof = inZone(standard, 'roof').map((c) => c.pos.y);
    expect(Math.min(...roof)).toBeGreaterThan(stats.maxY - 1.5);
    expect(stats.maxY - stats.minY).toBeGreaterThan(14);
    for (const kind of ['marquee', 'carpark', 'concourse', 'atrium']) {
      for (const c of inZone(standard, kind)) expect(c.pos.y, `${kind} at ${c.s}`).toBeCloseTo(stats.minY, 1);
    }
  });

  it('has the same doors on both routes, and goes the long way round the car park on the extended one', () => {
    expect(extended.length - standard.length).toBeGreaterThan(400);
    for (const kind of ['concourse', 'atrium', 'ramp', 'roof', 'boulevard']) {
      const [a, b] = [standard, extended].map((track) => inZone(track, kind)[0].pos);
      expect(Math.hypot(a.x - b.x, a.z - b.z), kind).toBeLessThan(3);
    }
    expect(inZone(extended, 'carpark').length).toBeGreaterThan(1.4 * inZone(standard, 'carpark').length);
  });
});
