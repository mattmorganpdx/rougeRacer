import type { RaceResult } from '../race/race';
import type { DriverDef } from '../race/roster';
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

type Player = Pick<DriverDef, 'name' | 'band'>;

/** The Misfires do not win races so much as get away with them. */
/** Everybody wins in their own way. */
const WIN: Record<Player['band'], { headline: string; tagline: string }> = {
  lumigrams: { headline: 'YOU WIN!', tagline: "IS TONIGHT'S HEADLINE ACT" },
  misfires: { headline: 'SHOW STOLEN!', tagline: 'TAKES IT. STEWARDS SAW NOTHING.' },
  zingers: { headline: 'HOW OBVIOUS!', tagline: 'WINS. IT WAS MEANT AS A CRITIQUE.' },
};

export function headline({ outcome, position, total }: Outcome, { band }: Pick<Player, 'band'>): string {
  if (outcome === 'timeUp') return "THAT'S A WRAP!";
  if (total === 1 || position > 3) return 'FINISH!';
  if (position > 1) return 'PODIUM!';
  return WIN[band].headline;
}

export function tagline({ outcome, position, total }: Outcome, { name, band }: Player): string | null {
  if (total === 1) return null;
  const who = name.toUpperCase();
  const place = ordinal(position).toUpperCase();
  if (outcome === 'timeUp') return `${who}: OUT OF TIME IN ${place} OF ${total}`;
  if (position > 1) return `${who}: ${place} OF ${total}`;
  return `${who} ${WIN[band].tagline}`;
}

export function resultsView(result: Readonly<RaceResult>, raceLaps: number, player: Player): ResultsView {
  const finished = result.outcome === 'finish';
  const fastest = result.bestLap === null ? -1 : result.lapTimes.indexOf(result.bestLap);
  return {
    headline: headline(result, player),
    tagline: tagline(result, player),
    totalLabel: finished ? 'TOTAL TIME' : 'OUT OF TIME AT',
    callout: result.totalRecord ? 'NEW RECORD!' : result.unaidedRecord ? 'BEST WITHOUT HELP!' : result.lapRecord ? 'NEW BEST LAP!' : null,
    laps: Array.from({ length: raceLaps }, (_, i) => ({ time: result.lapTimes[i] ?? null, best: i === fastest })),
  };
}
