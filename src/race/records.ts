import type { Track } from '../track/types';

/** The slice of `localStorage` we need, so the race module can run without a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface TrackRecords {
  /** Seconds; null until a lap has been completed on this track. */
  bestLap: number | null;
  /** Seconds for the full race distance; null until a race has been finished. */
  bestTotal: number | null;
  /** Ids of the drivers who set them; null without a time, or if it is from before this was noted. */
  bestLapDriver: string | null;
  bestTotalDriver: string | null;
  /** Whether they were set in a manual. */
  bestLapManual: boolean;
  bestTotalManual: boolean;
}

const NONE: TrackRecords = { bestLap: null, bestTotal: null, bestLapDriver: null, bestTotalDriver: null, bestLapManual: false, bestTotalManual: false };

const keyOf = (trackId: string): string => `rouge-racer:records:${trackId}`;

const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Whether the store has a race time for this track, whatever layout it had then. */
export function hasRaceTime(trackId: string, store: KeyValueStore | null): boolean {
  try {
    return isTime(JSON.parse(store?.getItem(keyOf(trackId)) ?? 'null')?.bestTotal);
  } catch {
    return false;
  }
}

/** Those of a track that has a `RecordBook` have to be cleared there as well. */
export function forgetRecords(trackIds: readonly string[], store: KeyValueStore | null): void {
  try {
    for (const id of trackIds) if (store?.getItem(keyOf(id))) store.setItem(keyOf(id), 'null');
  } catch {
    // Blocked: then there are none either.
  }
}

/** All-time bests for one track. Keeps working in memory if the store is missing, full or blocked. */
export class RecordBook {
  private best = NONE;
  private key: string;
  /** Times set on an older layout of the same track are not comparable, so they are dropped on load. */
  private layout: string;

  constructor(
    track: Track,
    private store: KeyValueStore | null = null,
  ) {
    this.key = keyOf(track.def.id);
    this.layout = `${Math.round(track.length)}m x${track.def.laps}`;
    this.load();
  }

  get current(): Readonly<TrackRecords> {
    return this.best;
  }

  /** For this session. See `forgetRecords` for the store. */
  clear(): void {
    this.best = NONE;
  }

  /** Returns true, and saves, if this beats the best lap. */
  submitLap(time: number, driver: string, manual = false): boolean {
    return this.submit('bestLap', time, driver, manual);
  }

  /** Returns true, and saves, if this beats the best race total. */
  submitTotal(time: number, driver: string, manual = false): boolean {
    return this.submit('bestTotal', time, driver, manual);
  }

  private submit(field: 'bestLap' | 'bestTotal', time: number, driver: string, manual: boolean): boolean {
    const old = this.best[field];
    if (old !== null && time >= old) return false;
    this.best = { ...this.best, [field]: time, [`${field}Driver`]: driver, [`${field}Manual`]: manual };
    try {
      this.store?.setItem(this.key, JSON.stringify({ layout: this.layout, ...this.best }));
    } catch {
      // Quota or privacy mode: the in-memory record still stands for this session.
    }
    return true;
  }

  private load(): void {
    try {
      const saved = JSON.parse(this.store?.getItem(this.key) ?? 'null');
      if (saved?.layout !== this.layout) return;
      const bestLap = isTime(saved.bestLap) ? saved.bestLap : null;
      const bestTotal = isTime(saved.bestTotal) ? saved.bestTotal : null;
      const setBy = (time: number | null, driver: unknown) => (time !== null && typeof driver === 'string' ? driver : null);
      this.best = {
        bestLap,
        bestTotal,
        bestLapDriver: setBy(bestLap, saved.bestLapDriver),
        bestTotalDriver: setBy(bestTotal, saved.bestTotalDriver),
        bestLapManual: bestLap !== null && saved.bestLapManual === true,
        bestTotalManual: bestTotal !== null && saved.bestTotalManual === true,
      };
    } catch {
      // Unreadable or corrupt: start fresh.
    }
  }
}
