import type { CarInput, CarState } from '../car/types';
import { GhostBook, type GhostEntry } from '../race/ghost/book';
import { fromCode, type GhostRun, makeRun, type RunMarks, SIM_VERSION, toCode } from '../race/ghost/ghost';
import { fetchStaff, STAFFED, type StaffGhosts } from '../race/ghost/staff';
import { TRAIL_STEPS, type TrailPoint, trailPoint } from '../race/ghost/trail';
import { type KeyValueStore, layoutOf } from '../race/records';
import type { DriverDef, LiveryId } from '../race/roster';
import type { Track, VariantId, VenueDef } from '../track/types';
import { trackId, trackOf, variantsOf } from '../track/variants';
import type { EventBus } from './events';
import { driveAgain, GhostRunner, trailAgrees } from './ghost-runner';
import type { Heat } from './heat';
import { insist } from './insist';
import { Replay } from './replay';

/** `staff` and `ace` come with the game, the second once the first has been beaten; `race` and `lap` are the player's own bests, `shared` somebody else's. */
export type GhostKind = 'staff' | 'ace' | 'race' | 'lap' | 'shared';

/** A ghost there is to race against. */
export interface GhostChoice extends RunMarks {
  /** Tells it from the others at this track. */
  key: string;
  kind: GhostKind;
  /** Id. */
  driver: string;
  /** Steps, for the race, or for the lap if that is what it is there for. Null for a race that was not finished. */
  steps: number | null;
  /** From another version of the game: it goes by its trail. */
  old: boolean;
  /** In the book, but for the staff's. */
  id: number | null;
}

/** The ghost out on the road. */
export interface GhostView {
  readonly kind: GhostKind;
  readonly driver: DriverDef;
  readonly car: Readonly<CarState>;
  readonly braking: boolean;
}

/** Why a code is no good: it is damaged or no code at all; it is for a track, a layout or a driver there is not; or it does not do what it says. */
export type ImportProblem = 'corrupt' | 'track' | 'layout' | 'driver' | 'false' | 'full';
export type Imported = { problem: ImportProblem } | { venue: VenueDef; variant: VariantId; steps: number | null; driver: DriverDef; exact: boolean };

/** How a race against a ghost went. */
export interface GhostOutcome {
  kind: GhostKind;
  /** Id. */
  driver: string;
  /** Behind the ghost; negative is ahead of it. */
  seconds: number;
  /** The staff's first has been beaten for the first time here, and there is another. */
  unlocked: boolean;
}

/** What the race under way is, as far as a ghost has to know. */
export interface RaceAbout {
  mode: 'free' | 'timeAttack' | 'tour';
  livery: LiveryId;
}

const BEATEN_KEY = 'rouge-racer:staff';

/** Puts something off until the screen has had a turn. */
const breathe = () => new Promise<void>((on) => setTimeout(on));

interface Tape {
  heat: Heat;
  about: RaceAbout;
  frames: CarInput[];
  trail: TrailPoint[];
  over: boolean;
}

/**
 * Everything about ghosts and replays that `Game` leaves to others: it writes down every race, keeps the best ones, brings the ghost
 * that has been picked, and takes the time against it. It arrives a moment after the title does, and until then there are none.
 */
export class GhostDesk {
  private book: GhostBook;
  private staff = new Map<string, StaffGhosts>();
  /** The venues whose staff are still on their way. */
  private awaited = new Set<string>();
  private staffRuns = new Map<string, GhostRun>();
  private beaten: Set<string>;
  private tape: Tape | null = null;
  private runner: GhostRunner | null = null;
  private against: GhostChoice | null = null;
  /** The key last picked by the player, `none` included; null until they have. */
  private wanted: string | null = null;
  /** What `choices` last came to, and for what. */
  private listed: { track: Track; driver: string; list: readonly GhostChoice[] } | null = null;

  constructor(
    private bus: EventBus,
    private store: KeyValueStore | null,
    private roster: readonly DriverDef[],
    private venues: readonly VenueDef[],
    staff: Readonly<Record<string, StaffGhosts>> | null = null,
  ) {
    this.book = new GhostBook(store);
    this.beaten = new Set(this.readBeaten());
    for (const [venue, ghosts] of Object.entries(staff ?? {})) this.staff.set(venue, ghosts);
    if (staff) return;
    for (const { id } of venues) {
      if (!STAFFED.includes(id)) continue;
      this.awaited.add(id);
      void insist('ghosts', () => fetchStaff(id)).then((ghosts) => {
        this.staff.set(id, ghosts);
        this.awaited.delete(id);
        this.listed = null;
      });
    }
  }

  /** Whether the staff's have arrived. */
  isReady(venue: string): boolean {
    return !this.awaited.has(venue);
  }

