import { describe, expect, it } from 'vitest';
import { buildTrack } from '../build';
import { findCorners, trackStats } from '../inspect';
import { zoneAt } from '../query';
import { backlotBoulevard, backlotBoulevardVenue } from './backlot-boulevard';

const track = buildTrack(backlotBoulevard);
const extended = buildTrack(backlotBoulevardVenue.extended!);
const SETS = ['western', 'monster', 'gameshow', 'space'];

describe('backlot boulevard', () => {
  it('meets the layout brief', () => {
    const stats = trackStats(track);
    expect(stats.length).toBeGreaterThan(3000);
    expect(stats.length).toBeLessThan(3400);
    expect(stats.maxY - stats.minY).toBeGreaterThan(12);
    expect(stats.minWidth).toBeGreaterThanOrEqual(15);
    expect(stats.maxWidth).toBeGreaterThan(19.5);
  });

  it('goes the other way round from the boardwalk, with a right and left through two chicanes', () => {
    const corners = findCorners(track);
    expect(corners.reduce((sum, c) => sum + c.turn, 0)).toBeLessThan(0);
    const flicks = corners.filter((c, i) => c.turn > 0.7 && c.minRadius < 50 && corners[i + 1]?.turn < -0.7 && corners[i + 1].from - c.to < 90);
    expect(flicks.length).toBeGreaterThanOrEqual(2);
    // Round the fountain in one.
    expect(corners.some((c) => c.turn < -3 && c.minRadius < 40)).toBe(true);
  });

  it('has a straight for Showtime', () => {
    const [from, to] = [zoneAt(track, 0.7 * track.length)!].map((z) => [z.from, z.to])[0];
    expect((to - from) * track.length).toBeGreaterThan(500);
    expect(findCorners(track).filter((c) => c.from > (from + 0.03) * track.length && c.to < to * track.length)).toEqual([]);
  });

  it('starts on the avenue and goes through all four sets, one after another, with daylight in between', () => {
    expect(zoneAt(track, 0)?.kind).toBe('avenue');
    const kinds = track.samples.map((c) => zoneAt(track, c.s)?.kind ?? '');
    const runs = kinds.filter((kind, i) => kind !== kinds[i - 1]);
    expect(runs.filter((kind) => kind !== '')).toEqual(['avenue', ...SETS, 'yard', 'trucks', 'gate', 'avenue']);
    for (const kind of SETS) expect(runs[runs.indexOf(kind) + 1], kind).toBe('');
    for (const { kind, indoors } of backlotBoulevard.zones!) expect(indoors ?? false, kind).toBe(SETS.includes(kind));
  });

  it('shares most of the lap with the extended route, which adds the water tank', () => {
    expect(extended.length - track.length).toBeGreaterThan(300);
    const shared = track.samples.filter(({ pos }) => Math.abs(extended.project(pos.x, pos.z).lateral) < 1);
    expect(shared.length / track.samples.length).toBeGreaterThan(0.8);
    const kinds = (def: typeof backlotBoulevard) => new Set(def.zones!.map((z) => z.kind));
    expect([...kinds(extended.def)].filter((kind) => !kinds(track.def).has(kind))).toEqual(['tank']);
  });
});
