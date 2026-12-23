import { createDriver } from '../ai/driver';
import type { Driver } from '../ai/types';
import { resolveContacts } from '../car/contact';
import { stepCar } from '../car/physics';
import type { CarInput, CarState } from '../car/types';
import { DriverPick } from '../race/pick';
import { Race, type RaceResult, type RaceState } from '../race/race';
import { createRacers, type Racer } from '../race/racers';
import { type KeyValueStore, RecordBook, type TrackRecords } from '../race/records';
import { type DriverDef, type LiveryId, rivalsOf } from '../race/roster';
import { type TourMarks, TourLog } from '../race/tour-log';
import { nextVenue, VenuePick } from '../race/venue-pick';
import { featsOf, Wardrobe } from '../race/wardrobe';
import { venues as tour } from '../track/tracks';
import type { Track, VariantId, VenueDef } from '../track/types';
import { trackId, variantsOf } from '../track/variants';
import type { EventBus, GamePhase } from './events';
import { type Transmission, TransmissionPick } from './transmission';

const COUNTDOWN_FROM = 3;
/** Seconds between leaving the venue screen and the 3, for the driver's title card. */
export const TITLE_CARD = 0.9;
/** Space is both Showtime and Confirm, and X both Brake and Next, so results ignore the two briefly or a late press would skip them. */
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
 * `racers`, `player`, `car` and `race` are new objects after each `gridReset`.
 */
export interface GameView {
  readonly phase: GamePhase;
  /** 3, 2, 1 during the countdown, 0 ("GO") for the first second of racing, otherwise null, which includes the title card. */
  readonly countdown: number | null;
  /** The tour, in order. */
  readonly venues: readonly VenueDef[];
  /** Where the race is, in every phase. */
  readonly venue: VenueDef;
  readonly variant: VariantId;
  /** Of that venue and variant. Another object after `venueSelected`. */
  readonly track: Track;
  /** False while what it takes to show `track` is still on its way. The venue screen does not go on to a race until then. */
  readonly ready: boolean;
  /** Everyone there is to pick from, in the order to show them. All of them race. */
  readonly roster: readonly DriverDef[];
  /** The player's pick, in the colours of `livery`. The same as `player.driver`, in every phase. */
  readonly driver: DriverDef;
  /** What the player's car is wearing. On the select screen it can be one that is still locked. */
  readonly livery: LiveryId;
  /** Whether `driver` has earned this one of their liveries. */
  isUnlocked(livery: LiveryId): boolean;
  /** The player's choice, for the next grid: a race under way keeps the gearbox it started with, which `car.gear` tells. */
  readonly transmission: Transmission;
  /** The whole field, player first and then in grid order. Only the player in a solo race. */
  readonly racers: readonly Readonly<Racer>[];
  readonly player: Readonly<Racer>;
  /** The player's car. */
  readonly car: Readonly<CarState>;
  readonly race: Readonly<RaceState>;
  /** The most recent race to end, kept through title and the next race; null before the first. */
  readonly lastResult: Readonly<RaceResult> | null;
  /** All-time bests for `track`, already including `lastResult` if that was here. */
  readonly records: Readonly<TrackRecords>;
  /** What the player has done on every track of the tour, already including `lastResult`. Another object after a change. */
  readonly tour: TourMarks;
}

export interface GameOptions {
  /** Where there is to race. Default the whole tour. */
  venues?: readonly VenueDef[];
  /** Id of the track to be on until another is selected. One remembered in `store` comes first. Default the first venue's standard one. */
  track?: string;
  /** Everyone in the race, player included. They line up by `DriverDef.grid` with the player last; one alone is a solo race. */
  roster: readonly DriverDef[];
  /** Id of the player's driver until another is selected. A pick remembered in `store` comes first. Default the first of the roster. */
  pick?: string;
  bus: EventBus;
  /** Until it is toggled. One remembered in `store` comes first. Default automatic. */
  transmission?: Transmission;
  /** Keeps the records, the last driver and venue, the liveries and the transmission. */
  store?: KeyValueStore | null;
  /** Whether everything needed to show a track is there. Default always. */
  isReady?: (track: Track) => boolean;
  /** Physics step; replaceable in tests. */
  step?: typeof stepCar;
}

