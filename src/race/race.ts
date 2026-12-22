import type { CarState } from '../car/types';
import type { EventBus } from '../core/events';
import type { Track } from '../track/types';
import type { RecordBook } from './records';

/** `lowTime` fires when the clock drops below this many seconds. */
export const LOW_TIME = 10;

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
}

/** Race rules from GO to the flag: laps, checkpoints and the clock. Countdown and phases live in `Game`. */
export class Race {
  readonly state: RaceState;
  result: RaceResult | null = null;
  private lapStart = 0;
  private lapRecord = false;
  private low = false;
  /** Lap fractions that must be crossed in order; the last is the start/finish line. */
  private gates: number[];
  /** Gates crossed since the start. Only ever goes up, so reversing cannot re-award one. */
  private crossed = 0;

  constructor(
    private track: Track,
    private bus: EventBus,
    private records: RecordBook,
  ) {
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

  update(dt: number, car: CarState): void {
    if (this.result) return;
    const st = this.state;
    st.elapsed += dt;
    st.clock -= dt;
    st.lapTime = st.elapsed - this.lapStart;

    // Gates before the clock: reaching one on the very step time runs out saves you.
    while (!st.finished && car.progress >= this.nextGateDistance()) this.crossGate();
    if (st.finished) return;

    if (st.clock <= 0) {
      st.clock = 0;
      st.timedOut = true;
      this.result = this.buildResult('timeUp', false);
      this.bus.emit('timeUp', {});
    } else if (st.clock >= LOW_TIME) {
      this.low = false;
    } else if (!this.low) {
      this.low = true;
      this.bus.emit('lowTime', { remaining: st.clock });
    }
  }

  private nextGateDistance(): number {
    const lap = Math.floor(this.crossed / this.gates.length);
    return (lap + this.gates[this.crossed % this.gates.length]) * this.track.length;
  }

  private crossGate(): void {
    const index = this.crossed % this.gates.length;
    this.crossed++;
    if (index === this.gates.length - 1) this.completeLap();
    if (this.state.finished) return;
    const bonus = this.track.def.checkpointBonus;
    this.state.clock += bonus;
    this.bus.emit('checkpoint', { index, bonus });
  }

  private completeLap(): void {
    const st = this.state;
    const lapTime = st.elapsed - this.lapStart;
    const standing = this.records.current.bestLap;
    const record = this.records.submitLap(lapTime);
    const final = st.lap >= st.laps;
    const bestLap = Math.min(st.bestLap ?? Infinity, lapTime);
    this.lapRecord ||= record;
    st.bestLap = bestLap;
    st.lapTimes = [...st.lapTimes, lapTime];
    st.finished = final;
    this.bus.emit('lap', { lap: st.lap, lapTime, best: record && standing !== null, final });

    if (final) {
      st.clock = Math.max(0, st.clock);
      const totalRecord = this.records.submitTotal(st.elapsed);
      this.result = this.buildResult('finish', totalRecord);
      this.bus.emit('raceFinish', { totalTime: st.elapsed, bestLap, record: totalRecord });
    } else {
      this.lapStart = st.elapsed;
      st.lapTime = 0;
      st.lap++;
    }
  }

  private buildResult(outcome: RaceResult['outcome'], totalRecord: boolean): RaceResult {
    const { elapsed, lapTimes, bestLap } = this.state;
    return { outcome, totalTime: elapsed, lapTimes, bestLap, lapRecord: this.lapRecord, totalRecord };
  }
}
