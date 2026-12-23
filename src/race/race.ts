import type { EventBus } from '../core/events';
import type { Track } from '../track/types';
import { type Racer, rankRacers, type Standing, standingsOf, updateLaps } from './racers';
import type { RecordBook } from './records';

/** `lowTime` fires when the clock drops below this many seconds. */
export const LOW_TIME = 10;
/** Seconds the player has to hold a new place before it is announced. */
const PLACE_SETTLE = 0.3;

export interface RaceState {
  /** Lap in progress, 1-based. Stays on the last lap once finished. */
  lap: number;
  laps: number;
  /** Seconds left on the checkpoint clock. */
  clock: number;
  /** Seconds since the race started. */
  elapsed: number;
  /** Time on the lap in progress; freezes at the final lap's time when finished. */
  lapTime: number;
  /** Completed laps, in order. */
  lapTimes: readonly number[];
  /** Best lap of this race. The all-time best is in the track records. */
  bestLap: number | null;
  /** Completed the full distance. */
  finished: boolean;
  /** The clock ran out. */
  timedOut: boolean;
}

/** What the results screen shows. */
export interface RaceResult {
  outcome: 'finish' | 'timeUp';
  /** Seconds raced; the race time when `outcome` is `finish`. */
  totalTime: number;
  lapTimes: readonly number[];
  bestLap: number | null;
  /** A lap in this race set a new all-time best lap (possible even on a time-up). */
  lapRecord: boolean;
  /** The total is a new all-time best. */
  totalRecord: boolean;
  /** Neither of those, but the best total there is without help. */
  unaidedRecord: boolean;
  /** Whether the player had any (`core/assist.ts`). */
  helped: boolean;
  /** The player's final place out of `total`, by progress on a time-up. 1 of 1 in a solo race. */
  position: number;
  total: number;
  /** The whole field, winner first, as it stood when the player's race ended. Names and colours are in the roster. */
  standings: readonly Standing[];
}

/**
 * Race rules from GO to the flag: laps, places, and the player's checkpoints and clock. Countdown and phases live in
 * `Game`.
 */
export class Race {
  readonly state: RaceState;
  result: RaceResult | null = null;
  /** Seconds that the next checkpoint awards less. A dirty trick can set it. */
  fine = 0;
  /** Set if the player has help, on any step: every time from then on is marked with it. */
  helped = false;
  /** Steps from GO to each checkpoint and each time over the line, in order. */
  readonly passed: number[] = [];
  private steps = 0;
  private lapRecord = false;
  private low = false;
  /** Lap fractions that must be crossed in order; the last is the start/finish line. */
  private gates: number[];
  /** Gates crossed since the start. Only ever goes up, so reversing cannot re-award one. */
  private crossed = 0;
  /** Seconds since GO. Unlike `state.elapsed` it runs on after the player's race, to time the remaining rivals. */
  private time = 0;
  private player: Racer;
  /** The place last announced, who was ahead then, and for how long it has been out of date. */
  private announced: { position: number; ahead: ReadonlySet<Racer>; stale: number };

  constructor(
    private track: Track,
    private bus: EventBus,
    private records: RecordBook,
    /** Player first, on the grid. The race keeps their places, laps and finishes up to date. */
    private racers: readonly Racer[],
  ) {
    this.player = racers[0];
    this.announced = { position: this.player.position, ahead: this.ahead(), stale: 0 };
    this.gates = [...track.def.checkpoints, 1];
    this.state = {
      lap: 1,
      laps: track.def.laps,
      clock: track.def.startTime,
      elapsed: 0,
      lapTime: 0,
      lapTimes: [],
      bestLap: null,
      finished: false,
      timedOut: false,
    };
  }

  /** Call after the cars have moved, and on after the player's race ends for as long as rivals are still driving. */
  update(dt: number): void {
    this.time += dt;
    if (this.result) {
      updateLaps(this.racers.slice(1), this.track, this.time);
      return;
    }
    this.steps++;
    const flagged = updateLaps(this.racers, this.track, this.time);
    this.updatePlaces(flagged, dt);

    const { car } = this.player;
    const st = this.state;
    st.elapsed += dt;
    st.clock -= dt;
    st.lapTime = st.elapsed - st.lapTimes.reduce((sum, t) => sum + t, 0);

    // Gates before the clock: reaching one on the very step time runs out saves you.
    while (!st.finished && car.progress >= this.nextGateDistance()) this.crossGate();
    if (st.finished) return;

    if (st.clock <= 0) {
      st.clock = 0;
      st.timedOut = true;
      this.announcePlace();
      this.result = this.buildResult('timeUp', false);
      this.bus.emit('timeUp', {});
    } else if (st.clock >= LOW_TIME) {
      this.low = false;
    } else if (!this.low) {
      this.low = true;
      this.bus.emit('lowTime', { remaining: st.clock });
    }
  }

