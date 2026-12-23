import { describe, expect, it } from 'vitest';
import { findCorners, trackStats } from '../inspect';
import { zoneAt } from '../query';
import { venueTrack } from './index';

const track = venueTrack('laser-peak');
const bowl = venueTrack('laser-peak', 'extended');
const stats = trackStats(track);

describe('laser peak', () => {
  it('is long, and has a mountain in it', () => {
    expect(stats.length).toBeGreaterThan(3800);
    expect(stats.length).toBeLessThan(4300);
    expect(stats.maxY - stats.minY).toBeGreaterThan(60);
    expect(stats.maxGrade).toBeLessThan(0.13);
  });

  it('climbs through linked hairpins, each wider on the way out than on the way in', () => {
    const { samples } = track;
    const climb = findCorners(track).filter((c) => zoneAt(track, c.to)?.kind === 'pines');
    // Two corners that run together are one hairpin, whether or not they are counted as one.
    const pins = climb.reduce<{ from: number; to: number; turn: number }[]>((all, c) => {
      const last = all[all.length - 1];
      if (last && c.from - last.to < 25) Object.assign(last, { to: c.to, turn: last.turn + c.turn });
      else all.push({ ...c });
      return all;
    }, []);
    expect(pins).toHaveLength(5);
    pins.forEach(({ from, to, turn }, i) => {
      expect(Math.abs(turn)).toBeGreaterThan(2.7);
      expect(Math.sign(turn)).toBe(i % 2 ? 1 : -1);
      const [way, out] = [from, to].map((s) => samples[Math.round(s / track.sampleSpacing)]);
      expect(out.width).toBeGreaterThan(way.width + 1);
      expect(out.pos.y).toBeGreaterThan(way.pos.y);
    });
  });

  it('runs along the top, down to the ice and home through the rock', () => {
    const heights = (kind: string) => track.samples.filter((c) => zoneAt(track, c.s)?.kind === kind).map((c) => c.pos.y);
    expect(Math.min(...heights('ridge'))).toBeGreaterThan(Math.max(...heights('stage'), ...heights('lake')) + 40);
    expect(Math.max(...heights('lake'))).toBeLessThan(6);
    expect(track.def.zones?.filter((z) => z.indoors).map((z) => z.kind)).toEqual(['tunnel']);
  });

  it('shares most of the lap with the route through the bowl, which is longer', () => {
    expect(bowl.length).toBeGreaterThan(track.length + 300);
    const shared = bowl.samples.filter(({ pos }) => Math.abs(track.project(pos.x, pos.z).lateral) < 2).length;
    expect(shared / bowl.samples.length).toBeGreaterThan(0.7);
    expect(shared / bowl.samples.length).toBeLessThan(0.95);
  });
});
