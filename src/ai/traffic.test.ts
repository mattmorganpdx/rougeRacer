import { describe, expect, it } from 'vitest';
import { createCar } from '../car/physics';
import { createRacers, type Racer } from '../race/racers';
import { findDriver, rivalsOf } from '../race/roster';
import type { Hazard } from '../race/tricks';
import { buildTrack } from '../track/build';
import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { racingLine } from './line';
import { passingSide, Traffic, type TrafficPlan } from './traffic';
import type { AiProfile } from './types';

const GLIM = findDriver('glim')!;
const RIVALS = rivalsOf('glim');

const track = buildTrack(neonBoardwalk);
const middle = racingLine(track, 2.3, 0);
const DT = 1 / 60;
/** On the stage straight. */
const START = 40;
const WIDTH = 2 * GLIM.spec.halfWidth;

type Spot = { gap: number; lateral: number; speed: number };

/** Plan for a second, everybody keeping their distance, for a driver in the middle of the straight at 40 m/s. */
function plan(others: Spot[], ai: Partial<AiProfile> = {}, hazards: Hazard[] = []): TrafficPlan {
  const racers = createRacers(track, GLIM, RIVALS.slice(0, others.length));
  const place = (r: Racer, { gap, lateral, speed }: Spot) => {
    Object.assign(r.car, createCar(track, START + gap, lateral));
    Object.assign(r.car, { vx: Math.sin(r.car.heading) * speed, vz: Math.cos(r.car.heading) * speed, speed });
  };
  place(racers[0], { gap: 0, lateral: 0, speed: 40 });
  others.forEach((spot, i) => place(racers[i + 1], spot));
  const traffic = new Traffic({ ...GLIM.ai, defend: 0, ...ai }, GLIM.spec, track, middle);
  let last = traffic.plan(racers[0], racers, DT, hazards);
  for (let t = DT; t < 1; t += DT) last = traffic.plan(racers[0], racers, DT, hazards);
  return last;
}

describe('passing side', () => {
  const road = { lo: -6, hi: 6 };

  it('takes the side nearer to where the driver wants to be', () => {
    expect(passingSide(1, 2.5, road, 0)).toBe(-1);
    expect(passingSide(-1, 2.5, road, 0)).toBe(1);
  });

  it('takes the only side with room', () => {
    expect(passingSide(4, 2.5, road, 6)).toBe(-1);
    expect(passingSide(0, 2.5, { lo: -2, hi: 6 }, -2)).toBe(1);
  });

  it('gives up when there is room on neither', () => {
    expect(passingSide(0, 2.5, { lo: -2, hi: 2 }, 0)).toBeNull();
  });

  it('does not change its mind over a small difference', () => {
    expect(passingSide(0.5, 2.5, road, 0, 1)).toBe(1);
    expect(passingSide(3, 2.5, road, 0, 1)).toBe(-1);
  });
});

describe('traffic', () => {
  it('sticks to the line on an empty road', () => {
    expect(plan([])).toMatchObject({ offset: 0, speed: Infinity });
  });

  it('pulls out for a slower car, and for one that has stopped, with a car’s width to spare', () => {
    expect(Math.abs(plan([{ gap: 20, lateral: 0, speed: 30 }]).offset)).toBeGreaterThan(WIDTH);
    expect(Math.abs(plan([{ gap: 60, lateral: 0, speed: 0 }]).offset)).toBeGreaterThan(WIDTH);
  });

  it('takes no notice of a car that is getting away, or one well to the side', () => {
    expect(plan([{ gap: 25, lateral: 0, speed: 50 }]).offset).toBe(0);
    expect(plan([{ gap: 10, lateral: 5, speed: 30 }])).toMatchObject({ offset: 0, speed: Infinity });
  });

  it('slows behind a row of cars it cannot get through', () => {
    const wall = [-5, 0, 5].map((lateral) => ({ gap: 8, lateral, speed: 30 }));
    expect(plan(wall).speed).toBeLessThan(40);
  });

  it('gives a car alongside room, less of it the more aggressive the driver', () => {
    const beside = [{ gap: 0, lateral: 2, speed: 40 }];
    const [fair, pushy] = [plan(beside, { aggression: 0 }), plan(beside, { aggression: 1 })];
    expect(fair.offset).toBeLessThan(pushy.offset);
    expect(pushy.offset).toBeLessThan(0);
  });

  it('moves across in front of a faster car only if that is the driver’s way', () => {
    const chaser = [{ gap: -10, lateral: 3, speed: 45 }];
    expect(plan(chaser).offset).toBe(0);
    expect(plan(chaser, { defend: 1 }).offset).toBeGreaterThan(2);
  });

  const cones = (gap: number, lateral: number, by = 'razz'): Hazard => ({
    id: 'cones', kind: 'cone-spill', by, target: null, phase: 'active', time: 0, s: START + gap, lateral, halfLength: 2, halfWidth: 1.7, advice: 'avoid', decoyed: false,
  });

  it('steers round a hazard, from the side it is on, without slowing for it', () => {
    expect(plan([], {}, [cones(40, -0.5)])).toMatchObject({ speed: Infinity });
    expect(plan([], {}, [cones(40, -0.5)]).offset).toBeGreaterThan(1.5);
    expect(plan([], {}, [cones(40, 0.5)]).offset).toBeLessThan(-1.5);
  });

  it('takes no notice of one far off, behind, well to the side, or of its own doing', () => {
    for (const hazard of [cones(200, 0), cones(-20, 0), cones(40, 6), cones(40, 0, 'glim')]) expect(plan([], {}, [hazard]).offset).toBe(0);
  });
});

