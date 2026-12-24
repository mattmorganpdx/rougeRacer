import { createDriver } from '../ai/driver';
import { GRUDGE, tuned } from '../ai/tuning';
import type { AiProfile, Driver } from '../ai/types';
import { type BonusStage, createBonus, type Grade, STAGES, stagesReady, VideoBook, type VideoGrades } from '../bonus';
import type { stepCar } from '../car/physics';
import type { CarInput, CarState } from '../car/types';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import { DriverPick } from '../race/pick';
import type { RaceResult, RaceState } from '../race/race';
import type { Racer } from '../race/racers';
import { forgetRecords, type KeyValueStore, RecordBook, type TrackRecords } from '../race/records';
import { type DriverDef, type LiveryId, rivalsOf } from '../race/roster';
import { clockFor, comeBack, getGoing, legOf, raceSeed, recordBonus, recordStop, rivalsAt, stopResult, takeBack, tuningsFor, type TourDef, type TourDifficulty, type TourState, type TourView, useEncore, viewTour } from '../race/tour';
import { TourBook, type TourRecord } from '../race/tour-book';
import type { Gadget, Hazard } from '../race/tricks';
import { isEarned, UNLOCKS, type UnlockRule } from '../race/unlocks';
import { VenueLog, type VenueMarks } from '../race/venue-log';
import { nextVenue, VenuePick } from '../race/venue-pick';
import { featsOf, Wardrobe } from '../race/wardrobe';
import { venues as allVenues } from '../track/tracks';
import type { Track, VariantId, VenueDef } from '../track/types';
import { trackId, variantsOf, withClock, withLaps, withSong } from '../track/variants';
import type { EventBus, GameMode, GamePhase } from './events';
import type { GhostChoice, GhostDesk, GhostOutcome, GhostView } from './ghosts';
import { FREE_TRICKS, Heat, type HeatSetup, type Hire } from './heat';
import { Options, type Transmission } from './options';
import type { Replay } from './replay';
import { TrickSwitch } from './trick-switch';

const COUNTDOWN_FROM = 3;
/** Seconds between leaving the venue screen and the 3, for the driver's title card. */
export const TITLE_CARD = 0.9;
/** Space is both Showtime and Confirm, and X both Brake and Next, so results ignore the two briefly or a late press would skip them. */
const RESULTS_CONFIRM_DELAY = 1;
/** Retry and Back ignore presses this soon after a menu opens, so fumbling Pause cannot throw a race away. */
const MENU_DELAY = 0.3;
const NO_HAZARDS: readonly Hazard[] = [];
const NO_GHOSTS: readonly GhostChoice[] = [];

/**
 * Read-only view for presentation modules. Read it afresh every frame:
 * `racers`, `player`, `car` and `race` are new objects after each `gridReset`.
 */
