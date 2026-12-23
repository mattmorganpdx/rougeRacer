import { hasRaceTime, type KeyValueStore } from './records';
import type { Feat } from './wardrobe';

const KEY = 'rouge-racer:tour';
const FEATS: readonly Feat[] = ['finish', 'win'];

/** What the player has done in races on each track, by track id. Tracks they have not finished a race on are left out. */
export type TourMarks = Readonly<Record<string, readonly Feat[]>>;

/**
 * How far the player has got on the tour, as whoever they drove. Unlike a time, a win still counts after the layout has
 * been changed. Keeps working in memory if the store is missing, full or blocked.
 */
export class TourLog {
  /** Another object whenever something is added. */
  marks: TourMarks;

  /** `ids` are the tracks to look for in saves from before this was kept, which only tell of races finished. */
  constructor(
    ids: readonly string[],
    private store: KeyValueStore | null = null,
  ) {
    const saved = this.saved();
    for (const id of ids) if (!saved[id] && hasRaceTime(id, store)) saved[id] = ['finish'];
    this.marks = saved;
  }

  /** Adds to what has been done on this track, and saves if any of it is new. */
  add(id: string, feats: readonly Feat[]): void {
    const before = this.marks[id] ?? [];
    const after = FEATS.filter((feat) => before.includes(feat) || feats.includes(feat));
    if (after.length === before.length) return;
    this.marks = { ...this.marks, [id]: after };
    try {
      this.store?.setItem(KEY, JSON.stringify(this.marks));
    } catch {
      // Quota or privacy mode: it still counts for this session.
    }
  }

  private saved(): Record<string, readonly Feat[]> {
    try {
      const saved: Record<string, unknown> = Object(JSON.parse(this.store?.getItem(KEY) ?? '{}'));
      const known = Object.entries(saved).map(([id, feats]) => [id, FEATS.filter((feat) => Array.isArray(feats) && feats.includes(feat))] as const);
      return Object.fromEntries(known.filter(([, feats]) => feats.length > 0));
    } catch {
      return {};
    }
  }
}
