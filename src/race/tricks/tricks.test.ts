import { describe, expect, it } from 'vitest';
import { createCar } from '../../car/physics';
import { EventBus, type GameEvents } from '../../core/events';
import { buildTrack } from '../../track/build';
import { venueTrack, venues } from '../../track/tracks';
import { neonBoardwalk } from '../../track/tracks/neon-boardwalk';
import { variantsOf } from '../../track/variants';
import { createRacers, type Racer } from '../racers';
import { findDriver, ROSTER } from '../roster';
import { TrickDirector } from './director';
import { gadgetOf } from './gadget';
import { TRICKS, type TrickId } from './index';
import { toCheckpoint } from './inquiry';
import { laneFrom } from './loophole';
import { isIn } from './road';
import { MIN_WARNING, type TrickClock, type TrickDef } from './types';

const track = buildTrack(neonBoardwalk);
const DT = 1 / 60;
const SPEED = 45;
const ALL = Object.entries(TRICKS) as [TrickId, TrickDef][];

function put({ car }: Racer, progress: number, lateral: number, speed = SPEED): void {
  Object.assign(car, createCar(track, progress, lateral));
  Object.assign(car, { progress, speed, vx: Math.sin(car.heading) * speed, vz: Math.cos(car.heading) * speed });
}

type Where = { ahead: number; lateral: number };
type Heard = { t: number } & (({ type: 'trick' } & GameEvents['trick']) | ({ type: 'trickResult' } & GameEvents['trickResult']) | { type: 'driftStart' });

interface Setup {
  trick: TrickId;
  /** The player and who else there is, in order. */
  cast: string[];
  /** Metres ahead of the player that each of the others goes, and how far across; the first is for the player, once there is something on the road. */
  at: Where[];
  /** The lateral the player is at until then. */
  before?: number;
  seconds?: number;
  press?: boolean;
  finale?: boolean;
  clock?: TrickClock;
  each?: (t: number, director: TrickDirector, racers: Racer[]) => void;
}

/** Everybody on rails at one speed, and every trick but this one left out. Glam and the course are kept from step to step; the rest is not. */
function stage({ trick, cast, at, before = 0, seconds = 45, press = false, finale = false, clock = { fine: 0 }, each }: Setup) {
  const racers = createRacers(track, findDriver(cast[0])!, cast.slice(1).map((id) => findDriver(id)!));
  const bus = new EventBus();
  const heard: Heard[] = [];
  let t = 0;
  bus.on('trick', (e) => heard.push({ t, type: 'trick', ...e }));
  bus.on('trickResult', (e) => heard.push({ t, type: 'trickResult', ...e }));
  bus.on('driftStart', () => heard.push({ t, type: 'driftStart' }));
  const director = new TrickDirector({ tricks: { [trick]: TRICKS[trick] }, track, racers, level: 3, seed: 1, bus, clock, finale });
  /** m/s taken off each of them, and metres they were moved on, step by step. */
  const lost = new Map<string, number>();
  const gained = new Map<string, number>();
  for (; t < seconds; t += DT) {
    racers.forEach((r, k) => {
      const { glam, drifting, driftTime } = r.car;
      put(r, 40 + at[k].ahead + t * SPEED, k === 0 && director.hazards.length === 0 ? before : at[k].lateral);
      Object.assign(r.car, { glam, drifting, driftTime });
      r.position = 1 + racers.filter((o) => o.car.progress > r.car.progress).length;
    });
    each?.(t, director, racers);
    const from = racers.map((r) => r.car.progress);
    director.update(DT, press);
    racers.forEach((r, k) => {
      lost.set(r.id, (lost.get(r.id) ?? 0) + SPEED - Math.hypot(r.car.vx, r.car.vz));
      gained.set(r.id, (gained.get(r.id) ?? 0) + r.car.progress - from[k]);
    });
  }
  return { racers, heard, director, lost, gained };
}
const results = (heard: Heard[]) => heard.flatMap((e) => (e.type === 'trickResult' ? [e] : []));
const phases = (heard: Heard[]) => heard.flatMap((e) => (e.type === 'trick' ? [e] : []));