export interface GameView {
  readonly phase: GamePhase;
  /** `free` on the title. */
  readonly mode: GameMode;
  /** 3, 2, 1 during the countdown, 0 ("GO") for the first second of racing, otherwise null, which includes the title card. */
  readonly countdown: number | null;
  /** Every venue, in order. */
  readonly venues: readonly VenueDef[];
  /** Where the race is, in every phase. */
  readonly venue: VenueDef;
  readonly variant: VariantId;
  /** Of that venue and variant. Another object after `venueSelected`. */
  readonly track: Track;
  /** False while what it takes to show `track`, or to play the bonus stage that comes next, is still on its way. Nothing goes on to either until then. */
  readonly ready: boolean;
  /** Everyone there is, in the order to show them, whether they can be picked yet or not. For who is in the race, see `racers`. */
  readonly roster: readonly DriverDef[];
  /** Whether this driver can be picked. */
  isDriverUnlocked(id: string): boolean;
  /** The player's pick, or whoever the tour is being driven as, in the colours of `livery`. The same as `player.driver`, in every phase. */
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
  /** All-time bests for `track`, already including `lastResult` if that was here. Time Attack has its own; the tour shares those of Free Race. */
  readonly records: Readonly<TrackRecords>;
  /** What the player has done on every track in Free Race, already including `lastResult`. Another object after a change. */
  readonly venueLog: VenueMarks;
  /**
   * The tour under way, already including `lastResult` if that was part of it. Also there on the title and in Free Race,
   * for as long as there is one to go back to. One that is over stays for its closing screen. Another object after a change.
   */
  readonly tour: TourView | null;
  /** Tours seen through to the end, oldest first. Another list after a change. */
  readonly tourHistory: readonly TourRecord[];
  /** For the next tour, picked on the select screen. The one under way has its own. */
  readonly difficulty: TourDifficulty;
  /** The stage being played, also while that is paused and behind its grade; otherwise null. */
  readonly bonus: BonusStage | null;
  /** The best grade in each Music Video seen to its end, which can be played again from the title. Another object after a change. */
  readonly videos: VideoGrades;
  /** Whether Retry does anything. */
  readonly canRetry: boolean;
  /** Whether that takes an encore, as it does on tour from the first checkpoint on. So does leaving a paused race, once it is gone on with. */
  readonly retryCosts: boolean;
  /** Whether Next does: past a bonus stage that is paused. */
  readonly canSkip: boolean;
  /** The dirty tricks on the road right now. Empty without tricks and outside a race. */
  readonly hazards: readonly Readonly<Hazard>[];
  /** Whether Free Race has them. */
  readonly tricksOn: boolean;
  /** Whole seconds that the player's next checkpoint is going to award less on account of one of them. */
  readonly fine: number;
  /** The player's own trick, or answer to one: `CarInput.trick` sets it off. Null for a driver who has none, and in a race without tricks. */
  readonly gadget: Gadget | null;
  /** The ghosts there are to race against here, with this driver. Empty until they have arrived. Another list after a change. */
  readonly ghosts: readonly GhostChoice[];
  /** The one for the next race of Time Attack; null for none. */
  readonly ghostPick: GhostChoice | null;
  /** The ghost out on the road; null without one, and once it has got to the end. */
  readonly ghost: GhostView | null;
  /** How `lastResult` was against a ghost, if there was one. */
  readonly lastGhost: GhostOutcome | null;
  /** Whether the race that has just ended can be watched. */
  readonly canReplay: boolean;
  /** 0..1, how far the replay has got; null without one. During one the cars, the race and the tricks above are those of the replay. */
  readonly replayed: number | null;
}

export interface GameOptions {
  /** Where there is to race. Default everywhere. */
  venues?: readonly VenueDef[];
  /** Id of the track to be on until another is selected. One remembered in `store` comes first. Default the first venue's standard one. */
  track?: string;
  /** Everyone there is. The player and eight of the others race (`rivalsOf`), lined up by `DriverDef.grid` with the player last; one alone is a solo race. */
  roster: readonly DriverDef[];
  /** Id of the player's driver until another is selected. A pick remembered in `store` comes first. Default the first of the roster. */
  pick?: string;
  bus: EventBus;
  /** Of which only the gearbox is read. Default those in `store`. */
  options?: Options;
  /** Without `options`: until it is toggled. One remembered in `store` comes first. Default automatic. */
  transmission?: Transmission;
  /** Default the Glamour Prix. */
  tour?: TourDef;
  unlocks?: readonly UnlockRule[];
  /** Keeps the records, the last driver and venue, the liveries, the tour under way and the options. */
  store?: KeyValueStore | null;
  /** Whether everything needed to show a track is there. Default always. */
  isReady?: (track: Track) => boolean;
  /** Physics step; replaceable in tests. */
  step?: typeof stepCar;
}

/**
 * The phase machine, with pause. Free Race: title → select → venue → countdown → racing → results → select, venue or title,
 * and Time Attack the same way. From the results there is also → replay → results.
 * A tour: title → select → tour → countdown → racing → results → tour, by way of `bonus` between legs, or title → tour.
 * A bonus stage again: title → bonus → title.
 */
