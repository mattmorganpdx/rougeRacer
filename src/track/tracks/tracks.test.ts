import { describe, expect, it } from 'vitest';
import { buildTrack } from '../build';
import { curvatureAt, findCorners, trackStats, validateTrack } from '../inspect';
import { surfaceY, zoneAt } from '../query';
import type { TrackDef } from '../types';
import { trackDefs } from './index';
import { neonBoardwalk } from './neon-boardwalk';

describe.each(trackDefs.map((def) => [def.id, def] as const))('%s', (_, def) => {
  const track = buildTrack(def);

  it('is sound', () => {
    expect(validateTrack(track)).toEqual([]);
  });

  it('never banks a corner the wrong way', () => {
    track.samples.forEach((c, i) => {
      const k = curvatureAt(track, i);
      if (Math.abs(k) > 1 / 100 && Math.abs(c.bank) > 0.01) expect(Math.sign(c.bank)).toBe(Math.sign(k));
    });
  });
});

describe('neon boardwalk', () => {
  const track = buildTrack(neonBoardwalk);
  const stats = trackStats(track);

  it('meets the layout brief', () => {
    expect(stats.length).toBeGreaterThan(3000);
    expect(stats.length).toBeLessThan(3400);
    expect(stats.maxY - stats.minY).toBeGreaterThan(15);
    expect(stats.maxY - stats.minY).toBeLessThan(25);
    expect(stats.minWidth).toBeGreaterThanOrEqual(14 - 1e-9);
    expect(stats.maxWidth).toBeLessThanOrEqual(18 + 1e-9);
  });

  it('mixes a tight uphill hairpin with fast sweepers', () => {
    const radii = findCorners(track).map((c) => c.minRadius);
    expect(radii.filter((r) => r < 25).length).toBeGreaterThan(0);
    expect(radii.filter((r) => r > 80).length).toBeGreaterThan(3);
    const hairpin = track.sampleAt(stats.minRadiusS);
    expect(zoneAt(track, hairpin.s)?.kind).toBe('hill');
    expect(hairpin.tangent.y).toBeGreaterThan(0.03);
  });

  it('narrows in the tunnel', () => {
    const tunnel = track.samples.filter((c) => zoneAt(track, c.s)?.kind === 'tunnel');
    expect(Math.max(...tunnel.map((c) => c.width))).toBeLessThan(neonBoardwalk.defaultWidth);
  });

  it('starts under the stage and visits every zone', () => {
    expect(zoneAt(track, 0)?.kind).toBe('stage');
    const seen = new Set(track.samples.map((c) => zoneAt(track, c.s)?.kind));
    for (const kind of ['stage', 'beach', 'tunnel', 'city', 'hill'] as const) expect(seen).toContain(kind);
  });
});

describe('zoneAt', () => {
  const track = { length: 1000, def: { ...neonBoardwalk, zones: [{ kind: 'stage', from: 0.9, to: 1.1 }] } as TrackDef };

  it('handles zones and positions that wrap past the start line', () => {
    for (const s of [900, 999, 0, 99, 1050, -50]) expect(zoneAt(track, s)?.kind).toBe('stage');
    for (const s of [100, 500, 899, -101]) expect(zoneAt(track, s)).toBeUndefined();
  });
});

describe('surfaceY', () => {
  it('drops toward the right edge on a right-hander', () => {
    const track = buildTrack(neonBoardwalk);
    const c = track.samples.reduce((a, b) => (b.bank > a.bank ? b : a));
    expect(surfaceY(c, 0)).toBe(c.pos.y);
    expect(surfaceY(c, 5)).toBeCloseTo(c.pos.y - 5 * Math.tan(c.bank), 1);
    expect(surfaceY(c, -5)).toBeGreaterThan(c.pos.y);
  });
});

describe('validateTrack', () => {
  const circle = (r: number, overrides: Partial<TrackDef> = {}): TrackDef => ({
    ...neonBoardwalk,
    defaultWidth: 16,
    nodes: Array.from({ length: 36 }, (_, i) => {
      const a = (i * Math.PI) / 18;
      return { x: r * Math.cos(a), y: 0, z: r * Math.sin(a) };
    }),
    ...overrides,
  });
  const problems = (def: TrackDef) => validateTrack(buildTrack(def)).join('\n');

  it('accepts a plain circle and rejects one too tight for its road', () => {
    expect(problems(circle(60))).toBe('');
    expect(problems(circle(17))).toBe('');
    expect(problems(circle(15))).toMatch(/too tight/);
  });

  it('rejects a figure of eight, even with a bridge', () => {
    const nodes = Array.from({ length: 72 }, (_, i) => {
      const a = (i * Math.PI) / 36;
      return { x: 200 * Math.sin(a), y: 10 * Math.cos(a), z: 100 * Math.sin(2 * a) };
    });
    expect(problems(circle(60, { nodes }))).toMatch(/overlaps itself/);
  });

  it('rejects bad checkpoints and zones', () => {
    expect(problems(circle(60, { checkpoints: [0.6, 0.3] }))).toMatch(/Checkpoints/);
    expect(problems(circle(60, { checkpoints: [0.5, 1] }))).toMatch(/Checkpoints/);
    expect(problems(circle(60, { zones: [{ kind: 'city', from: 0.5, to: 0.4 }] }))).toMatch(/bad range/);
    const overlapping: TrackDef['zones'] = [
      { kind: 'stage', from: 0.9, to: 1.1 },
      { kind: 'beach', from: 0.05, to: 0.3 },
    ];
    expect(problems(circle(60, { zones: overlapping }))).toMatch(/beach starts inside zone stage/);
  });
});
