import { createDriver } from '../ai/driver';
import type { Driver } from '../ai/types';
import { resolveContacts } from '../car/contact';
import { stepCar } from '../car/physics';
import type { CarInput, CarSpec, CarState } from '../car/types';
import { Race, type RaceResult, type RaceState } from '../race/race';
import { createRacers, type Racer } from '../race/racers';
import { type KeyValueStore, RecordBook, type TrackRecords } from '../race/records';
import { type DriverDef, GLIM } from '../race/roster';
import type { Track } from '../track/types';
import type { EventBus, GamePhase } from './events';

const COUNTDOWN_FROM = 3;
/** Space is both Showtime and Confirm, so results ignore Confirm briefly or a late boost would skip them. */
const RESULTS_CONFIRM_DELAY = 1;
/** Retry and Back ignore presses this soon after a menu opens, so fumbling Pause cannot throw a race away. */
const MENU_DELAY = 0.3;
/** Closing speed at which two cars touching counts as a hit, m/s. */
const CONTACT_HIT_SPEED = 1.5;
/** Seconds until the same two cars can be said to hit each other again. */
const CONTACT_COOLDOWN = 0.5;
/** Rivals who have taken the flag roll round at about this, m/s. Too slow to drift. */
const COOLDOWN_SPEED = 18;

/**
 * Read-only view for presentation modules. Read it afresh every frame:
 * `racers`, `player`, `car` and `race` are new objects after each `start()`.
 */
export interface GameView {
  readonly phase: GamePhase;
  /** 3, 2, 1 during the countdown, 0 ("GO") for the first second of racing, otherwise null. */
  readonly countdown: number | null;
  readonly track: Track;
  /** The whole field, player first and then in grid order. Only the player in a solo race. */
  readonly racers: readonly Readonly<Racer>[];
  readonly player: Readonly<Racer>;
  /** The player's car. */
  readonly car: Readonly<CarState>;
  readonly race: Readonly<RaceState>;
  /** The most recent race to end, kept through title and the next race; null before the first. */
  readonly lastResult: Readonly<RaceResult> | null;
  /** All-time bests for this track, already including `lastResult`. */
  readonly records: Readonly<TrackRecords>;
}

export interface GameOptions {
  track: Track;
  /** The player's car. */
  spec: CarSpec;
  /** In grid order from pole; the player starts behind them. Default none: a solo race. */
  rivals?: readonly DriverDef[];
  bus: EventBus;
  store?: KeyValueStore | null;
  /** Physics step; replaceable in tests. */
  step?: typeof stepCar;
}

/** The phase machine: title → countdown → racing → results → title, with pause. */
export class Game implements GameView {
  readonly track: Track;
  phase: GamePhase = 'title';
  racers: readonly Racer[] = [];
  lastResult: RaceResult | null = null;
  private currentRace!: Race;
  private book: RecordBook;
  private driver: DriverDef;
  private rivals: readonly DriverDef[];
  /** One per rival, in the same order. */
  private drivers: readonly Driver[];
  /** Race time at which each pair of cars, keyed by ids, can next be said to hit each other. */
  private contactAgain = new Map<string, number>();
  private bus: EventBus;
  private step: typeof stepCar;
  /** Seconds until GO; runs on below zero while GO is showing. */
  private timer = COUNTDOWN_FROM;
  /** Seconds since the last change of phase. */
  private phaseTime = 0;
  private resumeTo: GamePhase = 'racing';

  constructor({ track, spec, rivals = [], bus, store = null, step = stepCar }: GameOptions) {
    this.track = track;
    this.driver = { ...GLIM, spec };
    this.rivals = rivals;
    this.drivers = rivals.map((r) => createDriver(r.ai, r.spec, track));
    this.bus = bus;
    this.step = step;
    this.book = new RecordBook(track, store);
    this.resetRace();
  }

  get player(): Racer {
    return this.racers[0];
  }

  get car(): CarState {
    return this.player.car;
  }

  get race(): RaceState {
    return this.currentRace.state;
  }

  get records(): Readonly<TrackRecords> {
    return this.book.current;
  }

  get countdown(): number | null {
    const phase = this.phase === 'paused' ? this.resumeTo : this.phase;
    if (phase === 'countdown') return Math.ceil(this.timer);
    return phase === 'racing' && this.timer > -1 ? 0 : null;
  }

  /** Start a race from the title, or retry from results or pause. */
  start(): void {
    if (this.phase === 'countdown' || this.phase === 'racing') return;
    this.resetRace();
    this.setPhase('countdown');
    this.bus.emit('countdown', { n: COUNTDOWN_FROM });
  }

  /** The Retry button: another go, from results or pause. */
  retry(): void {
    if ((this.phase === 'results' || this.phase === 'paused') && this.phaseTime >= MENU_DELAY) this.start();
  }