/** The phase machine: title → select → venue → countdown → racing → results → select, venue or title, with pause. */
export class Game implements GameView {
  readonly venues: readonly VenueDef[];
  readonly roster: readonly DriverDef[];
  phase: GamePhase = 'title';
  racers: readonly Racer[] = [];
  lastResult: RaceResult | null = null;
  private currentRace!: Race;
  private book!: RecordBook;
  private store: KeyValueStore | null;
  private place: VenuePick;
  private pick: DriverPick;
  private wardrobe: Wardrobe;
  private log: TourLog;
  /** The locked livery being tried on, if any. */
  private trying: LiveryId | null = null;
  private gearbox: TransmissionPick;
  /** For everyone in the roster, by id; the player's own sits idle. */
  private drivers!: ReadonlyMap<string, Driver>;
  /** Race time at which each pair of cars, keyed by ids, can next be said to hit each other. */
  private contactAgain = new Map<string, number>();
  private bus: EventBus;
  private isReady: (track: Track) => boolean;
  private step: typeof stepCar;
  /** Seconds until GO; runs on below zero while GO is showing, and starts above `COUNTDOWN_FROM` for the title card. */
  private timer = COUNTDOWN_FROM;
  /** Seconds since the last change of phase. */
  private phaseTime = 0;
  private resumeTo: GamePhase = 'racing';

  constructor({ venues = tour, track, roster, pick, transmission, bus, store = null, isReady = () => true, step = stepCar }: GameOptions) {
    this.venues = venues;
    this.roster = roster;
    this.store = store;
    this.place = new VenuePick(venues, track, store);
    this.pick = new DriverPick(roster, pick, store);
    this.wardrobe = new Wardrobe(roster, store);
    this.log = new TourLog(venues.flatMap((v) => variantsOf(v).map((variant) => trackId(v.id, variant))), store);
    this.gearbox = new TransmissionPick(transmission, store);
    this.bus = bus;
    this.isReady = isReady;
    this.step = step;
    this.moveIn();
    this.resetRace();
  }

  get venue(): VenueDef {
    return this.place.venue;
  }

  get variant(): VariantId {
    return this.place.variant;
  }

  get track(): Track {
    return this.place.track;
  }

  get ready(): boolean {
    return this.isReady(this.track);
  }

  get driver(): DriverDef {
    return this.wardrobe.dress(this.pick.current, this.livery);
  }

  get livery(): LiveryId {
    return this.trying ?? this.wardrobe.worn(this.pick.current);
  }

  isUnlocked(livery: LiveryId): boolean {
    return this.wardrobe.isUnlocked(this.pick.current, livery);
  }

