import { createDriver } from '../ai/driver';
import type { AiProfile, Driver } from '../ai/types';
import { resolveContacts } from '../car/contact';
import { stepCar } from '../car/physics';
import type { CarInput, CarState } from '../car/types';
import { Race } from '../race/race';
import { createRacers, type Racer } from '../race/racers';
import type { RecordBook } from '../race/records';
import type { DriverDef } from '../race/roster';
import { TrickDirector, type TrickLevel, TRICKS } from '../race/tricks';
import type { Track } from '../track/types';
import type { EventBus } from './events';

/** Closing speed at which two cars touching counts as a hit, m/s. */
const CONTACT_HIT_SPEED = 1.5;
/** Seconds until the same two cars can be said to hit each other again. */
const CONTACT_COOLDOWN = 0.5;
/** Rivals who have taken the flag roll round at about this, m/s. Too slow to drift. */
const COOLDOWN_SPEED = 18;

/** The dirty tricks of Free Race, when they are switched on. */
export const FREE_TRICKS: TrickLevel = 2;

/** All that decides how a race goes, but for what the player does in it. */
export interface HeatSetup {
  track: Track;
  player: DriverDef;
  /** From pole, and how each of them races. */
  rivals: readonly { driver: DriverDef; profile: AiProfile }[];
  manual: boolean;
  /** Places on the grid, if there are more than cars. */
  slots?: number;
  /** Null for a race without tricks. `seed` is all the luck in them. */
  tricks: { level: TrickLevel; seed: number; finale: boolean } | null;
}

/** Makes a driver for a rival, or finds one that has raced here before: they are the same once they have been reset. */
export type Hire = (id: string, profile: AiProfile, spec: DriverDef['spec'], track: Track) => Driver;

/**
 * One race from the grid on: the cars and their drivers, the tricks and the rules, for whoever steps it. The same setup and the same input on
 * every step make the same race, to the last bit, which is what replays and ghosts are made of.
 */
export class Heat {
  readonly racers: readonly Racer[];
  readonly race: Race;
  readonly tricks: TrickDirector | null;
  private drivers: readonly Driver[];
  /** Race time at which each pair of cars, keyed by ids, can next be said to hit each other. */
  private contactAgain = new Map<string, number>();

  constructor(
    readonly setup: HeatSetup,
    private bus: EventBus,
    records: RecordBook,
    hire: Hire = (_, ...driver) => createDriver(...driver),
    private step: typeof stepCar = stepCar,
  ) {
    const { track, player, rivals, manual, slots, tricks } = setup;
    this.racers = createRacers(track, player, rivals.map((r) => r.driver), manual, slots);
    this.drivers = rivals.map(({ driver, profile }) => hire(driver.id, profile, driver.spec, track));
    this.race = new Race(track, bus, records, this.racers);
    this.tricks = tricks && new TrickDirector({ tricks: TRICKS, track, racers: this.racers, ...tricks, bus, clock: this.race });
  }

  get player(): Racer {
    return this.racers[0];
  }

  /** One step of the race. */
  update(dt: number, input: CarInput): void {
    this.moveCars(dt, input, this.bus);
    this.race.update(dt);
  }

  /** One step of what comes after: the player's car brakes gently instead of freezing mid-corner, and the others race on. */
  rollOn(dt: number): void {
    const { speed } = this.player.car;
    // Without the bus: whatever the car brushes as it rolls to a stop is not part of the race.
    this.moveCars(dt, { throttle: 0, brake: speed > 1 ? 0.6 : 0, steer: 0, showtime: false });
    this.race.update(dt);
  }

  /** Close off a drift, Showtime or trick that the end of the race cuts short, so that subscribers see it end. */
  endEffects(): void {
    const { car } = this.player;
    if (car.drifting) this.bus.emit('driftEnd', { duration: car.driftTime });
    if (car.showtime > 0) this.bus.emit('showtimeEnd', {});
    Object.assign(car, { drifting: false, driftSide: 0, driftTime: 0, showtime: 0 });
    this.tricks?.clear();
  }

  /** Rivals are always stepped without the bus: its car events are about the player. */
  private moveCars(dt: number, input: CarInput, bus?: EventBus): void {
    const { racers, player } = this;
    const { track } = this.setup;
    const hazards = this.tricks?.hazards ?? [];
    const inputs = racers.slice(1).map((self, i) => {
      const wanted = this.drivers[i].update({ self, racers, hazards, dt });
      return self.finished ? coolDown(wanted, self.car) : wanted;
    });
    player.input = input;
    this.step(player.car, input, player.spec, track, dt, bus);
    inputs.forEach((rivalInput, i) => {
      racers[i + 1].input = rivalInput;
      this.step(racers[i + 1].car, rivalInput, racers[i + 1].spec, track, dt);
    });

    const contacts = resolveContacts(racers, track);
    if (!bus) return;
    this.tricks?.update(dt, input.trick);
    for (const { a, b, speed, by } of contacts) {
      const ids = { a: racers[a].id, b: racers[b].id };
      const pair = `${ids.a} ${ids.b}`;
      const { elapsed } = this.race.state;
      if (speed < CONTACT_HIT_SPEED || elapsed < (this.contactAgain.get(pair) ?? 0)) continue;
      this.contactAgain.set(pair, elapsed + CONTACT_COOLDOWN);
      bus.emit('contact', { ...ids, speed, by: by === null ? null : racers[by].id });
    }
  }
}

/** Past the flag: steer as the driver likes, but off the throttle until the car is down to a crawl. */
function coolDown(input: CarInput, car: Readonly<CarState>): CarInput {
  return { ...input, throttle: car.speed > COOLDOWN_SPEED ? 0 : Math.min(input.throttle, 0.5), showtime: false };
}
