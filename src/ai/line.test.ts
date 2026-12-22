import { describe, expect, it } from 'vitest';
import { buildTrack } from '../track/build';
import { curvatureAt, findCorners } from '../track/inspect';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { racingLine } from './line';

const track = buildTrack(neonBoardwalk);
const line = racingLine(track, 2.3);
const n = track.samples.length;
const peak = (k: readonly number[]) => Math.max(...k.map(Math.abs));

describe('racing line', () => {
  it('keeps its distance from both walls', () => {
    track.samples.forEach((c, i) => expect(Math.abs(line.lateral[i])).toBeLessThanOrEqual(c.width / 2 - 2.3 + 1e-9));
  });

  it('is a smooth closed loop', () => {
    line.lateral.forEach((l, i) => expect(Math.abs(line.lateral[(i + 1) % n] - l)).toBeLessThan(1));
  });

  it('cuts to the inside of every real corner and opens it out', () => {
    const corners = findCorners(track).filter((c) => c.minRadius < 70);
    expect(corners.length).toBeGreaterThan(5);
    for (const c of corners) {
      const inside = track.samples.flatMap((s, i) => (s.s >= c.from && s.s <= c.to ? [line.lateral[i] * Math.sign(c.turn)] : []));
      expect(Math.max(...inside), `corner at ${c.from}`).toBeGreaterThan(4);
    }
    const bend = (k: (i: number) => number) => track.samples.reduce((sum, _, i) => sum + k(i) ** 2, 0);
    expect(bend((i) => line.curvature[i])).toBeLessThan(0.8 * bend((i) => curvatureAt(track, i)));
  });

  it('has the curvature the road has when it sticks to the middle', () => {
    const middle = racingLine(track, 2.3, 0);
    expect(peak(middle.lateral)).toBe(0);
    track.samples.forEach((_, i) => expect(middle.curvature[i]).toBeCloseTo(curvatureAt(track, i), 2));
  });
});