describe('the set', () => {
  it('warns of everything that can do any harm, and ends', () => {
    for (const [id, def] of ALL) {
      expect(def.duration, id).toBeLessThanOrEqual(60);
      if (!def.answers) expect(def.warn, id).toBeGreaterThanOrEqual(MIN_WARNING);
      else expect(def.effect ?? def.judge, id).toBeUndefined();
    }
  });

  it('has room beside everything to be kept out of, at every venue', () => {
    const narrowest = Math.min(...venues.flatMap((v) => variantsOf(v).flatMap((variant) => venueTrack(v.id, variant).samples.map((s) => s.width))));
    const widest = Math.max(...ROSTER.map((d) => d.spec.halfWidth));
    for (const [id, { advice = 'avoid', size }] of ALL) {
      if (advice === 'avoid') expect(narrowest / 2 - size.halfWidth, id).toBeGreaterThan(widest * 2 + 0.5);
    }
  });

  it('gives every Misfire a signature, and each of the other bands an answer', () => {
    const gadgets = Object.fromEntries(ROSTER.map((d) => [d.id, gadgetOf(d, TRICKS)]));
    expect(gadgets).toMatchObject({ razz: 'spotlight', moxie: 'loophole', squall: 'slick', cortina: 'feedback' });
    for (const { id, band } of ROSTER) if (band !== 'misfires') expect(gadgets[id]).toBe(band === 'lumigrams' ? 'synthia-encore' : 'bouquet');
  });
});

describe('the spotlight', () => {
  const lit = (at: number, before = at) => stage({ trick: 'spotlight', cast: ['glim', 'razz'], at: [{ ahead: 0, lateral: at }, { ahead: -30, lateral: 0 }], before });

  it('comes on beside the car ahead of Razz and finds it, and slows it for as long as it is in it', () => {
    const { heard, lost } = lit(0);
    expect(phases(heard)[0]).toMatchObject({ by: 'razz', target: 'glim', phase: 'warn' });
    expect(results(heard)[0]).toMatchObject({ who: 'glim', result: 'hit' });
    expect(lost.get('glim')).toBeGreaterThan(0);
    expect(lost.get('razz')).toBeCloseTo(0);
  });

  it('never reaches the edge of the road', () => {
    const { heard, lost } = lit(5.5);
    expect(results(heard).length).toBeGreaterThan(0);
    for (const e of results(heard)) expect(e.result).toBe('dodged');
    expect(lost.get('glim')).toBeCloseTo(0);
  });

  it('does nothing to somebody who only brushes it', () => {
    const { heard } = stage({
      trick: 'spotlight', cast: ['glim', 'razz'], at: [{ ahead: 0, lateral: 0 }, { ahead: -30, lateral: 0 }], seconds: 40,
      each: (_, { hazards: [h] }, [glim]) => h?.phase === 'active' && h.time > 0.5 && put(glim, glim.car.progress, 5.8),
    });
    for (const e of results(heard)) expect(e.result).toBe('dodged');
  });
});

describe('the slick', () => {
  const cast = ['glim', 'squall'];
  const at = [{ ahead: 0, lateral: 0 }, { ahead: 40, lateral: 0 }];

  it('is left where Squall has just been, and starts a slide nobody asked for', () => {
    const { heard, racers, lost } = stage({ trick: 'slick', cast, at });
    expect(phases(heard)[0]).toMatchObject({ by: 'squall', target: 'glim' });
    expect(results(heard)[0].result).toBe('hit');
    expect(heard.some((e) => e.type === 'driftStart')).toBe(true);
    expect(racers[0].car.drifting).toBe(true);
    expect(lost.get('glim')).toBeGreaterThan(5);
  });

  it('comes down in front of somebody ahead of Squall, in time for them to see it lie there', () => {
    const spots: { t: number; phase: string; gap: number }[] = [];
    const { heard } = stage({
      trick: 'slick', cast, at: [{ ahead: 0, lateral: 0 }, { ahead: -40, lateral: 0 }],
      each: (t, { hazards: [h] }, [glim]) => h && spots.push({ t, phase: h.phase, gap: h.s - glim.car.s }),
    });
    expect(phases(heard)[0]).toMatchObject({ by: 'squall', target: 'glim' });
    expect(results(heard)[0]).toMatchObject({ who: 'glim', result: 'hit' });
    const landed = spots.find((s) => s.phase === 'active')!;
    expect(landed.gap).toBeGreaterThan(SPEED * 1);
    expect(landed.gap).toBeLessThan(SPEED * 1.5);
    // It does not move about once it has been thrown.
    expect(spots[0].gap - landed.gap).toBeCloseTo((landed.t - spots[0].t) * SPEED, 0);
  });

  it('makes no difference to somebody who is sliding already, who gets the Glam for it', () => {
    const { heard, racers, lost } = stage({ trick: 'slick', cast, at, each: (_, __, [{ car }]) => Object.assign(car, { drifting: true, driftSide: 1, driftTime: 1 }) });
    expect(results(heard).length).toBeGreaterThan(0);
    for (const e of results(heard)) expect(e.result).toBe('dodged');
    expect(lost.get('glim')).toBeCloseTo(0);
    expect(racers[0].car.glam).toBeGreaterThan(0.1);
  });
});