  /** Who there is to race against here, with this driver. The same list until something changes. */
  choices(track: Track, driver: string): readonly GhostChoice[] {
    if (this.listed?.track === track && this.listed.driver === driver) return this.listed.list;
    const list: GhostChoice[] = [];
    const codes = this.staff.get(this.venueOf(track)?.venue.id ?? '')?.[track.def.id];
    codes?.forEach((_, i) => {
      const run = this.staffRun(track, i);
      if (!run || (i === 1 && !this.beaten.has(track.def.id))) return;
      list.push({ key: i ? 'ace' : 'staff', kind: i ? 'ace' : 'staff', driver: run.driver, steps: run.steps, manual: run.manual, helped: run.helped, old: run.sim !== SIM_VERSION, id: null });
    });
    const here = this.book.at(track);
    const own = here.filter((e) => !e.shared && e.driver === driver).sort((a, b) => Number(b.helped) - Number(a.helped));
    const line = (e: GhostEntry, kind: GhostKind, steps: number | null): GhostChoice => ({
      key: e.shared ? `shared ${e.id}` : `${kind}${e.helped ? ' helped' : ''}`,
      kind, driver: e.driver, steps, manual: e.manual, helped: e.helped, old: e.sim !== SIM_VERSION, id: e.id,
    });
    list.push(...own.filter((e) => e.bestRace).map((e) => line(e, 'race', e.race)));
    list.push(...own.filter((e) => e.bestLap).map((e) => line(e, 'lap', e.lap)));
    list.push(...here.filter((e) => e.shared).map((e) => line(e, 'shared', e.race)));
    this.listed = { track, driver, list };
    return list;
  }

  /** The one to race against next: the player's pick if it is here as well, otherwise the staff's until that is beaten, and then the player's own best. */
  choice(track: Track, driver: string): GhostChoice | null {
    const list = this.choices(track, driver);
    if (this.wanted === 'none') return null;
    const picked = list.find((c) => c.key === this.wanted);
    if (picked) return picked;
    const best = list.filter((c) => c.kind === 'race').sort((a, b) => a.steps! - b.steps!)[0];
    return (this.beaten.has(track.def.id) && best) || list[0] || null;
  }

  /** From now on this one, or with `none` nobody. */
  choose(key: string): void {
    this.wanted = key;
  }

  get view(): GhostView | null {
    const { runner, against } = this;
    return runner && against && !runner.gone ? { kind: against.kind, driver: runner.driver, car: runner.car, braking: runner.braking } : null;
  }

  /** A new grid is there: its ghost lines up, if there is to be one. */
  lineUp(track: Track, driver: string, wanted: boolean): void {
    this.runner = null;
    this.against = wanted ? this.choice(track, driver) : null;
    const run = this.against && this.runOf(this.against, track);
    if (!run || !this.against) return;
    this.runner = new GhostRunner(run, track, this.roster, this.against.kind === 'lap');
    if (this.against.id !== null) this.book.touch(this.against.id);
    const { kind, steps } = this.against;
    this.bus.emit('ghostReady', { kind, driver: run.driver, seconds: steps === null ? null : steps / 60 });
  }

  /** The cars are off. */
  begin(heat: Heat, about: RaceAbout): void {
    this.tape = { heat, about, frames: [], trail: [trailPoint(heat.player.car, heat.setup.track)], over: false };
  }

  /** After every step of the race. */
  step(): void {
    const { tape, runner } = this;
    if (!tape || tape.over) return;
    const { heat, frames, trail } = tape;
    const { player, race, setup } = heat;
    frames.push(player.input);
    if (frames.length % TRAIL_STEPS === 0) trail.push(trailPoint(player.car, setup.track));
    if (!runner) return;
    runner.update();
    const index = race.passed.length - 1;
    if (race.passed[index] !== frames.length) return;
    const each = setup.track.def.checkpoints.length + 1;
    const steps = runner.split(race.passed, index);
    if (steps !== null) this.bus.emit('split', { seconds: steps / 60, gate: index % each, final: race.state.finished });
    if (index % each === each - 1 && !race.state.finished) runner.startLap();
  }

  /** The race is over. Returns how it went against the ghost, if there was one for the whole of it. */
  finish(): GhostOutcome | null {
    const { tape, runner, against } = this;
    if (!tape || tape.over) return null;
    tape.over = true;
    const { heat, about, frames, trail } = tape;
    const { track } = heat.setup;
    if (frames.length % TRAIL_STEPS) trail.push(trailPoint(heat.player.car, track));
    this.runner = null;
    if (about.mode === 'tour') return null;
    let outcome: GhostOutcome | null = null;
    const finished = heat.race.result?.outcome === 'finish';
    if (runner && against && against.kind !== 'lap' && against.steps !== null && finished) {
      const seconds = (frames.length - against.steps) / 60;
      const unlocked = against.kind === 'staff' && seconds < 0 && !this.beaten.has(track.def.id);
      if (unlocked) this.beat(track.def.id);
      outcome = { kind: against.kind, driver: against.driver, seconds, unlocked };
    }
    // Packing one takes a moment that nobody should notice, and most races are nobody's best.
    if (heat.race.passed.length > track.def.checkpoints.length) this.keep(tape);
    return outcome;
  }

