import { createCar } from '../car/physics';
import type { CarState } from '../car/types';
import { framesOf, type GhostRun, lapsOf, SIM_VERSION, trailOf } from '../race/ghost/ghost';
import type { Frame } from '../race/ghost/tape';
import { followTrail, offTrail, type Trail, TRAIL_STEPS } from '../race/ghost/trail';
import { RecordBook } from '../race/records';
import { type DriverDef, rivalsOf } from '../race/roster';
import type { Track } from '../track/types';
import { EventBus } from './events';
import { FREE_TRICKS, Heat, type HeatSetup } from './heat';
import { STEP } from './loop';

/** The race a run was driven in, but for the driving. Null if there is no such driver. `track` is that of the run. */
export function setupOf({ driver: id, livery, field, manual, tricks }: Omit<GhostRun, 'frames' | 'trail' | 'gates'>, track: Track, roster: readonly DriverDef[]): HeatSetup | null {
  const driver = roster.find((d) => d.id === id);
  if (!driver) return null;
  const rivals = rivalsOf(id, roster);
  const colors = driver.liveries.find((l) => l.id === livery)?.colors ?? driver.colors;
  return {
    track,
    player: { ...driver, colors },
    rivals: field ? rivals.map((d) => ({ driver: d, profile: d.ai })) : [],
    manual,
    // By itself or not, everybody starts from the same place.
    slots: rivals.length + 1,
    tricks: tricks === null ? null : { level: FREE_TRICKS, seed: tricks, finale: false },
  };
}

const inPrivate = (setup: HeatSetup) => new Heat(setup, new EventBus(), new RecordBook(setup.track));

/** Steps between two chances for somebody else to have a go. */
const BREATH = 200;

/**
 * Drives a whole run again, and says whether everything in it came at the very step it says it did. Yields now and then, since a whole
 * field takes a while. Only makes sense for a run from this `SIM_VERSION`, and even then another make of browser can differ in the last bit of a sine.
 */
export function* driveAgain(run: GhostRun, track: Track, roster: readonly DriverDef[]): Generator<void, boolean> {
  const setup = setupOf(run, track, roster);
  if (!setup || run.sim !== SIM_VERSION) return false;
  const heat = inPrivate(setup);
  const frames = framesOf(run);
  for (let i = 0; i < frames.length; i++) {
    if (heat.race.result) return false;
    heat.update(STEP, frames[i]);
    if (i % BREATH === BREATH - 1) yield;
  }
  const { passed, result } = heat.race;
  return passed.length === run.gates.length && passed.every((at, i) => at === run.gates[i]) && (result?.outcome === 'finish') === run.finished;
}

/** `driveAgain` in one go. */
export function holds(run: GhostRun, track: Track, roster: readonly DriverDef[]): boolean {
  const again = driveAgain(run, track, roster);
  for (;;) {
    const { done, value } = again.next();
    if (done) return value;
  }
}

/** Metres that a trail may be off the line when it says a lap was over: it is that coarse. */
const LINE = 4;

/** Whether the trail of a run goes the whole way, and gets to the line when the run says it did: what there is to check where `driveAgain` is no help. */
export function trailAgrees(run: GhostRun, track: Track): boolean {
  const trail = trailOf(run);
  const car = createCar(track);
  const each = track.def.checkpoints.length + 1;
  const laps = run.gates.length / each;
  if (run.finished !== (laps === track.def.laps) || laps > track.def.laps) return false;
  return run.gates.every((at, i) => {
    followTrail(car, trail, at, run.steps, track);
    const gate = [...track.def.checkpoints, 1][i % each];
    return Math.abs(car.progress - (Math.floor(i / each) + gate) * track.length) < LINE;
  });
}

/** Metres a car driven by its tape may be from its trail before the trail has it. */
const ASTRAY = 1.5;

/**
 * Drives a ghost alongside a race, a step at a time. Its whole race is driven again out of sight, from what its driver did, and held
 * against its trail all the way; from the first time the two are apart it goes by the trail, as it does from the start if it is of another version.
 *
 * With `lapOnly` it is there for its best lap: it does that again every time the player crosses the line, by the trail, and its first lap along with theirs.
 */
export class GhostRunner {
  readonly driver: DriverDef;
  readonly car: CarState;
  private heat: Heat | null = null;
  private frames: readonly Frame[] = [];
  private trail: Trail;
  private step = 0;
  /** The step of the run at which the lap it is on ends, and which one that is, for `lapOnly`. */
  private bestLap: { from: number; to: number; index: number };
  private lapping = false;

  constructor(private run: GhostRun, private track: Track, roster: readonly DriverDef[], readonly lapOnly = false) {
    const setup = setupOf(run, track, roster)!;
    this.driver = setup.player;
    this.trail = trailOf(run);
    if (run.sim === SIM_VERSION && !lapOnly) {
      this.heat = inPrivate(setup);
      this.frames = framesOf(run);
    }
    this.car = this.heat?.player.car ?? createCar(track);
    const laps = lapsOf(run, track);
    const index = laps.indexOf(Math.min(...laps));
    const from = laps.slice(0, index).reduce((sum, l) => sum + l, 0);
    this.bestLap = { from, to: from + (laps[index] ?? 0), index };
    if (!this.heat) followTrail(this.car, this.trail, 0, run.steps, track);
  }

  /** Whether it is driving, as opposed to being drawn. */
  get driving(): boolean {
    return this.heat !== null;
  }

  /** It has got to the end of what there is of it. */
  get gone(): boolean {
    return this.step >= (this.lapOnly ? (this.lapping ? this.bestLap.to : (this.run.gates[this.track.def.checkpoints.length] ?? this.run.steps)) : this.run.steps);
  }

  get braking(): boolean {
    return (this.frames[this.step - 1]?.brake ?? 0) > 0.05;
  }

  update(): void {
    if (this.gone) return;
    const { heat, run, track } = this;
    this.step++;
    if (heat) {
      heat.update(STEP, this.frames[this.step - 1]);
      if (this.step % TRAIL_STEPS === 0 && offTrail(heat.player.car, this.trail[this.step / TRAIL_STEPS]) > ASTRAY) this.heat = null;
    }
    if (!this.heat) followTrail(this.car, this.trail, this.step, run.steps, track);
  }

  /** The player has crossed the line. */
  startLap(): void {
    if (!this.lapOnly) return;
    this.lapping = true;
    this.step = this.bestLap.from;
  }

  /**
   * Steps between the player and the ghost at the `index`th gate of the race, positive if the player was later. `passed` is when the player got to each up to
   * then. Null if the ghost never got there.
   */
  split(passed: readonly number[], index: number): number | null {
    const { gates } = this.run;
    const each = this.track.def.checkpoints.length + 1;
    const lap = Math.floor(index / each);
    if (!this.lapOnly || lap === 0) return gates[index] === undefined ? null : passed[index] - gates[index];
    const its = this.bestLap.index * each + (index % each);
    return passed[index] - passed[lap * each - 1] - (gates[its] - this.bestLap.from);
  }
}