  /** The Back button. */
  back(): void {
    if (this.phaseTime >= MENU_DELAY) this.quit();
  }

  /** Back to the title from results, or abandon a paused race. */
  quit(): void {
    if (this.phase !== 'results' && this.phase !== 'paused') return;
    this.resetRace();
    this.setPhase('title');
  }

  /** The single "advance" button: title → race, results → title. */
  confirm(): void {
    if (this.phase === 'title') this.start();
    else if (this.phase === 'results' && this.phaseTime >= RESULTS_CONFIRM_DELAY) this.quit();
  }

  togglePause(): void {
    if (this.phase === 'paused') this.setPhase(this.resumeTo);
    else this.pause();
  }

  /** Does nothing unless a race is under way. */
  pause(): void {
    if (this.phase !== 'racing' && this.phase !== 'countdown') return;
    this.resumeTo = this.phase;
    this.setPhase('paused');
  }

  /** Advance one fixed step. */
  update(dt: number, input: CarInput): void {
    this.phaseTime += dt;
    switch (this.phase) {
      case 'countdown':
        this.updateCountdown(dt);
        break;
      case 'racing':
        this.timer -= dt;
        this.moveCars(dt, input, this.bus);
        this.currentRace.update(dt);
        if (this.currentRace.result) {
          this.lastResult = this.currentRace.result;
          this.endEffects();
          this.setPhase('results');
        }
        break;
      case 'results':
        // Without the bus: whatever the car brushes as it rolls to a stop is not part of the race.
        this.moveCars(dt, this.rollToStop());
        this.currentRace.update(dt);
        break;
    }
  }

  /** Rivals are always stepped without the bus: its car events are about the player. */
  private moveCars(dt: number, input: CarInput, bus?: EventBus): void {
    const { racers, track } = this;
    const inputs = this.drivers.map((driver, i) => {
      const self = racers[i + 1];
      const wanted = driver.update({ self, racers, dt });
      return self.finished ? coolDown(wanted, self.car) : wanted;
    });
    this.player.input = input;
    this.step(this.car, input, this.player.spec, track, dt, bus);
    inputs.forEach((rivalInput, i) => {
      racers[i + 1].input = rivalInput;
      this.step(racers[i + 1].car, rivalInput, racers[i + 1].spec, track, dt);
    });

    const contacts = resolveContacts(racers, track);
    if (!bus) return;
    for (const { a, b, speed, by } of contacts) {
      const ids = { a: racers[a].id, b: racers[b].id };
      const pair = `${ids.a} ${ids.b}`;
      if (speed < CONTACT_HIT_SPEED || this.race.elapsed < (this.contactAgain.get(pair) ?? 0)) continue;
      this.contactAgain.set(pair, this.race.elapsed + CONTACT_COOLDOWN);
      bus.emit('contact', { ...ids, speed, by: by === null ? null : racers[by].id });
    }
  }

  private updateCountdown(dt: number): void {
    const before = Math.ceil(this.timer);
    this.timer -= dt;
    if (this.timer <= 0) {
      this.bus.emit('countdown', { n: 0 });
      this.setPhase('racing');
      this.bus.emit('raceStart', {});
    } else if (Math.ceil(this.timer) < before) {
      this.bus.emit('countdown', { n: Math.ceil(this.timer) });
    }
  }

  /** Behind the results screen the car brakes gently instead of freezing mid-corner. */
  private rollToStop(): CarInput {
    return { throttle: 0, brake: this.car.speed > 1 ? 0.6 : 0, steer: 0, showtime: false };
  }

  /** Close off a drift or Showtime that the end of the race cuts short, so that subscribers see it end. */
  private endEffects(): void {
    const { car } = this;
    if (car.drifting) this.bus.emit('driftEnd', { duration: car.driftTime });
    if (car.showtime > 0) this.bus.emit('showtimeEnd', {});
    Object.assign(car, { drifting: false, driftSide: 0, driftTime: 0, showtime: 0 });
  }

  private resetRace(): void {
    const replacing = this.racers.length > 0;
    if (replacing) this.endEffects();
    this.racers = createRacers(this.track, this.driver, this.rivals);
    for (const driver of this.drivers) driver.reset();
    this.contactAgain.clear();
    this.currentRace = new Race(this.track, this.bus, this.book, this.racers);
    this.timer = COUNTDOWN_FROM;
    if (replacing) this.bus.emit('gridReset', {});
  }

  private setPhase(phase: GamePhase): void {
    const previous = this.phase;
    this.phase = phase;
    this.phaseTime = 0;
    this.bus.emit('phase', { phase, previous });
  }
}

/** Past the flag: steer as the driver likes, but off the throttle until the car is down to a crawl. */
function coolDown(input: CarInput, car: Readonly<CarState>): CarInput {
  return { ...input, throttle: car.speed > COOLDOWN_SPEED ? 0 : Math.min(input.throttle, 0.5), showtime: false };
}
