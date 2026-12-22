import { describe, expect, it } from 'vitest';
import { comet } from '../car/specs';
import { createRacers } from '../race/racers';
import { findDriver, rivalsOf } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { ChaseCamera } from './chase-camera';
import { gridPan, PAN_TIME } from './grid-pan';

const GLIM = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

const track = buildTrack(neonBoardwalk);
const [player, ...rivals] = createRacers(track, GLIM, RIVALS).map((r) => r.car);
const chase = { ...new ChaseCamera(track).update(player, comet.maxSpeed, 0, 1 / 60, rivals, true) };

describe('gridPan', () => {
  it('has handed over to the chase view before GO', () => {
    expect(PAN_TIME).toBeLessThan(3);
    expect(gridPan(track, PAN_TIME, player.s, chase)).toEqual(chase);
  });

  it('starts among the front rows and moves smoothly back, clear of the walls and every car', () => {
    let last = gridPan(track, 0, player.s, chase);
    const pole = rivals[0];
    expect(Math.hypot(last.x - pole.x, last.z - pole.z)).toBeLessThan(18);
    for (let t = 0; t <= PAN_TIME; t += 1 / 60) {
      const p = gridPan(track, t, player.s, chase);
      expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(0.5);
      const at = track.project(p.x, p.z);
      expect(Math.abs(at.lateral)).toBeLessThan(at.sample.width / 2 - 0.5);
      for (const car of [player, ...rivals]) expect(Math.hypot(p.x - car.x, p.y - 0.6 - car.y, p.z - car.z)).toBeGreaterThan(1.6);
      last = p;
    }
  });
});
