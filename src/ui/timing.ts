import type { Racer } from '../race/racers';

/** Metres between timing points. */
const SPACING = 10;

/** What timing needs to know about a car. */
export type Timed = Pick<Racer, 'id'> & { readonly car: Pick<Racer['car'], 'progress'> };

interface Trace {
  /** Index of the first timing point ahead of the car on the grid; point `i` is at `i * SPACING` of progress. */
  first: number;
  /** When the car first passed each point from `first` on. */
  times: number[];
  /** As of the last `record`. */
  progress: number;
}

/**
 * Remembers when every car passed each point of the race. A gap is then how long ago the car in front was where the one
 * behind is now, which holds steady through corners where distance over speed would jump about.
 */
export class RaceTiming {
  private field: readonly Timed[] | null = null;
  private traces = new Map<string, Trace>();
  private now = 0;

  /** Call every frame while the cars are racing. A new `racers` array is a new race. */
  record(racers: readonly Timed[], time: number): void {
    if (racers !== this.field) {
      this.field = racers;
      this.traces.clear();
    }
    for (const { id, car } of racers) {
      const { progress } = car;
      const trace = this.traces.get(id);
      if (!trace) {
        this.traces.set(id, { first: Math.ceil(progress / SPACING), times: [], progress });
        continue;
      }
      const { first, times, progress: before } = trace;
      for (let at = (first + times.length) * SPACING; at <= progress; at += SPACING) {
        times.push(this.now + ((at - before) / (progress - before)) * (time - this.now));
      }
      trace.progress = progress;
    }
    this.now = time;
  }

  /** Seconds from `ahead` to `behind`; null until `behind` reaches a point where `ahead` has been timed. */
  gap(ahead: Timed, behind: Timed): number | null {
    const { progress } = behind.car;
    if (progress >= ahead.car.progress) return 0;
    const time = this.timeAt(ahead.id, progress);
    return time === null ? null : Math.max(0, this.now - time);
  }

  /** The best of the first `laps` laps that a car has completed. The first runs from GO, as in the race rules. */
  bestLap(id: string, lapLength: number, laps: number): number | null {
    let best: number | null = null;
    let start = 0;
    for (let lap = 1; lap <= laps; lap++) {
      const end = this.timeAt(id, lap * lapLength);
      if (end === null) break;
      best = Math.min(best ?? Infinity, end - start);
      start = end;
    }
    return best;
  }

  private timeAt(id: string, progress: number): number | null {
    const trace = this.traces.get(id);
    if (!trace || progress > trace.progress) return null;
    const { first, times } = trace;
    const i = Math.floor(progress / SPACING) - first;
    if (i < 0 || i >= times.length) return null;
    const from = (first + i) * SPACING;
    const last = i === times.length - 1;
    const [to, end] = last ? [trace.progress, this.now] : [from + SPACING, times[i + 1]];
    return to > from ? times[i] + ((progress - from) / (to - from)) * (end - times[i]) : times[i];
  }
}