export class Game implements GameView {
  readonly venues: readonly VenueDef[];
  readonly roster: readonly DriverDef[];
  phase: GamePhase = 'title';
  mode: GameMode = 'free';
  tour: TourView | null = null;
  difficulty: TourDifficulty = 'headliner';
  bonus: BonusStage | null = null;
  lastResult: RaceResult | null = null;
  lastGhost: GhostOutcome | null = null;
  private heat!: Heat;
  /** Null until it has arrived: see `attachGhosts`. */
  private desk: GhostDesk | null = null;
  private playback: Replay | null = null;
  private times!: RecordBook;
  private store: KeyValueStore | null;
  /** Where Free Race was left. */
  private free: VenuePick;
  private place: VenuePick;
  /** `place`'s, for as many laps as the stop is. */
  private here: Track;
  private pick: DriverPick;
  private wardrobe: Wardrobe;
  private log: VenueLog;
  private tourDef: TourDef;
  private book: TourBook;
  private videoBook: VideoBook;
  private unlocks: readonly UnlockRule[];
  /** In the tour rather than looking at who to take on one: `mode` is `tour` for both. */
  private touring = false;
  private trickSwitch: TrickSwitch;
  /** Races started, for the luck in the tricks of Free Race. */
  private starts = 0;
  /** The locked livery being tried on, if any. */
  private trying: LiveryId | null = null;
  private options: Options;
  /** Of every rival there has been on this track. */
  private drivers = new Map<string, Driver>();
  private bus: EventBus;
  private isReady: (track: Track) => boolean;
  private step: typeof stepCar | undefined;
  /** Seconds until GO; runs on below zero while GO is showing, and starts above `COUNTDOWN_FROM` for the title card. */
  private timer = COUNTDOWN_FROM;
  /** Seconds since the last change of phase. */
  private phaseTime = 0;
  private resumeTo: GamePhase = 'racing';

  constructor({ venues = allVenues, track, roster, pick, options, transmission, bus, tour = GLAMOUR_PRIX, unlocks = UNLOCKS, store = null, isReady = () => true, step }: GameOptions) {
    this.venues = venues;
    this.roster = roster;
    this.store = store;
    this.place = this.free = new VenuePick(venues, track, store);
    this.here = this.place.track;
    this.tourDef = tour;
    this.unlocks = unlocks;
    this.book = new TourBook(tour, roster, store);
    this.showTour(this.book.current);
    this.videoBook = new VideoBook(store);
    this.pick = new DriverPick(roster, pick, store);
    // A save from somewhere it was open to them.
    if (!this.isDriverUnlocked(this.pick.current.id)) this.pick.current = roster.find((d) => this.isDriverUnlocked(d.id)) ?? roster[0];
    this.wardrobe = new Wardrobe(roster, store);
    this.log = new VenueLog(venues.flatMap((v) => variantsOf(v).map((variant) => trackId(v.id, variant))), store);
    this.options = options ?? new Options(store, transmission && { transmission }, bus);
    this.trickSwitch = new TrickSwitch(store);
    this.bus = bus;
    this.isReady = isReady;
    this.step = step;
    this.moveIn(this.here);
    this.resetRace();
  }

  get venue(): VenueDef {
    return this.place.venue;
  }

  get variant(): VariantId {
    return this.place.variant;
  }

  get track(): Track {
    return this.here;
  }

  get ready(): boolean {
    if (this.mode === 'timeAttack' && !this.desk?.isReady(this.venue.id)) return false;
    return this.isReady(this.track) && !(this.touring && this.awaitsStage(this.tour));
  }

  /** From here on races are written down, and there are ghosts. */
  attachGhosts(desk: GhostDesk): void {
    this.desk = desk;
    // It may have had some to sort out.
    this.times.load();
  }

  private awaitsStage(tour: TourView | null): boolean {
    return tour?.next?.kind === 'bonus' && !stagesReady();
  }

  /** As in the roster. */
  private get who(): DriverDef {
    return (this.touring && this.roster.find((d) => d.id === this.tour?.state.driver)) || this.pick.current;
  }

  get driver(): DriverDef {
    return this.wardrobe.dress(this.who, this.livery);
  }

  get livery(): LiveryId {
    return this.trying ?? this.wardrobe.worn(this.who);
  }

  isUnlocked(livery: LiveryId): boolean {
    return this.wardrobe.isUnlocked(this.who, livery);
  }

  isDriverUnlocked(id: string): boolean {
    return isEarned('driver', id, this.book.feats, this.unlocks);
  }

  get transmission(): Transmission {
    return this.options.transmission;
  }

  /** The race that is on show. */
  private get shown(): Heat {
    return this.playback?.heat ?? this.heat;
  }

  get racers(): readonly Racer[] {
    return this.shown.racers;
  }

  get player(): Racer {
    return this.racers[0];
  }

  get car(): CarState {
    return this.player.car;
  }

  get race(): RaceState {
    return this.shown.race.state;
  }

  get records(): Readonly<TrackRecords> {
    return this.times.current;
  }

