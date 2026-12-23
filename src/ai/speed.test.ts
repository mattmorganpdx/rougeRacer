import { describe, expect, it } from 'vitest';
import { gripYaw } from '../car/physics';
import { comet } from '../car/specs';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { racingLine } from './line';
import { cornerSpeed, driftZones, flyingLap, showZones, speedLimits } from './speed';

const track = buildTrack(neonBoardwalk);
const line = racingLine(track, 2.3);
const n = track.samples.length;
const zones = driftZones(line, comet);

describe('corner speed', () => {
  it('is where the bend takes all the steering there is', () => {
    const v = cornerSpeed(comet, 1 / 40, false);
    expect(v / 40).toBeCloseTo(gripYaw(comet, v), 2);
  });

  it('is lower for tighter bends and higher in a drift', () => {
    expect(cornerSpeed(comet, 1 / 30, false)).toBeLessThan(cornerSpeed(comet, 1 / 60, false));
    expect(cornerSpeed(comet, -1 / 40, true)).toBeGreaterThan(cornerSpeed(comet, -1 / 40, false) + 3);
  });
});

describe('drift zones', () => {
  it('are the tight corners, tightest first', () => {
    expect(zones.length).toBeGreaterThan(4);
    const bends = zones.map(({ from, to }) => Math.max(...Array.from({ length: to - from }, (_, d) => Math.abs(line.curvature[(from + d) % n]))));
    expect(bends).toEqual([...bends].sort((a, b) => b - a));
    for (const { from, to, side } of zones) for (let i = from; i < to; i++) expect(Math.sign(line.curvature[i % n])).toBe(side);
  });
});

describe('zones to slide for show', () => {
  it('take in every one worth drifting, and corners that grip alone would do for', () => {
    const show = showZones(line, comet);
    expect(show.length).toBeGreaterThan(zones.length);
    for (const { from, side } of zones) expect(show.some((z) => z.side === side && [0, n].some((lap) => from + lap >= z.from && from + lap < z.to))).toBe(true);
  });
});

describe('speed limits', () => {
  const limits = speedLimits(line, comet, zones, 1);

  it('leave room to brake for everything ahead, over the start line too', () => {
    limits.forEach((v, i) => {
      const next = limits[(i + 1) % n];
      expect((v * v - next * next) / (2 * line.step[i])).toBeLessThan(comet.brake * 0.7);
    });
  });

  it('never ask for more than the corner allows, and rise with the driver’s nerve', () => {
    const careful = speedLimits(line, comet, [], 0.8);
    limits.forEach((v, i) => {
      expect(v).toBeLessThanOrEqual(cornerSpeed(comet, line.curvature[i], true) + 1e-9);
      expect(careful[i]).toBeLessThanOrEqual(v);
    });
  });

  it('a flying lap stays inside them and gains no more than the engine gives', () => {
    const lap = flyingLap(line, comet, limits);
    lap.forEach((v, i) => {
      expect(v).toBeLessThanOrEqual(limits[i]);
      expect((lap[(i + 1) % n] ** 2 - v * v) / (2 * line.step[i])).toBeLessThanOrEqual(comet.accel);
    });
  });
});
