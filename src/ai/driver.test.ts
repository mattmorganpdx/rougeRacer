import { describe, expect, it } from 'vitest';
import { stepCar } from '../car/physics';
import { createRacers } from '../race/racers';
import { GLIM, ROSTER } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { createDriver } from './driver';

const track = buildTrack(neonBoardwalk);
const DT = 1 / 60;

function lap(def = GLIM, pace = def.ai.pace) {
  const racers = createRacers(track, def, []);
  const [self] = racers;
  const driver = createDriver({ ...def.ai, pace }, def.spec, track);
  let time = 0;
  let widest = 0;
  let drifted = false;
  while (self.car.progress < track.length && time < 200) {
    stepCar(self.car, driver.update({ self, racers, dt: DT }), def.spec, track, DT);
    time += DT;
    widest = Math.max(widest, Math.abs(self.car.lateral));
    drifted ||= self.car.drifting;
  }
  return { time, widest, drifted };
}

describe('stub driver', () => {
  it.each(ROSTER.map((d) => [d.name, d] as const))('takes %s round in the middle of the road without drifting', (_, def) => {
    const { time, widest, drifted } = lap(def);
    expect(time).toBeLessThan(80);
    expect(widest).toBeLessThan(4);
    expect(drifted).toBe(false);
  });

  it('is quicker with more pace', () => {
    expect(lap(GLIM, 1).time).toBeLessThan(lap(GLIM, 0).time - 5);
  });
});