  get venueLog(): VenueMarks {
    return this.log.marks;
  }

  get tourHistory(): readonly TourRecord[] {
    return this.book.history;
  }

  get hazards(): readonly Readonly<Hazard>[] {
    return this.shown.tricks?.hazards ?? NO_HAZARDS;
  }

  get videos(): VideoGrades {
    return this.videoBook.grades;
  }

  get gadget(): Gadget | null {
    return this.shown.tricks?.gadget ?? null;
  }

  get fine(): number {
    return Math.ceil(this.shown.race.fine);
  }

  get ghosts(): readonly GhostChoice[] {
    return this.desk?.choices(this.track, this.who.id) ?? NO_GHOSTS;
  }

  get ghostPick(): GhostChoice | null {
    return this.desk?.choice(this.track, this.who.id) ?? null;
  }

  get ghost(): GhostView | null {
    return this.desk?.view ?? null;
  }

  get canReplay(): boolean {
    return this.phase === 'results' && this.desk?.canReplay(this.heat) === true;
  }

  get replayed(): number | null {
    return this.playback?.progress ?? null;
  }

  get tricksOn(): boolean {
    return this.trickSwitch.on;
  }

  get countdown(): number | null {
    const phase = this.phase === 'paused' ? this.resumeTo : this.phase;
    if (phase === 'countdown') return this.timer > COUNTDOWN_FROM ? null : Math.ceil(this.timer);
    return phase === 'racing' && this.timer > -1 ? 0 : null;
  }

  /** Go to the select screen: from the title, for Free Race or a new tour, or in Free Race from the results and back from the venue screen. */
  openSelect(mode: GameMode = 'free'): void {
    if (this.touring || (this.phase !== 'title' && this.phase !== 'results' && this.phase !== 'venue')) return;
    const alone = this.phase === 'title' && mode === 'timeAttack';
    if (this.phase === 'title') this.setMode(mode);
    if (this.phase === 'results' || alone) this.resetRace();
    this.setPhase('select');
  }

  /**
   * Make this driver the player and put them on a new grid, on the select screen only. Remembered from now on, through
   * retries and across visits. Ignores an id that is not in the roster, is still locked or is the pick already.
   */
  selectDriver(id: string): void {
    if (this.phase !== 'select' || !this.isDriverUnlocked(id) || !this.pick.choose(id)) return;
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
    if (!locked) this.wardrobe.wear(this.who, livery);
    this.resetRace(locked ? livery : null);
    this.bus.emit('liverySelected', { driver: this.driver.id, livery, locked });
  }

  /** Go on to the venue screen, from the select screen. */
  openVenue(): void {
    if (this.phase === 'select' && this.mode !== 'tour') this.setPhase('venue');
  }

  /** From the results of Free Race to the venue screen, with the pick moved on to the next venue. If there is only one, it stays. */
  openNextVenue(): void {
    if (this.phase !== 'results' || this.touring) return;
    const moved = this.place.choose(...nextVenue(this.venues, this, 1));
    if (moved) this.moveIn(this.place.track);
    this.resetRace();
    this.setPhase('venue');
    if (moved) this.announceVenue();
  }

  /**
   * Move the race to this venue and variant, on the venue screen only. Remembered like the driver. Ignores one there is
   * not, a variant the venue does not have, and the pick already made.
   */
  selectVenue(id: string, variant: VariantId = 'standard'): void {
    if (this.phase !== 'venue' || !this.place.choose(id, variant)) return;
    this.moveIn(this.place.track);
    this.resetRace();
    this.announceVenue();
  }

  private announceVenue(): void {
    this.bus.emit('venueSelected', { venue: this.venue.id, variant: this.variant, track: this.track });
  }

  /** Automatic to manual or back, on the select screen only. Remembered like the driver. */
  toggleTransmission(): void {
    if (this.phase === 'select') this.options.cycle('transmission');
  }

  /** Dirty tricks in Free Race or not, on the venue screen only. Remembered like the driver. */
  toggleTricks(): void {
    if (this.phase === 'venue' && this.mode === 'free') this.trickSwitch.toggle();
  }

  /** Watch the race that has just ended, from the results. */
  watchReplay(): void {
    if (!this.canReplay || this.phaseTime < MENU_DELAY) return;
    this.playback = this.desk!.replay();
    this.announceGrid();
    this.setPhase('replay');
  }

