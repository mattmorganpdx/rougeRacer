import { describe, expect, it } from 'vitest';
import { buildTrack } from './build';
import { neonBoardwalk } from './tracks/neon-boardwalk';

describe('buildTrack', () => {
  const track = buildTrack(neonBoardwalk);

  it('produces a closed loop of evenly spaced samples', () => {
    expect(track.length).toBeGreaterThan(500);
    expect(track.samples.length * track.sampleSpacing).toBeCloseTo(track.length, 6);
    const a = track.sampleAt(0).pos;
    const b = track.sampleAt(track.length).pos;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1e-6);
  });

  it('projects an offset point back to its s and lateral', () => {
    for (const s of [10, track.length * 0.4, track.length - 3]) {
      const c = track.sampleAt(s);
      const p = track.project(c.pos.x + c.right.x * 3, c.pos.z + c.right.z * 3, s);
      expect(Math.abs(p.s - s)).toBeLessThan(0.5);
      expect(p.lateral).toBeCloseTo(3, 0);
    }
  });

  it('right vector points right of travel', () => {
    const c = track.sampleAt(50);
    // Travelling +z at the start: right of travel is -x.
    expect(c.tangent.z).toBeGreaterThan(0.9);
    expect(c.right.x).toBeLessThan(-0.9);
  });
});