describe('the loophole', () => {
  const ALONG = 5.2;
  /** Metres that everybody was moved on by it, a trick. */
  const through = (glim: number, cast = ['glim', 'moxie']) => {
    const { heard, gained } = stage({ trick: 'loophole', cast, at: [{ ahead: 0, lateral: glim }, { ahead: 25, lateral: ALONG }], seconds: 90 });
    return { heard, gained, count: phases(heard).filter((e) => e.phase === 'end').length };
  };

  it('takes Moxie further than she drives, and whoever follows, but no one else', () => {
    const { heard, gained, count } = through(0);
    expect(count).toBeGreaterThan(0);
    expect(gained.get('glim')! / count).toBeLessThan(1);
    for (const e of results(heard)) expect(e).toMatchObject({ who: 'glim', result: 'hit' });
  });

  it('counts following as a dodge', () => {
    // On the inside of whichever way it bends, so that some are on this side.
    const { heard, gained } = through(ALONG);
    const got = results(heard);
    expect(got.some((e) => e.result === 'dodged')).toBe(true);
    expect(gained.get('glim')).toBeGreaterThan(10);
  });

  it('only opens along gentle bends, on the inside, at every venue in places enough', () => {
    for (const v of venues) {
      const t = venueTrack(v.id);
      const lanes = t.samples.map((s) => laneFrom(t, s.s, 1));
      expect(lanes.filter(Boolean).length / lanes.length, v.id).toBeGreaterThan(0.3);
      for (const lane of lanes) if (lane) expect(Math.abs(lane.lateral)).toBeLessThan(t.sampleAt(lane.s).width / 2 - 2);
    }
  });
});

describe('feedback', () => {
  it('follows Cortina about, and drains the Glam and the pace of whoever is right behind her', () => {
    const { heard, racers, lost, director } = stage({
      trick: 'feedback', cast: ['glim', 'cortina'], at: [{ ahead: 0, lateral: 0 }, { ahead: 20, lateral: 0 }], seconds: 24,
      each: (t, _, [{ car }]) => t < DT && (car.glam = 0.6),
    });
    expect(results(heard)[0]).toMatchObject({ who: 'glim', by: 'cortina', result: 'hit' });
    expect(racers[0].car.glam).toBeLessThan(0.6);
    expect(lost.get('glim')).toBeGreaterThan(0);
    for (const h of director.hazards) expect(isIn(racers[1].car, racers[1].spec, h, track.length)).toBe(false);
  });

  it('leaves alone somebody who has pulled out from behind her', () => {
    const { heard } = stage({ trick: 'feedback', cast: ['glim', 'cortina'], at: [{ ahead: 0, lateral: 4.5 }, { ahead: 20, lateral: 0 }] });
    expect(results(heard).length).toBeGreaterThan(0);
    for (const e of results(heard)) expect(e.result).toBe('dodged');
  });

  it('does not touch a full meter', () => {
    const { racers } = stage({ trick: 'feedback', cast: ['glim', 'cortina'], at: [{ ahead: 0, lateral: 0 }, { ahead: 20, lateral: 0 }], each: (_, __, [{ car }]) => (car.glam = 1) });
    expect(racers[0].car.glam).toBe(1);
  });
});

