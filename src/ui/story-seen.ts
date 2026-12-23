import type { Exchange } from '../mc/story';
import type { KeyValueStore } from '../race/records';
import type { TourState } from '../race/tour';

const KEY = 'rouge-racer:story';

/** The next stop of this tour, as opposed to the same one of another. */
const mark = ({ seed, results }: Pick<TourState, 'seed' | 'results'>): string => `${seed}:${results.length}`;

/** Short, and the same for as long as nobody rewrites it, in which case it is new. */
function idOf({ lines }: Exchange): string {
  let h = 0x811c9dc5;
  for (const c of lines.map((l) => l.text).join()) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

function browserStore(): KeyValueStore | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** What has been told of the story of the tour, on this visit or before. Keeps working in memory if the store is missing, full or blocked. */
export class StorySeen {
  /** The last stop there was a story before. It is not told again for coming back from the title. */
  private at: string | null = null;
  private told = new Set<string>();

  constructor(private store: KeyValueStore | null = browserStore()) {
    try {
      const { at, told } = Object(JSON.parse(store?.getItem(KEY) ?? '{}'));
      if (typeof at === 'string') this.at = at;
      if (Array.isArray(told)) this.told = new Set(told.filter((id) => typeof id === 'string'));
    } catch {
      // Blocked, or something else: nothing told yet.
    }
  }

  isAt(state: Pick<TourState, 'seed' | 'results'>): boolean {
    return this.at === mark(state);
  }

  moveTo(state: Pick<TourState, 'seed' | 'results'>): void {
    this.at = mark(state);
    this.save();
  }

  isTold(exchange: Exchange): boolean {
    return this.told.has(idOf(exchange));
  }

  tell(exchange: Exchange): void {
    this.told.add(idOf(exchange));
    this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ at: this.at, told: [...this.told] }));
    } catch {
      // Quota or privacy mode: it still counts for this visit.
    }
  }
}
