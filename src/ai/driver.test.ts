import { describe, expect, it } from 'vitest';
import { resolveContacts } from '../car/contact';
import { createCar, stepCar } from '../car/physics';
import { createRacers, type Racer } from '../race/racers';
import { type DriverDef, findDriver, rivalsOf, ROSTER } from '../race/roster';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { createDriver } from './driver';
import type { AiProfile } from './types';

const GLIM = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

const track = buildTrack(neonBoardwalk);
const DT = 1 / 60;

const rival = (id: string): DriverDef => {
  const def = ROSTER.find((d) => d.id === id);
  if (!def) throw new Error(`No ${id}`);
  return def;
};

/** Laps alone on the track from the grid. */
function drive(def: DriverDef, laps = 2, ai: Partial<AiProfile> = {}) {
  const racers = createRacers(track, def, []);
  const [self] = racers;
  const driver = createDriver({ ...def.ai, ...ai }, def.spec, track);
  const run = { time: 0, hits: 0, drifts: 0, showtimes: 0 };
  while (self.car.progress < track.length * laps && run.time < 200) {
    const { wallCooldown, drifting, showtime } = self.car;
    stepCar(self.car, driver.update({ self, racers, dt: DT }), def.spec, track, DT);
    run.time += DT;
    if (self.car.wallCooldown > wallCooldown) run.hits++;
    if (self.car.drifting && !drifting) run.drifts++;
    if (self.car.showtime > 0 && showtime === 0) run.showtimes++;
  }
  return run;
}

/** Seconds until the rival, put in a spot by `place`, is `metres` further on at a racing speed. */
function escape(place: (self: Racer, other: Racer) => void, metres = 60): { time: number; touches: number } {
  const racers = createRacers(track, GLIM, RIVALS.slice(0, 1));
  const [other, self] = racers;
  place(self, other);
  const driver = createDriver(self.driver.ai, self.spec, track);
  const from = self.car.progress;
  let [time, touches] = [0, 0];
  for (; time < 30 && (self.car.progress < from + metres || self.car.speed < 15); time += DT) {
    stepCar(self.car, driver.update({ self, racers, dt: DT }), self.spec, track, DT);
    stepCar(other.car, { throttle: 0, brake: 0, steer: 0, showtime: false }, other.spec, track, DT);
    touches += resolveContacts(racers, track).length;
  }
  return { time, touches };
}

const put = (r: Racer, s: number, lateral: number, turned = 0, speed = 0) => {
  const car = createCar(track, s, lateral);
  car.heading += turned;
  Object.assign(r.car, car, { progress: s, vx: Math.sin(car.heading) * speed, vz: Math.cos(car.heading) * speed, speed });
};

describe('rivals alone on Neon Boardwalk', () => {
  it.each(ROSTER.map((d) => [d.name, d] as const))('%s laps at a racing pace without touching a wall', (_, def) => {
    const { time, hits, drifts } = drive(def);
    expect(hits).toBe(0);
    expect(time / 2).toBeGreaterThan(56);
    expect(time / 2).toBeLessThan(68);
    expect(drifts).toBeGreaterThan(0);
  });

  it('drift as much as is in their character, and use what it earns', () => {
    const [cortina, azure] = [drive(rival('cortina')), drive(rival('azure'))];
    expect(cortina.drifts).toBeGreaterThan(azure.drifts * 2);
    expect(cortina.showtimes).toBeGreaterThan(0);
  });

  it('are quicker with more pace, and quicker for drifting', () => {
    const { time } = drive(GLIM, 1, { pace: 0.8, erratic: 0 });
    expect(time).toBeLessThan(drive(GLIM, 1, { pace: 0.2, erratic: 0 }).time - 3);
    expect(time).toBeLessThan(drive(GLIM, 1, { pace: 0.8, erratic: 0, drift: 0 }).time - 2);
  });

  it('drive the same race again after a reset', () => {
    const def = rival('cortina');
    const driver = createDriver(def.ai, def.spec, track);
    const race = () => {
      const racers = createRacers(track, def, []);
      driver.reset();
      for (let i = 0; i < 3000; i++) stepCar(racers[0].car, driver.update({ self: racers[0], racers, dt: DT }), def.spec, track, DT);
      return racers[0].car;
    };
    expect(race()).toEqual(race());
  });
});

describe('the rubber band on a straight', () => {
  it('holds a rival back without slowing them', () => {
    const [player, self] = createRacers(track, GLIM, RIVALS.slice(0, 1));
    put(player, 1000, 0);
    put(self, track.length - 80, 0, 0, 54);
    const alone = structuredClone(self.car);
    const [driver, free] = [createDriver(self.driver.ai, self.spec, track), createDriver(self.driver.ai, self.spec, track)];
    for (let i = 0; i < 90; i++) {
      const before = self.car.speed;
      stepCar(self.car, driver.update({ self, racers: [player, self], dt: DT }), self.spec, track, DT);
      expect(self.car.speed).toBeGreaterThan(before - 0.02);
      const solo = { ...self, car: alone };
      stepCar(alone, free.update({ self: solo, racers: [solo], dt: DT }), self.spec, track, DT);
    }
    expect(alone.speed).toBeGreaterThan(self.car.speed + 1);
  });
});

describe('recovery', () => {
  const away = (other: Racer) => put(other, 1500, 0);

  it.each([
    ['facing the wrong way', Math.PI, 0],
    ['nose into the left wall', Math.PI / 2, -7.5],
    ['nose into the right wall', -Math.PI / 2, 7.5],
  ])('gets going again within five seconds from %s', (_, turned, lateral) => {
    const { time } = escape((self, other) => {
      away(other);
      put(self, 60, lateral, turned);
    });
    expect(time).toBeLessThan(5 + 60 / 20);
  });

  it('backs out from behind a parked car', () => {
    const { time } = escape((self, other) => {
      put(other, 64.3, 0);
      put(self, 60, 0);
    });
    expect(time).toBeLessThan(8);
  });

  it('steers round a car parked on the racing line', () => {
    const { time, touches } = escape((self, other) => {
      put(other, 1950, 0);
      put(self, 1830, 0, 0, 40);
    }, 200);
    expect(touches).toBe(0);
    expect(time).toBeLessThan(7);
  });
});