describe("the steward's inquiry", () => {
  const lead = (rest: Partial<Setup> = {}) => stage({ trick: 'inquiry', cast: ['glim', 'razz', 'kit'], at: [{ ahead: 0, lateral: 0 }, { ahead: -30, lateral: 0 }, { ahead: -60, lateral: 0 }], finale: true, ...rest });

  it('is only held in the last race of a tour, once, into a player in the lead who is not one of his own', () => {
    expect(phases(lead().heard)[0]).toMatchObject({ by: 'derek', target: 'glim' });
    expect(phases(lead({ seconds: 200, each: (_, __, [{ car }]) => (car.drifting = true) }).heard).filter((e) => e.phase === 'warn')).toHaveLength(1);
    expect(lead({ finale: false }).heard).toEqual([]);
    expect(lead({ at: [{ ahead: 0, lateral: 0 }, { ahead: 30, lateral: 0 }, { ahead: 60, lateral: 0 }] }).heard).toEqual([]);
    expect(lead({ cast: ['razz', 'moxie', 'kit'] }).heard).toEqual([]);
  });

  it('has the next checkpoint award less, which is when it has landed', () => {
    const clock = { fine: 0 };
    const { heard } = lead({ clock, seconds: 60, each: (now) => now > 40 && (clock.fine = 0) });
    expect(results(heard)).toMatchObject([{ who: 'glim', by: 'derek', result: 'hit' }]);
    const short = { fine: 0 };
    lead({ clock: short, seconds: 30 });
    expect(short.fine).toBeGreaterThan(0);
    expect(short.fine).toBeLessThanOrEqual(5);
  });

  it('comes to less for every second of sliding', () => {
    const clock = { fine: 0 };
    const fines: number[] = [];
    lead({ clock, seconds: 40, each: (_, { hazards: [h] }, [{ car }]) => h?.phase === 'active' && h.time < 2 && ((car.drifting = h.time > 0.5 && h.time < 1.5), fines.push(clock.fine)) });
    expect(fines[1]).toBe(5);
    expect(fines.at(-1)).toBeCloseTo(3.75, 1);
  });

  it('is dropped once there has been enough of that, or for Showtime', () => {
    for (const show of [{ drifting: true }, { showtime: 2 }]) {
      const clock = { fine: 0 };
      const { heard } = lead({ clock, seconds: 40, each: (_, { hazards: [h] }, [{ car }]) => h?.phase === 'active' && h.time > 1 && Object.assign(car, show) });
      expect(results(heard)).toMatchObject([{ who: 'glim', result: 'dodged' }]);
      expect(clock.fine).toBe(0);
    }
  });

  it('knows how far it is to a checkpoint that is worth something', () => {
    const [first] = track.def.checkpoints;
    expect(toCheckpoint(track, 0)).toBeCloseTo(first * track.length);
    expect(toCheckpoint(track, track.length - 10)).toBeCloseTo(10);
    // The flag is not.
    expect(toCheckpoint(track, track.def.laps * track.length - 10)).toBe(Infinity);
  });
});

describe('the button', () => {
  const chased = [{ ahead: 0, lateral: 0 }, { ahead: -40, lateral: 0 }];

  it('does the signature of a Misfire, with as much warning as anybody gives, and takes time to charge again', () => {
    const { heard } = stage({ trick: 'slick', cast: ['squall', 'glim'], at: chased, press: true, seconds: 60 });
    const [warn, active] = phases(heard);
    expect(warn).toMatchObject({ by: 'squall', target: 'glim', phase: 'warn' });
    expect(active.t - warn.t).toBeGreaterThanOrEqual(MIN_WARNING - 1e-6);
    const starts = phases(heard).filter((e) => e.phase === 'warn').map((e) => e.t);
    expect(starts).toHaveLength(2);
    expect(starts[1] - starts[0]).toBeGreaterThan(20);
  });

  it('does nothing, and says so, with nobody to do it to', () => {
    const readiness: (boolean | undefined)[] = [];
    const { heard, director } = stage({ trick: 'slick', cast: ['squall', 'glim'], at: [{ ahead: 0, lateral: 0 }, { ahead: 240, lateral: 0 }], press: true, each: (_, d) => readiness.push(d.gadget?.ready) });
    expect(heard).toEqual([]);
    expect(director.gadget).toMatchObject({ id: 'slick', charge: 1, ready: false });
    expect(new Set(readiness)).toEqual(new Set([false]));
  });

  it('is not there for somebody without one, or in a race without tricks', () => {
    const racers = createRacers(track, findDriver('glim')!, [findDriver('razz')!]);
    const make = (tricks: Record<string, TrickDef>, level: 0 | 1) => new TrickDirector({ tricks, track, racers, level, seed: 1, bus: new EventBus() });
    expect(make({ slick: TRICKS.slick }, 1).gadget).toBeNull();
    expect(make(TRICKS, 0).gadget).toBeNull();
    expect(make(TRICKS, 1).gadget).toMatchObject({ id: 'synthia-encore', charge: 0, ready: false });
  });
});