  /** Back to the results. */
  endReplay(): void {
    if (this.phase !== 'replay') return;
    this.playback = null;
    this.announceGrid();
    this.setPhase('results');
  }

  /** Further into a replay. */
  skipReplay(seconds: number): void {
    if (this.phase === 'replay') this.playback?.skip(seconds);
  }

  /** Forgets every best lap and best race, everywhere, and the ghosts of them. What has been finished, won and earned stays. */
  forgetRecords(): void {
    forgetRecords(this.venues.flatMap((v) => variantsOf(v).map((variant) => trackId(v.id, variant))), this.store);
    this.times.clear();
    this.desk?.forget();
  }

  /** The next difficulty for a new tour, round the end, on the select screen only. */
  cycleDifficulty(): void {
    if (this.phase !== 'select' || this.mode !== 'tour') return;
    const all = Object.keys(this.tourDef.difficulties) as TourDifficulty[];
    this.difficulty = all[(all.indexOf(this.difficulty) + 1) % all.length];
  }

  /** Go on tour, from the select screen or straight from the title, in place of the one under way if there is one. Ignores a driver who is not in the roster or still locked. */
  startTour(driver: string, difficulty: TourDifficulty): void {
    if (this.touring || (this.phase !== 'select' && this.phase !== 'title')) return;
    if (!this.roster.some((d) => d.id === driver) || !this.isDriverUnlocked(driver)) return;
    this.joinTour(this.book.begin(driver, difficulty), false);
  }

  /** Go on with the tour under way, from the title: on to whatever comes next in it. */
  resumeTour(): void {
    if (this.phase === 'title' && this.book.current && !this.awaitsStage(this.tour)) this.joinTour(this.book.current, true);
  }

  /** From the hub to the grid of the next stop, once it is `ready`. */
  nextStop(): void {
    if (this.phase === 'tour' && this.tour?.next?.kind === 'stop' && this.ready) this.lineUp(true);
  }

  /** From the results of a stop to whatever comes next: a bonus stage, the hub or the closing screen. */
  openHub(): void {
    if (this.phase === 'results' && this.touring && !this.awaitsStage(this.tour)) this.goOn();
  }

  /** Give up the tour and forget about it, from the hub. */
  abandonTour(): void {
    if (this.phase !== 'tour' || !this.tour?.next) return;
    this.book.close(null);
    this.quit();
  }

  private joinTour(state: TourState, resumed: boolean): void {
    this.setMode('tour');
    this.touring = true;
    this.trying = null;
    const back = comeBack(this.tourDef, state);
    this.saveTour(back.state);
    this.bus.emit('tourStarted', { driver: state.driver, difficulty: state.difficulty, resumed });
    if (back.paid) this.bus.emit('encoreUsed', { left: back.state.encores });
    this.goOn();
  }

  private showTour(state: TourState | null): void {
    this.tour = state && viewTour(this.tourDef, state, this.roster);
  }

  /** What is being played has got somewhere, which is remembered in case it is left in the middle. */
  private keepGoing(): void {
    const { state } = this.tour!;
    if (!state.underway) this.saveTour(getGoing(state));
  }

  private saveTour(state: TourState): void {
    this.book.save(state);
    this.showTour(state);
  }

  /** To whatever comes next in the tour. */
  private goOn(): void {
    const { next, def, state } = this.tour!;
    if (next?.kind === 'bonus') return this.startBonus(next.stage);
    if (!next) return this.closeTour();
    const { stop, index } = next;
    this.place = new VenuePick(this.venues, trackId(stop.venue, stop.variant));
    const moved = this.moveIn(withClock(withSong(withLaps(this.place.track, stop.laps), stop.song), clockFor(def, state.difficulty, this.who)));
    this.resetRace();
    this.setPhase('tour');
    if (moved) this.announceVenue();
    this.bus.emit('stopAnnounced', { stop: index, rival: this.tour!.rival });
  }

  /** Play a Music Video once more, from the title. Nothing but its best grade comes of it. Ignores one that has not been seen on tour. */
  playVideo(id: string): void {
    if (this.phase === 'title' && this.videos[id] && id in STAGES && stagesReady()) this.startBonus(id);
  }

  private startBonus(id: string): void {
    this.bonus = createBonus(id, this.driver, this.bus, this.touring && this.tour!.state.underway);
    this.setPhase('bonus');
    this.bus.emit('bonusStart', { stage: id, again: id in this.videos });
  }

