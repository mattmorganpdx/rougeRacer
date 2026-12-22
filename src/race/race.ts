import type { CarState } from '../car/types';
import type { EventBus } from '../core/events';
import type { Track } from '../track/types';

export interface RaceState {
  /** Lap in progress, 1-based. */
  lap: number;
  laps: number;
  /** Seconds left on the checkpoint clock. */
  clock: number;
  /** Seconds since the race started. */
  elapsed: number;
  lapTime: number;
  bestLap: number | null;
  finished: boolean;
}

/** Skeleton race rules: laps and a clock. Countdown, checkpoints and persistence come later. */
export class Race {
  readonly state: RaceState;
  private lapStart = 0;

  constructor(
    private track: Track,
    private bus: EventBus,
  ) {
    this.state = {
      lap: 1,
      laps: track.def.laps,
      clock: track.def.startTime,
      elapsed: 0,
      lapTime: 0,
      bestLap: null,
      finished: false,
    };
  }

  update(dt: number, car: CarState): void {
    const st = this.state;
    if (st.finished) return;
    st.elapsed += dt;
    st.clock = Math.max(0, st.clock - dt);
    st.lapTime = st.elapsed - this.lapStart;

    if (car.progress >= st.lap * this.track.length) {
      const best = st.bestLap === null || st.lapTime < st.bestLap;
      if (best) st.bestLap = st.lapTime;
      const final = st.lap >= st.laps;
      this.bus.emit('lap', { lap: st.lap, lapTime: st.lapTime, best, final });
      this.lapStart = st.elapsed;
      st.clock += this.track.def.checkpointBonus;
      if (final) {
        st.finished = true;
        this.bus.emit('raceFinish', { totalTime: st.elapsed, bestLap: st.bestLap ?? st.lapTime, record: false });
      } else {
        st.lap++;
      }
    }
  }
}