describe('the bouquet', () => {
  it('has a trick go no further, and flowers for whoever did it', () => {
    const racers = createRacers(track, findDriver('velour')!, [findDriver('razz')!]);
    const bus = new EventBus();
    const log: string[] = [];
    let pressed = false;
    bus.on('trick', ({ id, by, phase }) => log.push(`${id} ${by} ${phase}`));
    bus.on('trickResult', ({ id, by, who, result }) => log.push(`${id} ${by} ${who} ${result}`));
    const director = new TrickDirector({ tricks: { 'cone-spill': TRICKS['cone-spill'], bouquet: TRICKS.bouquet }, track, racers, level: 2, seed: 1, bus });
    const speeds = () => racers.map((r) => Math.hypot(r.car.vx, r.car.vz));
    for (let t = 0; t < 120 && !pressed; t += DT) {
      racers.forEach((r, k) => put(r, 40 + k * 35 + t * SPEED, 0));
      pressed = director.gadget?.ready === true;
      director.update(DT, pressed);
    }
    expect(log.slice(-4)).toEqual(['cone-spill razz warn', 'bouquet velour active', 'cone-spill razz velour dodged', 'bouquet velour razz hit']);
    expect(speeds()[0]).toBeCloseTo(SPEED);
    expect(speeds()[1]).toBeLessThan(SPEED * 0.9);
    expect(speeds()[1]).toBeGreaterThan(SPEED * 0.8);
  });
});

describe("SYNTHIA's Encore", () => {
  /** Cones for Glim, over and over. `press` from the first moment it does anything. */
  const cones = (cast: string[], at: Where[], press: boolean, seed = 1) => {
    const racers = createRacers(track, findDriver(cast[0])!, cast.slice(1).map((id) => findDriver(id)!));
    const bus = new EventBus();
    const log: string[] = [];
    bus.on('trick', ({ id, by, phase }) => log.push(`${id} ${by} ${phase}`));
    bus.on('trickResult', ({ who, result }) => log.push(`${who} ${result}`));
    const director = new TrickDirector({ tricks: { 'cone-spill': TRICKS['cone-spill'], 'synthia-encore': TRICKS['synthia-encore'] }, track, racers, level: 3, seed, bus });
    let slowest = SPEED;
    for (let t = 0; t < 120; t += DT) {
      racers.forEach((r, k) => {
        const { glam } = r.car;
        put(r, 40 + at[k].ahead + t * SPEED, 0);
        r.car.glam = glam;
      });
      director.update(DT, press && director.gadget?.ready);
      const glim = racers.find((r) => r.id === 'glim')!;
      slowest = Math.min(slowest, Math.hypot(glim.car.vx, glim.car.vz));
    }
    return { log, slowest, racers };
  };

  it('has a trick go for a hologram instead, for no Glam', () => {
    const { log, racers } = cones(['glim', 'razz'], [{ ahead: 0, lateral: 0 }, { ahead: 35, lateral: 0 }], true);
    const at = log.indexOf('synthia-encore glim active');
    expect(at).toBeGreaterThan(0);
    expect(log[at + 1]).toBe('glim dodged');
    const next = log.slice(at + 2, log.indexOf('cone-spill razz end', at));
    expect(next).not.toContain('glim hit');
    expect(racers[0].car.glam).toBe(0);
  });

  it('cannot be used with nothing to get out of', () => {
    const { log } = cones(['glim', 'kit'], [{ ahead: 0, lateral: 0 }, { ahead: 35, lateral: 0 }], true);
    expect(log).toEqual([]);
  });

  it('comes to a rival now and then too', () => {
    const seen = [1, 2, 3, 4].map((seed) => cones(['squall', 'razz', 'glim'], [{ ahead: -300, lateral: 0 }, { ahead: 35, lateral: 0 }, { ahead: 0, lateral: 0 }], false, seed).log);
    const times = (what: string) => seen.flat().filter((l) => l === what).length;
    expect(times('synthia-encore glim active')).toBeGreaterThan(0);
    expect(times('glim hit')).toBeGreaterThan(times('synthia-encore glim active'));
  });
});
