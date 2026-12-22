import type { RaceResult } from '../race/race';

export type GlamMode = 'charging' | 'ready' | 'showtime';

export function glamMode(car: { glam: number; showtime: number }): GlamMode {
  if (car.showtime > 0) return 'showtime';
  return car.glam >= 1 ? 'ready' : 'charging';
}

export interface ResultsView {
  headline: string;
  totalLabel: string;
  callout: string | null;
  /** One per lap of the race distance; `time` is null for laps not completed. */
  laps: { time: number | null; best: boolean }[];
}

export function resultsView(result: Readonly<RaceResult>, raceLaps: number): ResultsView {
  const finished = result.outcome === 'finish';
  const fastest = result.bestLap === null ? -1 : result.lapTimes.indexOf(result.bestLap);
  return {
    headline: finished ? 'FINISH!' : "THAT'S A WRAP!",
    totalLabel: finished ? 'TOTAL TIME' : 'OUT OF TIME AT',
    callout: result.totalRecord ? 'NEW RECORD!' : result.lapRecord ? 'NEW BEST LAP!' : null,
    laps: Array.from({ length: raceLaps }, (_, i) => ({ time: result.lapTimes[i] ?? null, best: i === fastest })),
  };
}
