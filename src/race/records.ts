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
}

const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** All-time bests for one track. Keeps working in memory if the store is missing, full or blocked. */
export class RecordBook {
  private best: TrackRecords = { bestLap: null, bestTotal: null };
  private key: string;
  /** Times set on an older layout of the same track are not comparable, so they are dropped on load. */
  private layout: string;

  constructor(
    track: Track,
    private store: KeyValueStore | null = null,
  ) {
    this.key = `rouge-racer:records:${track.def.id}`;
    this.layout = `${Math.round(track.length)}m x${track.def.laps}`;
    this.load();
  }

  get current(): Readonly<TrackRecords> {
    return this.best;
  }

  /** Returns true, and saves, if this beats the best lap. */
  submitLap(time: number): boolean {
    return this.submit('bestLap', time);
  }

  /** Returns true, and saves, if this beats the best race total. */
  submitTotal(time: number): boolean {
    return this.submit('bestTotal', time);
  }

  private submit(field: keyof TrackRecords, time: number): boolean {
    const old = this.best[field];
    if (old !== null && time >= old) return false;
    this.best = { ...this.best, [field]: time };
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
      this.best = {
        bestLap: isTime(saved.bestLap) ? saved.bestLap : null,
        bestTotal: isTime(saved.bestTotal) ? saved.bestTotal : null,
      };
    } catch {
      // Unreadable or corrupt: start fresh.
    }
  }
}
