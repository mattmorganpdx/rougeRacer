import { describe, expect, it } from 'vitest';
import { createCar } from '../car/physics';
import { surfaceY } from '../track/query';
import { trackDefs, venues } from '../track/tracks';
import { trackOf, variantsOf } from '../track/variants';
import { isIndoors } from '../audio/mix';
import { HEADROOM } from './road';
import { planShots, sees, spotAt, TvCamera } from './tv-camera';

const tracks = venues.flatMap((v) => variantsOf(v).map((variant) => trackOf(v, variant)!));

describe('the television cameras', () => {
  it.each(trackDefs.map((d, i) => [d.id, tracks[i]] as const))('cover the whole lap of %s, and see the car all the way', (_, track) => {
    const inside = (s: number) => isIndoors(track.def.zones, (((s / track.length) % 1) + 1) % 1);
    const shots = planShots(track, inside);
    expect(shots[0].from).toBe(0);
    expect(shots.at(-1)!.to).toBe(track.length);
    for (let i = 1; i < shots.length; i++) expect(shots[i].from).toBe(shots[i - 1].to);
    // A cut every one and a half to four seconds, at what a car does.
    for (const { from, to } of shots) expect(to - from).toBeGreaterThan(35);
    for (const { from, to } of shots) expect(to - from).toBeLessThan(215);
    // Not only from the car.
    expect(shots.filter((s) => s.kind === 'spot').length).toBeGreaterThanOrEqual(shots.length * 0.3);
    for (const shot of shots.filter((s) => s.kind === 'spot')) {
      const eye = spotAt(track, shot);
      for (let s = shot.from + 1; s < shot.to; s += 5) expect(sees(track, eye, shot.at, s), `${shot.from} at ${s}`).toBe(true);
    }

    const tv = new TvCamera(track, inside);
    for (let s = 0; s < track.length; s += 4) {
      const car = createCar(track, s, 1);
      const p = tv.update(car);
      const at = track.project(p.x, p.z, s);
      expect(Math.abs(at.lateral)).toBeLessThanOrEqual(at.sample.width / 2);
      const over = p.y - surfaceY(at.sample, at.lateral);
      expect(over).toBeGreaterThan(1);
      if (inside(at.s)) expect(over).toBeLessThan(HEADROOM - 1);
      expect(Math.hypot(p.x - car.x, p.y - car.y, p.z - car.z)).toBeLessThan(190);
      expect([p.x, p.y, p.z, p.tx, p.ty, p.tz, p.fov].every(Number.isFinite)).toBe(true);
    }
  });
});
