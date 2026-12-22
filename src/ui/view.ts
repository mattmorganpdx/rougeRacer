import type { RaceResult } from '../race/race';
import { ordinal } from './format';

export type GlamMode = 'charging' | 'ready' | 'showtime';

export function glamMode(car: { glam: number; showtime: number }): GlamMode {
  if (car.showtime > 0) return 'showtime';
  return car.glam >= 1 ? 'ready' : 'charging';
}

export interface ResultsView {
  headline: string;
  /** The place in words; null after a solo race. */
  tagline: string | null;
  totalLabel: string;
  callout: string | null;
  /** One per lap of the race distance; `time` is null for laps not completed. */
  laps: { time: number | null; best: boolean }[];
}

type Outcome = Pick<RaceResult, 'outcome' | 'position' | 'total'>;

export function headline({ outcome, position, total }: Outcome): string {
  if (outcome === 'timeUp') return "THAT'S A WRAP!";
  if (total === 1 || position > 3) return 'FINISH!';
  return position === 1 ? 'YOU WIN!' : 'PODIUM!';
}

export function tagline({ outcome, position, total }: Outcome): string | null {
  if (total === 1) return null;
  const place = ordinal(position).toUpperCase();
  if (outcome === 'timeUp') return `OUT OF TIME IN ${place} OF ${total}`;
  return position === 1 ? "TONIGHT'S HEADLINE ACT" : `${place} OF ${total}`;
}

export function resultsView(result: Readonly<RaceResult>, raceLaps: number): ResultsView {
  const finished = result.outcome === 'finish';
  const fastest = result.bestLap === null ? -1 : result.lapTimes.indexOf(result.bestLap);
  return {
    headline: headline(result),
    tagline: tagline(result),
    totalLabel: finished ? 'TOTAL TIME' : 'OUT OF TIME AT',
    callout: result.totalRecord ? 'NEW RECORD!' : result.lapRecord ? 'NEW BEST LAP!' : null,
    laps: Array.from({ length: raceLaps }, (_, i) => ({ time: result.lapTimes[i] ?? null, best: i === fastest })),
  };
}