  private updatePlaces(flagged: readonly Racer[], dt: number): void {
    rankRacers(this.racers).forEach((r, i) => {
      // Places behind the flag are settled, however far each car rolls on.
      if (!r.finished || flagged.includes(r)) r.position = i + 1;
    });
    for (const { id, position } of flagged) this.bus.emit('racerFinish', { id, position, time: this.time });

    if (this.player.position === this.announced.position) this.announced.stale = 0;
    else if ((this.announced.stale += dt) >= PLACE_SETTLE) this.announcePlace();
  }

  /** Whether the player has got anywhere: past the first checkpoint. */
  get underway(): boolean {
    return this.crossed > 0;
  }

  private ahead(): ReadonlySet<Racer> {
    return new Set(this.racers.filter((r) => r.position < this.player.position));
  }

  private announcePlace(): void {
    const { position } = this.player;
    const { position: previous, ahead: before } = this.announced;
    if (position === previous) return;
    const ahead = this.ahead();
    const swapped = this.racers.filter((r) => ahead.has(r) !== before.has(r));
    this.announced = { position, ahead, stale: 0 };
    const rival = swapped.length === 1 ? swapped[0].id : null;
    this.bus.emit('position', { position, previous, total: this.racers.length, rival });
  }

  private nextGateDistance(): number {
    const lap = Math.floor(this.crossed / this.gates.length);
    return (lap + this.gates[this.crossed % this.gates.length]) * this.track.length;
  }

  private crossGate(): void {
    const index = this.crossed % this.gates.length;
    this.crossed++;
    this.passed.push(this.steps);
    if (index === this.gates.length - 1) this.completeLap();
    if (this.state.finished) return;
    const bonus = this.track.def.checkpointBonus - Math.ceil(this.fine);
    this.fine = 0;
    this.state.clock += bonus;
    this.bus.emit('checkpoint', { index, bonus });
  }

  private completeLap(): void {
    const st = this.state;
    const lapTime = this.player.lapTimes[st.lap - 1];
    const standing = this.records.current.bestLap;
    const record = this.records.submitLap(lapTime, this.player.id, this.player.car.gear > 0, this.helped);
    const final = st.lap >= st.laps;
    const fastest = this.racers.every((r) => r.bestLap === null || r.bestLap >= lapTime);
    const bestLap = Math.min(st.bestLap ?? Infinity, lapTime);
    this.lapRecord ||= record;
    st.bestLap = bestLap;
    st.lapTimes = [...st.lapTimes, lapTime];
    st.finished = final;
    this.bus.emit('lap', { lap: st.lap, lapTime, best: record && standing !== null, fastest, final });

    if (final) {
      st.clock = Math.max(0, st.clock);
      const { unaided } = this.records.current;
      const totalRecord = this.records.submitTotal(st.elapsed, this.player.id, this.player.car.gear > 0, this.helped);
      this.announcePlace();
      this.result = this.buildResult('finish', totalRecord, !totalRecord && this.records.current.unaided !== unaided);
      const { position, total } = this.result;
      this.bus.emit('raceFinish', { totalTime: st.elapsed, bestLap, record: totalRecord, position, total });
    } else {
      st.lapTime = 0;
      st.lap++;
    }
  }

  private buildResult(outcome: RaceResult['outcome'], totalRecord: boolean, unaidedRecord = false): RaceResult {
    const { elapsed, lapTimes, bestLap } = this.state;
    return {
      outcome,
      totalTime: elapsed,
      lapTimes,
      bestLap,
      lapRecord: this.lapRecord,
      totalRecord,
      unaidedRecord,
      helped: this.helped,
      position: this.player.position,
      total: this.racers.length,
      standings: standingsOf(this.racers, this.track),
    };
  }
}
