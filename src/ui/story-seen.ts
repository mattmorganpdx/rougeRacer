import type { TourState } from '../race/tour';

const KEY = 'rouge-racer:story';

/** The next stop of this tour, as opposed to the same one of another. */
const mark = ({ seed, results }: Pick<TourState, 'seed' | 'results'>): string => `${seed}:${results.length}`;

let last: string | null = null;

/** Whether what is said before the next stop has been heard, on this visit or the last. It is not told again for coming back from the title. */
export function isSeen(state: Pick<TourState, 'seed' | 'results'>): boolean {
  try {
    last ??= localStorage.getItem(KEY);
  } catch {
    // Blocked: only this visit counts.
  }
  return last === mark(state);
}

export function markSeen(state: Pick<TourState, 'seed' | 'results'>): void {
  last = mark(state);
  try {
    localStorage.setItem(KEY, last);
  } catch {
    // Quota or privacy mode: it still counts for this visit.
  }
}