  /** What is being heard of a bonus stage's song, in seconds from its start: the stage keeps in step with it. Without this it keeps its own time. */
  hearSong(seconds: number): void {
    if (this.phase === 'bonus') this.bonus?.follow(seconds);
  }

  private gradeBonus(): void {
    const result = this.bonus!.result!;
    const grade = result.grade as Grade;
    if (this.touring) this.saveTour(recordBonus(this.tour!.state, result));
    const best = this.videoBook.add(result.stage, grade);
    this.phaseTime = 0;
    this.bus.emit('bonusGraded', { ...result, grade, best });
  }

  /** On with the tour, or back to the title. */
  private leaveBonus(): void {
    if (!this.touring) return this.quit();
    this.bonus = null;
    this.goOn();
  }

  private closeTour(): void {
    const { state, outcome } = this.tour!;
    const { driver, difficulty } = state;
    const { place, bandPlace, cut } = outcome!;
    const locked = this.roster.filter((d) => !this.isDriverUnlocked(d.id));
    this.book.close(cut ? null : { driver, difficulty, place });
    this.resetRace();
    this.setPhase('tour');
    this.bus.emit('tourFinished', { place, bandPlace, cut });
    if (cut) return;
    for (const { id } of this.wardrobe.award(this.who, place === 1 ? ['tourFinish', 'tourWin'] : ['tourFinish'])) this.bus.emit('unlock', { driver, livery: id });
    for (const { id } of locked) if (this.isDriverUnlocked(id)) this.bus.emit('driverUnlocked', { id });
  }

  /** Back to where Free Race was left. Returns whether that is somewhere else. */
  private leaveTour(): boolean {
    this.touring = false;
    this.place = this.free;
    this.showTour(this.book.current);
    return this.moveIn(this.place.track);
  }

  /** Start a race with the current driver and venue, once it is `ready`: from the venue screen or the tour hub, or in Free Race again from results or pause. Bots start straight from the title. */
  start(): void {
    if (this.bonus) return;
    if (this.touring) this.nextStop();
    else if (this.phase !== 'countdown' && this.phase !== 'racing' && this.ready) this.lineUp(this.phase === 'venue');
  }

  /** To the countdown, with or without the driver's title card in front of it. */
  private lineUp(card: boolean): void {
    this.starts++;
    this.resetRace();
    this.desk?.lineUp(this.track, this.who.id, this.mode === 'timeAttack');
    if (card) this.timer += TITLE_CARD;
    this.setPhase('countdown');
    if (!card) this.bus.emit('countdown', { n: COUNTDOWN_FROM });
  }

  /**
   * Whether there is another go to be had at this race, from results or pause. On tour it takes an encore (`retryCosts`), and only the
   * clock running out can be taken back. A bonus stage can start over while it is paused, and after the grade if it is not for a tour.
   */
  get canRetry(): boolean {
    // Once it has been counted there is no having it back.
    if (this.bonus) return this.phase === 'paused' || (this.bonus.result !== null && !this.touring);
    if (this.phase !== 'results' && this.phase !== 'paused') return false;
    if (!this.touring) return true;
    if (this.phase === 'paused') return !this.retryCosts || this.tour!.state.encores > 0;
    return this.tour!.state.encores > 0 && this.lastResult?.outcome === 'timeUp';
  }

  get retryCosts(): boolean {
    return this.touring && !this.bonus && (this.phase === 'results' || (this.phase === 'paused' && this.tour!.state.underway === true));
  }

  /** The Retry button: another go, if there is one to be had. */
  retry(): void {
    if (!this.canRetry || !this.ready || this.phaseTime < MENU_DELAY) return;
    if (this.bonus) return this.startBonus(this.bonus.id);
    if (this.retryCosts) {
      const { state } = this.tour!;
      this.saveTour(useEncore(this.phase === 'results' ? takeBack(state) : state));
      this.bus.emit('encoreUsed', { left: this.tour!.state.encores });
    }
    this.lineUp(false);
  }

  /** On the results, once a press can be meant for them. */
  get settled(): boolean {
    return this.phase === 'results' && this.phaseTime >= RESULTS_CONFIRM_DELAY;
  }