  get transmission(): Transmission {
    return this.gearbox.current;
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

  get tour(): TourMarks {
    return this.log.marks;
  }

  get countdown(): number | null {
    const phase = this.phase === 'paused' ? this.resumeTo : this.phase;
    if (phase === 'countdown') return this.timer > COUNTDOWN_FROM ? null : Math.ceil(this.timer);
    return phase === 'racing' && this.timer > -1 ? 0 : null;
  }

  /** Go to the select screen, from the title or the results, or back to it from the venue screen. */
  openSelect(): void {
    if (this.phase !== 'title' && this.phase !== 'results' && this.phase !== 'venue') return;
    if (this.phase === 'results') this.resetRace();
    this.setPhase('select');
  }

  /**
   * Make this driver the player and put them on a new grid, on the select screen only. Remembered from now on, through
   * retries and across visits. Ignores an id that is not in the roster or is the pick already.
   */
  selectDriver(id: string): void {
    if (this.phase !== 'select' || !this.pick.choose(id)) return;
    this.resetRace();
    this.bus.emit('driverSelected', { id });
  }

  /**
   * Put the player's car in this livery, on the select screen only. Remembered for this driver if it is unlocked;
   * otherwise it is only on until they move on or race.
   */
  selectLivery(livery: LiveryId): void {
    if (this.phase !== 'select' || livery === this.livery) return;
    const locked = !this.isUnlocked(livery);
    if (!locked) this.wardrobe.wear(this.pick.current, livery);
    this.resetRace(locked ? livery : null);
    this.bus.emit('liverySelected', { driver: this.driver.id, livery, locked });
  }

  /** Go on to the venue screen, from the select screen. */
  openVenue(): void {
    if (this.phase === 'select') this.setPhase('venue');
  }

  /** From the results to the venue screen, with the pick moved on to the next stop of the tour. If there is only one, it stays. */
  openNextVenue(): void {
    if (this.phase !== 'results') return;
    const moved = this.place.choose(...nextVenue(this.venues, this, 1));
    if (moved) this.moveIn();
    this.resetRace();
    this.setPhase('venue');
    if (moved) this.announceVenue();
  }

  /**
   * Move the race to this venue and variant, on the venue screen only. Remembered like the driver. Ignores one that is
   * not on the tour, a variant the venue does not have, and the pick already made.
   */
  selectVenue(id: string, variant: VariantId = 'standard'): void {
    if (this.phase !== 'venue' || !this.place.choose(id, variant)) return;
    this.moveIn();
    this.resetRace();
    this.announceVenue();
  }

  private announceVenue(): void {
    this.bus.emit('venueSelected', { venue: this.venue.id, variant: this.variant, track: this.track });
  }

  /** Automatic to manual or back, on the select screen only. Remembered like the driver. */
  toggleTransmission(): void {
    if (this.phase === 'select') this.gearbox.toggle();
  }

  /** Start a race with the current driver and venue, once it is `ready`: from the venue screen, or again from results or pause. Bots start straight from the title. */
  start(): void {
    if (this.phase === 'countdown' || this.phase === 'racing' || !this.ready) return;
    const card = this.phase === 'venue';
    this.resetRace();
    if (card) this.timer += TITLE_CARD;
    this.setPhase('countdown');
    if (!card) this.bus.emit('countdown', { n: COUNTDOWN_FROM });
  }

  /** The Retry button: another go, from results or pause. */
  retry(): void {
    if ((this.phase === 'results' || this.phase === 'paused') && this.phaseTime >= MENU_DELAY) this.start();
  }

  /** The Next button: on along the tour, from the results. */
  next(): void {
    if (this.phase === 'results' && this.phaseTime >= RESULTS_CONFIRM_DELAY) this.openNextVenue();
  }

  /** The Back button: one screen back, or out of a paused race. */
  back(): void {
    if (this.phaseTime < MENU_DELAY) return;
    if (this.phase === 'venue') this.openSelect();
    else this.quit();
  }

  /** Back to the title from any menu, or abandon a paused race. */
  quit(): void {
    if (this.phase === 'title' || this.phase === 'countdown' || this.phase === 'racing') return;
    this.resetRace();
    this.setPhase('title');
  }

  /** The single "advance" button: title → select → venue → race, results → select. */
  confirm(): void {
    if (this.phase === 'title') this.openSelect();
    else if (this.phase === 'select') this.openVenue();
    else if (this.phase === 'venue') this.start();
    else if (this.phase === 'results' && this.phaseTime >= RESULTS_CONFIRM_DELAY) this.openSelect();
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
          if (this.lastResult.outcome === 'finish') this.log.add(this.track.def.id, featsOf(this.lastResult));
          this.setPhase('results');
          this.awardLiveries(this.lastResult);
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
    const inputs = racers.slice(1).map((self) => {
      const wanted = this.drivers.get(self.id)!.update({ self, racers, dt });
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

  private awardLiveries(result: RaceResult): void {
    if (result.outcome !== 'finish') return;
    const { id } = this.driver;
    for (const livery of this.wardrobe.award(this.pick.current, featsOf(result))) this.bus.emit('unlock', { driver: id, livery: livery.id });
  }

  /** Everything that belongs to a track. */
  private moveIn(): void {
    const { track } = this;
    this.drivers = new Map(this.roster.map((d) => [d.id, createDriver(d.ai, d.spec, track)]));
    this.book = new RecordBook(track, this.store);
  }

  private resetRace(trying: LiveryId | null = null): void {
    this.trying = trying;
    const replacing = this.racers.length > 0;
    if (replacing) this.endEffects();
    this.racers = createRacers(this.track, this.driver, rivalsOf(this.driver.id, this.roster), this.transmission === 'manual');
    for (const driver of this.drivers.values()) driver.reset();
    this.contactAgain.clear();
    this.currentRace = new Race(this.track, this.bus, this.book, this.racers);
    this.timer = COUNTDOWN_FROM;
    if (replacing) this.bus.emit('gridReset', { player: this.driver.id });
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