  private keep(tape: Tape): void {
    this.book.add(this.runFrom(tape), tape.heat.setup.track);
    this.listed = null;
  }

  private runFrom({ heat, about, frames, trail }: Tape): GhostRun {
    const { setup, race } = heat;
    const { track, manual, rivals, tricks } = setup;
    return makeRun(
      { driver: setup.player.id, livery: about.livery, manual, helped: race.helped, field: rivals.length > 0, tricks: tricks?.seed ?? null, finished: race.state.finished, gates: race.passed },
      track, frames, trail,
    );
  }

  /** Whether this race can be watched again. */
  canReplay(heat: Heat): boolean {
    return this.tape?.heat === heat && this.tape.over;
  }

  /** The race that has just ended, from GO. */
  replay(): Replay | null {
    return this.tape && new Replay(this.tape.heat.setup, this.tape.frames, this.bus);
  }

  /** Text for somebody else to race against. */
  codeOf(choice: GhostChoice, track: Track): string | null {
    const run = this.runOf(choice, track);
    return run && toCode(run);
  }

  /** Takes in what `codeOf` gave somebody, once it has been driven again and does what it says. */
  async take(code: string): Promise<Imported> {
    const run = fromCode(code);
    if (!run) return { problem: 'corrupt' };
    const place = this.placeOf(run.track);
    if (!place) return { problem: 'track' };
    if (run.layout !== layoutOf(place.track)) return { problem: 'layout' };
    const driver = this.roster.find((d) => d.id === run.driver);
    if (!driver) return { problem: 'driver' };
    if (!trailAgrees(run, place.track)) return { problem: 'false' };
    const again = driveAgain(run, place.track, this.roster);
    let turn = again.next();
    while (!turn.done) {
      await breathe();
      turn = again.next();
    }
    const entry = this.book.addShared(run, place.track);
    this.listed = null;
    if (!entry) return { problem: 'full' };
    this.wanted = `shared ${entry.id}`;
    return { venue: place.venue, variant: place.variant, steps: entry.race, driver, exact: turn.value };
  }

  /** Throws out one of those that others sent. */
  discard(choice: GhostChoice): void {
    if (choice.kind === 'shared' && choice.id !== null) this.book.drop(choice.id);
    this.listed = null;
  }

  /** Forgets the player's own, along with their records. */
  forget(): void {
    this.book.clear();
    this.listed = null;
  }

  private runOf(choice: GhostChoice, track: Track): GhostRun | null {
    if (choice.id === null) return this.staffRun(track, choice.kind === 'ace' ? 1 : 0);
    const run = this.book.open(choice.id);
    if (!run) this.listed = null;
    return run;
  }

  private staffRun(track: Track, i: number): GhostRun | null {
    const key = `${track.def.id} ${i}`;
    const code = this.staff.get(this.venueOf(track)?.venue.id ?? '')?.[track.def.id]?.[i];
    const run = this.staffRuns.get(key) ?? (code ? fromCode(code) : null);
    // One for a road that is no longer there is no use, whoever drove it.
    if (!run || run.layout !== layoutOf(track)) return null;
    this.staffRuns.set(key, run);
    return run;
  }

  private venueOf(track: Track) {
    return this.placeOf(track.def.id);
  }

  private placeOf(id: string): { venue: VenueDef; variant: VariantId; track: Track } | null {
    for (const venue of this.venues) {
      const variant = variantsOf(venue).find((v) => trackId(venue.id, v) === id);
      const track = variant && trackOf(venue, variant);
      if (track) return { venue, variant, track };
    }
    return null;
  }

  private readBeaten(): string[] {
    try {
      const saved = JSON.parse(this.store?.getItem(BEATEN_KEY) ?? '[]');
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  private beat(track: string): void {
    this.beaten.add(track);
    this.listed = null;
    try {
      this.store?.setItem(BEATEN_KEY, JSON.stringify([...this.beaten]));
    } catch {
      // Quota or privacy mode: it still counts for this session.
    }
  }

  /** Of a track: whether the staff's first ghost has been beaten there. */
  hasBeaten(track: Track): boolean {
    return this.beaten.has(track.def.id);
  }
}