  /** The Next button: on to the next venue, from the results of Free Race, or past a bonus stage of the tour that is paused, for nothing. */
  next(): void {
    if (this.canSkip && this.phaseTime >= MENU_DELAY) {
      this.saveTour(recordBonus(this.tour!.state, { stage: this.bonus!.id, points: 0, encores: 0, grade: null }));
      this.leaveBonus();
    }
    if (this.settled) this.openNextVenue();
  }

  /** Whether Next goes past the bonus stage. */
  get canSkip(): boolean {
    return this.phase === 'paused' && this.bonus !== null && this.touring;
  }

  /** The Back button: one screen back, or out of a paused race. */
  back(): void {
    if (this.phaseTime < MENU_DELAY) return;
    if (this.phase === 'venue') this.openSelect();
    else if (this.phase === 'replay') this.endReplay();
    else this.quit();
  }

  /** Back to the title from any menu, or abandon a paused race. A tour can be gone on with from there, from the stop it had got to. */
  quit(): void {
    if (this.phase === 'title' || this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'replay' || (this.phase === 'bonus' && !this.bonus!.result)) return;
    const moved = this.touring && this.leaveTour();
    this.bonus = null;
    this.setMode('free');
    this.resetRace();
    this.setPhase('title');
    if (moved) this.announceVenue();
  }

  /** The single "advance" button: title → select → venue → race, results → select. On tour, select → hub → race, results → hub, grade → hub. */
  confirm(): void {
    if (this.phase === 'title') this.openSelect();
    else if (this.phase === 'replay') this.endReplay();
    else if (this.phase === 'select') this.mode === 'tour' ? this.startTour(this.who.id, this.difficulty) : this.openVenue();
    else if (this.phase === 'venue') this.start();
    else if (this.phase === 'tour') this.tour?.next ? this.nextStop() : this.quit();
    else if (this.phase === 'bonus') {
      if (this.bonus!.result && this.phaseTime >= RESULTS_CONFIRM_DELAY) this.leaveBonus();
    } else if (this.settled) this.touring ? this.openHub() : this.openSelect();
  }

  togglePause(): void {
    if (this.phase === 'paused') this.setPhase(this.resumeTo);
    else if (this.phase === 'replay') this.endReplay();
    else this.pause();
  }

  /** Does nothing unless a race or a bonus stage is under way. */
  pause(): void {
    if (this.phase !== 'racing' && this.phase !== 'countdown' && (this.phase !== 'bonus' || this.bonus!.result)) return;
    this.resumeTo = this.phase;
    this.setPhase('paused');
  }

  /** Advance one fixed step. `helped` if the input is not all the player's own (`core/assist.ts`), which their times are then marked with. */
  update(dt: number, input: CarInput, helped = false): void {
    this.phaseTime += dt;
    const { heat } = this;
    switch (this.phase) {
      case 'countdown':
        this.updateCountdown(dt);
        break;
      case 'racing':
        this.timer -= dt;
        if (helped) heat.race.helped = true;
        heat.update(dt, input);
        this.desk?.step();
        if (this.touring && heat.race.underway) this.keepGoing();
        if (heat.race.result) {
          this.lastResult = heat.race.result;
          this.lastGhost = this.desk?.finish() ?? null;
          heat.endEffects();
          if (this.touring) this.finishStop(this.lastResult);
          else this.finishFreeRace(this.lastResult);
        }
        break;
      case 'bonus':
        this.updateBonus(dt, input);
        break;
      case 'results':
        heat.rollOn(dt);
        break;
      case 'replay':
        this.playback!.update();
        if (this.playback!.over) this.endReplay();
        break;
    }
  }

  /** Holds still until there is something to see of it. */
  private updateBonus(dt: number, input: CarInput): void {
    const stage = this.bonus!;
    if (!this.isReady(stage.track)) return;
    const over = stage.result !== null;
    stage.update(dt, input);
    if (over) return;
    if (this.touring && stage.gates[0] !== null) this.keepGoing();
    if (stage.result) this.gradeBonus();
  }

  private finishFreeRace(result: RaceResult): void {
    if (result.outcome === 'finish') this.log.add(this.track.def.id, featsOf(result));
    this.setPhase('results');
    if (this.lastGhost) this.bus.emit('ghostResult', this.lastGhost);
    this.awardLiveries(result);
  }

