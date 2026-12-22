import { describe, expect, it } from 'vitest';
import { createCar } from '../car/physics';
import { EventBus } from '../core/events';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { Race } from './race';

describe('Race', () => {
  it('counts laps from car progress and finishes after the last one', () => {
    const track = buildTrack(neonBoardwalk);
    const bus = new EventBus();
    const laps: number[] = [];
    let finished = false;
    bus.on('lap', (e) => laps.push(e.lap));
    bus.on('raceFinish', () => (finished = true));
    const race = new Race(track, bus);
    const car = createCar(track);
    for (let lap = 1; lap <= track.def.laps; lap++) {
      car.progress = lap * track.length + 1;
      race.update(1 / 60, car);
    }
    expect(laps).toEqual([1, 2, 3]);
    expect(finished).toBe(true);
  });
});
