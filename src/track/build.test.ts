import { describe, expect, it } from 'vitest';
import { buildTrack } from './build';
import { neonBoardwalk } from './tracks/neon-boardwalk';
import type { TrackDef, TrackNode } from './types';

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

  it('exposes a unit up vector that leans toward the lowered edge', () => {
    for (const c of track.samples) {
      expect(Math.hypot(c.up.x, c.up.y, c.up.z)).toBeCloseTo(1, 9);
      expect(c.up.x * c.tangent.x + c.up.y * c.tangent.y + c.up.z * c.tangent.z).toBeCloseTo(0, 9);
      expect(c.up.x * c.right.x + c.up.z * c.right.z).toBeCloseTo(Math.sin(c.bank), 9);
      expect(c.up.y).toBeGreaterThan(0.9);
    }
  });
});

describe('project', () => {
  /** Two 300 m straights 20 m apart, 14 m wide, joined by 180° ends. */
  const paperclip = buildTrack(loop([...line(0, 0, 0, 300), ...arc(10, 300, -1), ...line(20, 300, 20, 0), ...arc(10, 0, 1)]));
  const boardwalk = buildTrack(neonBoardwalk);

  it('recovers s and lateral anywhere on the road, with or without a hint', () => {
    for (const track of [paperclip, boardwalk]) {
      for (const c of track.samples) {
        for (const lateral of [-c.width / 2 + 0.5, 0, c.width / 2 - 0.5]) {
          const x = c.pos.x + c.right.x * lateral;
          const z = c.pos.z + c.right.z * lateral;
          for (const p of [track.project(x, z), track.project(x, z, c.s - 5), track.project(x, z, c.s + 5)]) {
            expect(Math.abs(lapDelta(p.s, c.s, track.length))).toBeLessThan(0.05);
            expect(Math.abs(p.lateral - lateral)).toBeLessThan(0.05);
          }
        }
      }
    }
  });

  it('keeps to the hinted stretch when a neighbouring one is closer', () => {
    // 11 m across from the first straight's centre is 9 m from the second's.
    expect(paperclip.project(11, 150).lateral).toBeCloseTo(-9, 1);
    const p = paperclip.project(11, 150, 148);
    expect(p.s).toBeCloseTo(150, 0);
    expect(p.lateral).toBeCloseTo(-11, 1);
  });

  it('ignores a stale hint', () => {
    const c = boardwalk.sampleAt(1700);
    for (const hint of [100, 1500, 1900, 3000]) {
      expect(Math.abs(boardwalk.project(c.pos.x, c.pos.z, hint).s - 1700)).toBeLessThan(0.05);
    }
  });

  it('crosses the start line without a jump', () => {
    const before = boardwalk.sampleAt(-1);
    const after = boardwalk.sampleAt(1);
    expect(boardwalk.project(after.pos.x, after.pos.z, before.s).s).toBeCloseTo(1, 2);
    expect(boardwalk.project(before.pos.x, before.pos.z, after.s).s).toBeCloseTo(boardwalk.length - 1, 2);
  });
});

function lapDelta(a: number, b: number, length: number): number {
  const d = a - b;
  return d - Math.round(d / length) * length;
}

function loop(nodes: TrackNode[]): TrackDef {
  return { id: 't', name: 'T', theme: '', song: '', laps: 1, defaultWidth: 14, nodes, checkpoints: [], startTime: 1, checkpointBonus: 1 };
}

/** Nodes every 5 m from one point up to, not including, the other. */
function line(x0: number, z0: number, x1: number, z1: number): TrackNode[] {
  const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 5);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, y: 0, z: z0 + ((z1 - z0) * i) / n }));
}

/** Half circle of radius 10 round (cx, cz), from the -side·x end through the outside to the other. */
function arc(cx: number, cz: number, side: 1 | -1): TrackNode[] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI * i) / 6;
    return { x: cx + side * 10 * Math.cos(a), y: 0, z: cz - side * 10 * Math.sin(a) };
  });
}