  private finishStop(result: RaceResult): void {
    const mine = () => this.tour!.standings.find((s) => s.id === this.who.id)!;
    const before = mine();
    this.saveTour(recordStop(this.tour!.state, stopResult(result, this.racers)));
    const after = mine();
    this.setPhase('results');
    this.awardLiveries(result);
    this.bus.emit('stopFinished', { points: after.points - before.points, standingsBefore: before.position, standingsAfter: after.position });
  }

  private updateCountdown(dt: number): void {
    const before = Math.ceil(this.timer);
    this.timer -= dt;
    if (this.timer <= 0) {
      this.bus.emit('countdown', { n: 0 });
      this.desk?.begin(this.heat, { mode: this.mode, livery: this.livery });
      this.setPhase('racing');
      this.bus.emit('raceStart', {});
    } else if (Math.ceil(this.timer) < before) {
      this.bus.emit('countdown', { n: Math.ceil(this.timer) });
    }
  }

  private awardLiveries(result: RaceResult): void {
    if (result.outcome !== 'finish') return;
    const { id } = this.driver;
    for (const livery of this.wardrobe.award(this.who, featsOf(result))) this.bus.emit('unlock', { driver: id, livery: livery.id });
  }

  /** Everything that belongs to a track, and to a stop of the tour. Returns whether the track is another one. */
  private moveIn(track: Track): boolean {
    const moved = track !== this.here;
    this.here = track;
    this.drivers.clear();
    this.keepTimes();
    return moved;
  }

  private setMode(mode: GameMode): void {
    this.mode = mode;
    this.keepTimes();
  }

  private keepTimes(): void {
    this.times = new RecordBook(this.here, this.store, this.mode === 'timeAttack');
  }

  private get stop() {
    const next = this.touring ? this.tour?.next : null;
    return next?.kind === 'stop' ? next : null;
  }

  private rivals(): DriverDef[] {
    const { stop } = this;
    if (this.mode === 'timeAttack') return [];
    return stop ? rivalsAt(stop.stop, this.who.id, this.roster) : rivalsOf(this.who.id, this.roster);
  }

  /** How they race: on tour that depends on the difficulty, the leg, and whether they are the one to beat. */
  private profileOf({ id, ai }: DriverDef): AiProfile {
    const { stop, tour } = this;
    if (!stop || !tour) return ai;
    const { def, state, rival } = tour;
    const profile = tuned(ai, tuningsFor(def, state.difficulty, legOf(def, stop.index), this.who));
    return id === rival ? { ...profile, grudge: GRUDGE } : profile;
  }

  private planTricks(): HeatSetup['tricks'] {
    const level = this.touring ? (this.stop?.stop.tricks ?? 0) : this.tricksOn && this.mode === 'free' ? FREE_TRICKS : 0;
    if (level === 0) return null;
    const seed = this.touring ? raceSeed(this.tour!.state) : this.starts;
    return { level, seed, finale: this.stop?.index === this.tourDef.legs.flatMap((leg) => leg.stops).length - 1 };
  }

  private hire: Hire = (id, ...driver) => {
    const known = this.drivers.get(id);
    known?.reset();
    const hired = known ?? createDriver(...driver);
    this.drivers.set(id, hired);
    return hired;
  };

  private resetRace(trying: LiveryId | null = null): void {
    this.trying = trying;
    const replacing = this.heat !== undefined;
    if (replacing) this.heat.endEffects();
    const setup: HeatSetup = {
      track: this.track,
      player: this.driver,
      rivals: this.rivals().map((driver) => ({ driver, profile: this.profileOf(driver) })),
      manual: this.transmission === 'manual',
      // Alone, but from where they would be with everybody there, so that one time can be held against another.
      slots: this.mode === 'timeAttack' ? rivalsOf(this.who.id, this.roster).length + 1 : undefined,
      tricks: this.planTricks(),
    };
    this.heat = new Heat(setup, this.bus, this.times, this.hire, this.step);
    this.timer = COUNTDOWN_FROM;
    if (replacing) this.announceGrid();
  }

  private announceGrid(): void {
    this.bus.emit('gridReset', { player: this.driver.id, rivals: this.racers.slice(1).map((r) => r.id) });
  }

  private setPhase(phase: GamePhase): void {
    const previous = this.phase;
    this.phase = phase;
    this.phaseTime = 0;
    this.bus.emit('phase', { phase, previous });
  }
}