describe('dirty tricks', () => {
  const hazard = (rest: Partial<Hazard>): Hazard => ({
    id: 'h', kind: 'cone-spill', by: 'razz', target: null, phase: 'active', time: 0, s: START + 40, lateral: 0.5, halfLength: 2, halfWidth: 1.7, advice: 'avoid', decoyed: false, ...rest,
  });

  it('has no quarrel with one that is not on the road, or has gone for a hologram of them', () => {
    expect(plan([], {}, [hazard({ advice: 'none' })]).offset).toBe(0);
    expect(plan([], {}, [hazard({ target: 'glim', decoyed: true })]).offset).toBe(0);
    expect(plan([], {}, [hazard({ target: 'kit', decoyed: true })]).offset).not.toBe(0);
  });

  it('gets into a way through that is theirs, and into somebody else’s only if they have the cheek', () => {
    const lane = { advice: 'take', kind: 'loophole', s: START + 60, lateral: 5, halfLength: 50, halfWidth: 1.6 } as const;
    expect(plan([], { aggression: 0.1 }, [hazard({ ...lane, by: 'glim' })]).offset).toBeGreaterThan(3);
    expect(plan([], { aggression: 0.1 }, [hazard(lane)]).offset).toBe(0);
    expect(plan([], { aggression: 0.9 }, [hazard(lane)]).offset).toBeGreaterThan(3);
  });

  it('is seen from far off by nearly everybody steady, and by fewer of the erratic', () => {
    const far = (erratic: number) => Array.from({ length: 60 }, (_, i) => plan([], { erratic }, [hazard({ id: `h ${i}`, s: START + 80 })]).offset !== 0).filter(Boolean).length;
    expect(far(0)).toBeGreaterThan(50);
    expect(far(1)).toBeLessThan(40);
    expect(far(1)).toBeGreaterThan(15);
  });
});

describe('a grudge', () => {
  /** What Razz does about somebody 10 m behind and faster, or alongside: the player or somebody else. `places` are Razz's and theirs. */
  const about = (who: 'player' | 'other', gap: number, lateral: number, ai: Partial<AiProfile>, places = [5, 6]) => {
    const racers = createRacers(track, GLIM, RIVALS.slice(0, 2));
    const [self, other] = [racers[1], who === 'player' ? racers[0] : racers[2]];
    const far = who === 'player' ? racers[2] : racers[0];
    for (const [r, g, l, speed] of [[self, 0, 0, 40], [other, gap, lateral, 45], [far, 300, 0, 45]] as const) {
      Object.assign(r.car, createCar(track, START + g, l));
      Object.assign(r.car, { vx: Math.sin(r.car.heading) * speed, vz: Math.cos(r.car.heading) * speed, speed });
    }
    [self.position, other.position, far.position] = [...places, 9];
    const traffic = new Traffic({ ...GLIM.ai, defend: 0, aggression: 0.2, ...ai }, GLIM.spec, track, middle);
    let last = traffic.plan(self, racers, DT);
    for (let t = DT; t < 1; t += DT) last = traffic.plan(self, racers, DT);
    return last.offset;
  };

  it('defends against the player and nobody else', () => {
    expect(about('player', -10, 3, {})).toBe(0);
    expect(about('player', -10, 3, { grudge: 0.5 })).toBeGreaterThan(1);
    expect(about('other', -10, 3, { grudge: 0.5 })).toBe(0);
  });

  it('is against whoever leads for somebody contrary, the player or not, and nobody else', () => {
    const contrary = { contrary: 1 };
    expect(about('other', -10, 3, contrary, [5, 1])).toBeGreaterThan(1);
    expect(about('other', -10, 3, contrary, [2, 3])).toBe(0);
    expect(about('other', -10, 3, contrary, [1, 2])).toBeGreaterThan(1);
    expect(about('player', -10, 3, contrary, [1, 2])).toBeGreaterThan(1);
    expect(about('other', -10, 3, contrary, [1, 3])).toBe(0);
    expect(about('other', 0, 2, contrary, [2, 1])).toBeGreaterThan(about('other', 0, 2, contrary, [3, 2]));
  });

  it('leaves the player less room, and everybody else as much as ever', () => {
    expect(about('player', 0, 2, { grudge: 0.5 })).toBeGreaterThan(about('player', 0, 2, {}));
    expect(about('other', 0, 2, { grudge: 0.5 })).toBe(about('other', 0, 2, {}));
  });
});
