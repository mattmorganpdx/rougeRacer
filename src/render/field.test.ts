import { describe, expect, it } from 'vitest';
import { buildTrack } from '../track/build';
import { venueTrack } from '../track/tracks';
import { surfaceY } from '../track/query';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import type { TrackDef } from '../track/types';
import { TrackField } from './field';
import { boardwalk } from './themes/boardwalk';

const track = buildTrack(neonBoardwalk);
const field = new TrackField(track, boardwalk.land);

/** Circle of radius 100 driven +z first then towards +x or -x. */
function circle(turn: 'left' | 'right', zones?: TrackDef['zones']): TrackDef {
  const k = turn === 'left' ? 1 : -1;
  const nodes = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return { x: k * 100 * (1 - Math.cos(a)), y: 0, z: 100 * Math.sin(a) };
  });
  return { ...neonBoardwalk, nodes, zones, defaultWidth: 12 };
}

describe('TrackField', () => {
  it('knows which way the road bends and which side is outside', () => {
    const left = new TrackField(buildTrack(circle('left')));
    expect(left.curvature[20]).toBeCloseTo(-0.01, 3);
    expect(left.outerSide).toBe(1);
    const right = new TrackField(buildTrack(circle('right')));
    expect(right.curvature[20]).toBeCloseTo(0.01, 3);
    expect(right.outerSide).toBe(-1);
  });

  it('keeps the ground below the whole road surface', () => {
    for (const c of track.samples) {
      for (const side of [-1, 0, 1]) {
        const lat = (side * c.width) / 2;
        const g = field.ground(c.pos.x + c.right.x * lat, c.pos.z + c.right.z * lat);
        expect(g.y).toBeLessThan(surfaceY(c, lat));
      }
    }
  });

  it('puts the sea beyond the outside of the beach and keeps the road ashore', () => {
    for (let i = 0; i < track.samples.length; i += 10) {
      const c = track.samples[i];
      expect(field.seaward(c.pos.x, c.pos.z)).toBeLessThan(-40);
    }
    const c = track.sampleAt(0.18 * track.length);
    const out = 400 * field.outerSide;
    const far = field.ground(c.pos.x + c.right.x * out, c.pos.z + c.right.z * out);
    expect(far.y).toBeLessThan(field.seaLevel);
  });

  it('has no sea and no zones on a bare track', () => {
    const bare = new TrackField(buildTrack(circle('left')));
    expect(bare.seaDir).toBeNull();
    expect(bare.zones.every((z) => z === null)).toBe(true);
    expect(Number.isFinite(bare.ground(500, 500).y)).toBe(true);
  });

  it('has the ground go up or down from the road where the theme says so, and nowhere else', () => {
    const zones = [{ kind: 'ridge', from: 0, to: 1 }];
    const lie = (relief?: { rise: number; rough: number }) =>
      new TrackField(buildTrack(circle('left', zones)), { relief: relief && { ridge: relief } }).ground(400, 0).y;
    expect(lie({ rise: 30, rough: 0 })).toBeCloseTo(lie() + 30, 5);
    expect(lie({ rise: -30, rough: 0 })).toBeCloseTo(lie() - 30, 5);
  });

  it('finds landmarks in the same place whichever way the track is driven', () => {
    const back = new TrackField(venueTrack('neon-boardwalk', 'reverse'), boardwalk.land);
    for (const kind of ['beach', 'city', 'hill']) {
      for (const fraction of [0, 0.3, 0.8, 1]) {
        const [a, b] = [field, back].map((f) => f.track.samples[f.landmark(kind, fraction)!].pos);
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${kind} ${fraction}`).toBeLessThan(5);
      }
    }
    expect(field.landmark('mall', 0.5)).toBeNull();
    const i = field.landmark('hill', 0.6)!;
    expect(field.zoneProgress(i)).toBeCloseTo(0.6, 2);
    expect(back.zoneProgress((track.samples.length - i) % track.samples.length)).toBeCloseTo(0.6, 2);
    const over = field.track.samples.findIndex((c) => c.s > 0.02 * track.length);
    expect(field.zoneProgress(over)).toBeGreaterThan(0.75);
  });

  it('never lets a verge reach another part of the lap or fold over inside a bend', () => {
    for (let i = 0; i < track.samples.length; i += 3) {
      const c = track.samples[i];
      for (const side of [-1, 1] as const) {
        const w = field.vergeWidth(i, side, 6);
        expect(w).toBeGreaterThanOrEqual(0);
        const bend = field.curvature[i] * side;
        if (bend > 0) expect(w + c.width / 2).toBeLessThan(Math.max(1 / bend, c.width / 2 + 1e-6));
      }
    }
  });
});
