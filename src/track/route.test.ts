import { describe, expect, it } from 'vitest';
import { nodesFromRoute, type Waypoint } from './route';

const square: Waypoint[] = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 100, r: 40, bank: 0.1, width: 12 },
  { x: -200, y: 10, z: 100, r: 40 },
  { x: -200, y: 0, z: -100, r: 40 },
  { x: 0, y: 0, z: -100, r: 40 },
];

describe('nodesFromRoute', () => {
  const nodes = nodesFromRoute(square, 16);

  it('starts on the first waypoint and spaces nodes evenly round a closed path', () => {
    expect(nodes[0]).toMatchObject({ x: 0, z: 0 });
    const gaps = nodes.map((a, i) => {
      const b = nodes[(i + 1) % nodes.length];
      return Math.hypot(b.x - a.x, b.z - a.z);
    });
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.05);
    // Square perimeter with each corner's two tangents swapped for a quarter circle.
    expect(gaps.reduce((a, b) => a + b)).toBeCloseTo(800 - 4 * 80 + 2 * Math.PI * 40, 0);
  });

  it('rounds corners at the requested radius', () => {
    // The first corner's arc is centred 40 m inside both edges.
    const onArc = nodes.filter((p) => p.z > 61 && p.x > -39);
    expect(onArc.length).toBeGreaterThan(5);
    for (const p of onArc) expect(Math.hypot(p.x + 40, p.z - 60)).toBeCloseTo(40, 6);
  });

  it('carries elevation, width and banking to the corner that sets them', () => {
    const middle = nodes.reduce((a, b) => (Math.hypot(b.x, b.z - 100) < Math.hypot(a.x, a.z - 100) ? b : a));
    expect(middle.width).toBeCloseTo(12, 1);
    expect(middle.bank).toBeCloseTo(0.1, 2);
    expect(Math.max(...nodes.map((p) => p.y))).toBeGreaterThan(8);
    expect(nodes[0].width).toBeGreaterThan(14);
  });

  it('rejects sketches that cannot be driven', () => {
    const edit = (i: number, change: Partial<Waypoint>) => square.map((w, k) => (k === i ? { ...w, ...change } : w));
    expect(() => nodesFromRoute(edit(1, { r: undefined }), 16)).toThrow(/no radius/);
    expect(() => nodesFromRoute(edit(2, { r: 170 }), 16)).toThrow(/overlap/);
    expect(() => nodesFromRoute([...square.slice(1), square[0]], 16)).toThrow(/start line/);
  });
});
