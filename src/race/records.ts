import type { Track } from '../track/types';

/** The slice of `localStorage` we need, so the race module can run without a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface Bests {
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

/** The best there are, whoever or whatever was at the wheel. */
export interface TrackRecords extends Bests {
  /** Whether they were set with help (`core/assist.ts`). */
  bestLapHelped: boolean;
  bestTotalHelped: boolean;
  /** The best without any: the same ones, unless those had it. From before this was noted, they count as without. */
  unaided: Readonly<Bests>;
}

const NO_BESTS: Bests = { bestLap: null, bestTotal: null, bestLapDriver: null, bestTotalDriver: null, bestLapManual: false, bestTotalManual: false };
const NONE: TrackRecords = { ...NO_BESTS, bestLapHelped: false, bestTotalHelped: false, unaided: NO_BESTS };

/** Those of Free Race and the tour, or of Time Attack (`alone`), where nobody is in the way. */
const keyOf = (trackId: string, alone = false): string => `rouge-racer:${alone ? 'time-attack' : 'records'}:${trackId}`;

/** Times and ghosts from another layout of the same track are not comparable. */
export const layoutOf = (track: Track): string => `${Math.round(track.length)}m x${track.def.laps}`;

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
    for (const key of trackIds.flatMap((id) => [keyOf(id), keyOf(id, true)])) if (store?.getItem(key)) store.setItem(key, 'null');
  } catch {
    // Blocked: then there are none either.
  }
}

/** All-time bests for one track, with rivals or `alone`. Keeps working in memory if the store is missing, full or blocked. */
export class RecordBook {
  private best = NONE;
  private key: string;
  /** Times set on an older layout of the same track are not comparable, so they are dropped on load. */
  private layout: string;

  constructor(
    track: Track,
    private store: KeyValueStore | null = null,
    alone = false,
  ) {
    this.key = keyOf(track.def.id, alone);
    this.layout = layoutOf(track);
    this.load();
  }

  get current(): Readonly<TrackRecords> {
    return this.best;
  }

  /** For this session. See `forgetRecords` for the store. */
  clear(): void {
    this.best = NONE;
  }

  /** Returns true if this beats the best lap. Saves that, and the best without help if it is one. */
  submitLap(time: number, driver: string, manual = false, helped = false): boolean {
    return this.submit('bestLap', time, driver, manual, helped);
  }

  /** The same for the best race total. */
  submitTotal(time: number, driver: string, manual = false, helped = false): boolean {
    return this.submit('bestTotal', time, driver, manual, helped);
  }

  private submit(field: 'bestLap' | 'bestTotal', time: number, driver: string, manual: boolean, helped: boolean): boolean {
    const beats = (old: number | null) => old === null || time < old;
    const best = beats(this.best[field]);
    const unaided = !helped && beats(this.best.unaided[field]);
    if (!best && !unaided) return false;
    const line = { [field]: time, [`${field}Driver`]: driver, [`${field}Manual`]: manual };
    this.best = {
      ...this.best,
      ...(best && { ...line, [`${field}Helped`]: helped }),
      unaided: unaided ? { ...this.best.unaided, ...line } : this.best.unaided,
    };
    this.save();
    return best;
  }

  /** Forgets these times, for they are not from here. What is left without help moves up. */
  disown(field: 'bestLap' | 'bestTotal', times: readonly number[]): void {
    const theirs = ({ [field]: time }: Bests) => time !== null && times.some((t) => Math.abs(t - time) < 1e-3);
    const blank = { [field]: null, [`${field}Driver`]: null, [`${field}Manual`]: false };
    const [lost, unaidedLost] = [theirs(this.best), theirs(this.best.unaided)];
    if (!lost && !unaidedLost) return;
    const unaided = unaidedLost ? { ...this.best.unaided, ...blank } : this.best.unaided;
    const { [field]: time, [`${field}Driver` as const]: driver, [`${field}Manual` as const]: manual } = unaided;
    const next = { [field]: time, [`${field}Driver`]: driver, [`${field}Manual`]: manual, [`${field}Helped`]: false };
    this.best = { ...this.best, ...(lost && next), unaided };
    this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(this.key, JSON.stringify({ layout: this.layout, ...this.best }));
    } catch {
      // Quota or privacy mode: the in-memory record still stands for this session.
    }
  }

  /** From the store, if somebody else has been at it. */
  load(): void {
    try {
      const saved = JSON.parse(this.store?.getItem(this.key) ?? 'null');
      if (saved?.layout !== this.layout) return;
      const best = readBests(saved);
      const helped = (field: 'bestLap' | 'bestTotal') => best[field] !== null && saved[`${field}Helped`] === true;
      const [bestLapHelped, bestTotalHelped] = [helped('bestLap'), helped('bestTotal')];
      // Before there were two of each, there was no telling.
      this.best = { ...best, bestLapHelped, bestTotalHelped, unaided: saved.unaided ? readBests(saved.unaided) : best };
    } catch {
      // Unreadable or corrupt: start fresh.
    }
  }
}

function readBests(saved: Partial<Record<keyof Bests, unknown>>): Bests {
  const bestLap = isTime(saved.bestLap) ? saved.bestLap : null;
  const bestTotal = isTime(saved.bestTotal) ? saved.bestTotal : null;
  const setBy = (time: number | null, driver: unknown) => (time !== null && typeof driver === 'string' ? driver : null);
  return {
    bestLap,
    bestTotal,
    bestLapDriver: setBy(bestLap, saved.bestLapDriver),
    bestTotalDriver: setBy(bestTotal, saved.bestTotalDriver),
    bestLapManual: bestLap !== null && saved.bestLapManual === true,
    bestTotalManual: bestTotal !== null && saved.bestTotalManual === true,
  };
}
