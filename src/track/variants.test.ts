import { describe, expect, it } from 'vitest';
import { buildTrack } from './build';
import { curvatureAt, findCorners } from './inspect';
import { surfaceY, zoneAt } from './query';
import { trackDefs, venues, venueTrack } from './tracks';
import { neonBoardwalk, neonBoardwalkVenue } from './tracks/neon-boardwalk';
import type { VenueDef } from './types';
import { reversed, trackId, trackOf, VARIANTS, variantDef, variantsOf } from './variants';

describe('the tour', () => {
  it('has a name, a blurb and an id of its own for every venue', () => {
    expect(venues.length).toBeGreaterThan(0);
    expect(new Set(venues.map((v) => v.id)).size).toBe(venues.length);
    for (const { id, name, blurb, standard, extended } of venues) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(standard).toMatchObject({ id, name });
      expect(name.length).toBeLessThanOrEqual(20);
      expect(blurb.length).toBeLessThanOrEqual(80);
      if (extended) expect(extended).toMatchObject({ name, theme: standard.theme, song: standard.song });
    }
  });

  it('gives every variant a track of its own, always the same one', () => {
    expect(new Set(trackDefs.map((d) => d.id)).size).toBe(trackDefs.length);
    for (const venue of venues) {
      for (const variant of variantsOf(venue)) {
        const track = venueTrack(venue.id, variant);
        expect(track.def.id).toBe(trackId(venue.id, variant));
        expect(venueTrack(venue.id, variant)).toBe(track);
      }
    }
  });

  it('says what there is when asked for something else', () => {
    expect(() => venueTrack('nowhere')).toThrow(/neon-boardwalk/);
    expect(() => venueTrack('neon-boardwalk', 'sideways' as never)).toThrow(/reverse/);
  });

  it('races for about three minutes', () => {
    for (const def of trackDefs) {
      const distance = buildTrack(def).length * def.laps;
      expect(distance, def.id).toBeGreaterThan(7500);
      expect(distance, def.id).toBeLessThan(11500);
    }
  });
});

describe('variantDef', () => {
  const venue: VenueDef = { ...neonBoardwalkVenue, reverse: { startTime: 99, checkpoints: [0.5] }, night: { laps: 5 } };

  it('leaves the standard layout alone, id and all, so that old records still count', () => {
    expect(variantDef(venue, 'standard')).toBe(neonBoardwalk);
    expect(trackId('neon-boardwalk', 'standard')).toBe('neon-boardwalk');
  });

  it('lets a variant have rules of its own', () => {
    expect(variantDef(venue, 'reverse')).toMatchObject({ startTime: 99, checkpoints: [0.5], laps: 3, reversed: true });
    expect(variantDef(venue, 'night')).toMatchObject({ laps: 5, startTime: neonBoardwalk.startTime, night: true, nodes: neonBoardwalk.nodes });
  });

  it('only has an extended one where there is a route for it', () => {
    expect(variantsOf(neonBoardwalkVenue).includes('extended')).toBe(neonBoardwalkVenue.extended !== undefined);
    expect(trackOf({ ...venue, extended: undefined }, 'extended')).toBeUndefined();
    const longer: VenueDef = { ...venue, extended: { ...neonBoardwalk, laps: 2 } };
    expect(variantsOf(longer)).toEqual(VARIANTS);
    expect(trackOf(longer, 'extended')?.def).toMatchObject({ id: 'neon-boardwalk:extended', laps: 2 });
  });
});

describe('reversed', () => {
  const there = buildTrack(neonBoardwalk);
  const back = buildTrack(reversed(neonBoardwalk));
  const n = there.samples.length;
  /** The sample of `back` at the same spot as sample `i` of `there`. */
  const mirror = (i: number) => (n - i) % n;

  it('is the original again when done twice', () => {
    const twice = reversed(reversed(neonBoardwalk));
    expect(twice.nodes).toEqual(neonBoardwalk.nodes);
    expect(twice.reversed).toBe(false);
    twice.checkpoints.forEach((f, i) => expect(f).toBeCloseTo(neonBoardwalk.checkpoints[i], 12));
    twice.zones!.forEach((z, i) => {
      const { from, to, ...rest } = neonBoardwalk.zones![i];
      expect(z).toMatchObject(rest);
      expect(z.from).toBeCloseTo(from, 12);
      expect(z.to).toBeCloseTo(to, 12);
    });
  });

  it('is the same road, the same length, from the same line, the other way', () => {
    expect(back.length).toBeCloseTo(there.length, 6);
    expect(back.samples.length).toBe(n);
    there.samples.forEach((c, i) => {
      const d = back.samples[mirror(i)];
      expect(Math.hypot(c.pos.x - d.pos.x, c.pos.y - d.pos.y, c.pos.z - d.pos.z)).toBeLessThan(0.01);
      expect(d.width).toBeCloseTo(c.width, 2);
      expect(d.tangent.x).toBeCloseTo(-c.tangent.x, 2);
      expect(d.right.z).toBeCloseTo(-c.right.z, 2);
      expect(curvatureAt(back, mirror(i))).toBeCloseTo(-curvatureAt(there, i), 2);
    });
  });

  it('keeps the banking on the same side of the ground', () => {
    there.samples.forEach((c, i) => {
      const d = back.samples[mirror(i)];
      for (const lateral of [-6, 6]) expect(surfaceY(d, -lateral)).toBeCloseTo(surfaceY(c, lateral), 1);
    });
  });

  it('turns right-handers into left-handers', () => {
    const turns = (track: typeof there) => findCorners(track).map((c) => c.turn);
    const [out, home] = [turns(there), turns(back).reverse()];
    expect(home).toHaveLength(out.length);
    home.forEach((turn, i) => expect(turn).toBeCloseTo(-out[i], 1));
  });

  it('leaves the zones and checkpoints on the same stretches of road', () => {
    // Away from the boundaries, which belong to the zone that begins there.
    for (let i = 1; i < n; i += 7) {
      const [here, before, after] = [0, -3, 3].map((d) => zoneAt(there, there.samples[i].s + d)?.kind);
      if (before === after) expect(zoneAt(back, back.samples[mirror(i)].s)?.kind).toBe(here);
    }
    const places = (track: typeof there) => track.def.checkpoints.map((f) => track.sampleAt(f * track.length).pos);
    places(back).reverse().forEach((p, i) => {
      const q = places(there)[i];
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(0.05);
    });
    expect(back.def.checkpoints).toEqual([...back.def.checkpoints].sort((a, b) => a - b));
  });
});
