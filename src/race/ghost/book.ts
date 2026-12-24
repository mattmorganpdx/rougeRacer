import type { Track } from '../../track/types';
import { type KeyValueStore, layoutOf } from '../records';
import { fromCode, type GhostRun, lapsOf, type RunMarks, toCode } from './ghost';
import { evictOldest, GHOSTS_KEY, ghostKey, remove } from './room';

/** What there is to say about a run without unpacking it. */
export interface GhostEntry extends RunMarks {
  id: number;
  driver: string;
  /** `TrackDef.id` */
  track: string;
  layout: string;
  sim: number;
  /** Steps for the race, null if it was not finished, and for the best lap, null without one. */
  race: number | null;
  lap: number | null;
  /** Which of the player's bests it is. Neither for somebody else's. */
  bestRace: boolean;
  bestLap: boolean;
  /** It came in as a code. */
  shared: boolean;
  /** From Time Attack, not from Free Race. */
  alone: boolean;
}

/** Letters, in all: well under half of what a browser gives a page, so that there is always room for the rest of what is saved. */
export const MOST_LETTERS = 1_500_000;
/** Those of others at one track. The oldest goes. */
export const MOST_SHARED = 3;

function inMemory(): KeyValueStore {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) };
}

/**
 * The player's best race and best lap with each driver at each track, those with help apart from those without and those of Time Attack
 * from those of Free Race, and what others have sent them. Keeps working in memory if the store is missing or blocked. When there is no more room, the one longest out of use goes.
 */
export class GhostBook {
  private store: KeyValueStore;

  constructor(store: KeyValueStore | null, private most = MOST_LETTERS) {
    this.store = store ?? inMemory();
    try {
      this.store.setItem(GHOSTS_KEY, JSON.stringify(this.entries));
    } catch {
      this.store = inMemory();
    }
  }

  /** Has those from before Time Attack was kept apart say which they are of. Returns the player's own that have moved, if any had to. */
  sortOut(): GhostEntry[] {
    const { entries } = this;
    const unsorted = entries.filter((e) => typeof e.alone !== 'boolean').map((e) => e.id);
    if (unsorted.length === 0) return [];
    for (const e of entries) if (unsorted.includes(e.id)) e.alone = fromCode(this.store.getItem(ghostKey(e.id)) ?? '')?.field === false;
    this.list(entries);
    return entries.filter((e) => unsorted.includes(e.id) && !e.shared && e.alone);
  }

  /** Longest out of use first. */
  get entries(): GhostEntry[] {
    try {
      const list = JSON.parse(this.store.getItem(GHOSTS_KEY) || '[]');
      return Array.isArray(list) ? list.filter((e) => Number.isInteger(e?.id) && typeof e.track === 'string' && typeof e.driver === 'string') : [];
    } catch {
      return [];
    }
  }

  /** At this track as it is now. */
  at(track: Track): GhostEntry[] {
    const layout = layoutOf(track);
    return this.entries.filter((e) => e.track === track.def.id && e.layout === layout);
  }

  /** Null if it is gone, or was damaged, and then it is off the list as well. */
  open(id: number): GhostRun | null {
    let run: GhostRun | null = null;
    try {
      run = fromCode(this.store.getItem(ghostKey(id)) ?? '');
    } catch {
      // Blocked.
    }
    if (!run) this.drop(id);
    return run;
  }

  /** Counts as use. */
  touch(id: number): void {
    const { entries } = this;
    const entry = entries.find((e) => e.id === id);
    if (entry) this.list([...entries.filter((e) => e !== entry), entry]);
  }

  /** Keeps one of the player's own if it is the best race or has the best lap of its kind. Returns which. */
  add(run: GhostRun, track: Track): { race: boolean; lap: boolean } {
    const mine = this.at(track).filter((e) => !e.shared && e.driver === run.driver && e.helped === run.helped && e.alone === !run.field);
    const best = lapsOf(run, track);
    const lap = best.length > 0 ? Math.min(...best) : null;
    const [oldRace, oldLap] = [mine.find((e) => e.bestRace), mine.find((e) => e.bestLap)];
    // Of an older version it is no use to compare with, or to race against if there is another.
    const beats = (time: number | null, old: GhostEntry | undefined, of: 'race' | 'lap') => time !== null && (!old || old.sim !== run.sim || time < (old[of] ?? Infinity));
    const news = { race: beats(run.finished ? run.steps : null, oldRace, 'race'), lap: beats(lap, oldLap, 'lap') };
    if (!news.race && !news.lap) return news;
    const { entries } = this;
    for (const e of entries) {
      if (news.race && e.id === oldRace?.id) e.bestRace = false;
      if (news.lap && e.id === oldLap?.id) e.bestLap = false;
    }
    this.list(entries);
    for (const e of entries) if (!e.shared && !e.bestRace && !e.bestLap) this.drop(e.id);
    this.keep(run, { race: run.finished ? run.steps : null, lap, bestRace: news.race, bestLap: news.lap, shared: false });
    return news;
  }

  /** Keeps somebody else's. The same one twice is one. Null if there is no room for it. */
  addShared(run: GhostRun, track: Track): GhostEntry | null {
    const others = this.at(track).filter((e) => e.shared);
    const code = toCode(run);
    for (const e of others) if (this.store.getItem(ghostKey(e.id)) === code) this.drop(e.id);
    for (const e of others.slice(0, Math.max(0, others.length - MOST_SHARED + 1))) this.drop(e.id);
    const laps = lapsOf(run, track);
    return this.keep(run, { race: run.finished ? run.steps : null, lap: laps.length > 0 ? Math.min(...laps) : null, bestRace: false, bestLap: false, shared: true });
  }

  /** Forgets the player's own. */
  clear(): void {
    for (const e of this.entries) if (!e.shared) this.drop(e.id);
  }

  drop(id: number): void {
    try {
      remove(this.store, ghostKey(id));
    } catch {
      // Blocked.
    }
    this.list(this.entries.filter((e) => e.id !== id));
  }

  private keep(run: GhostRun, about: Pick<GhostEntry, 'race' | 'lap' | 'bestRace' | 'bestLap' | 'shared'>): GhostEntry | null {
    const { driver, track, layout, sim, manual, helped, field } = run;
    const id = Math.max(0, ...this.entries.map((e) => e.id)) + 1;
    const code = toCode(run);
    while (this.letters + code.length > this.most && evictOldest(this.store));
    const entry: GhostEntry = { id, driver, track, layout, sim, manual, helped, alone: !field, ...about };
    for (;;) {
      try {
        this.store.setItem(ghostKey(id), code);
        this.store.setItem(GHOSTS_KEY, JSON.stringify([...this.entries, entry]));
        return entry;
      } catch {
        if (!evictOldest(this.store, id)) break;
      }
    }
    this.drop(id);
    return null;
  }

  private get letters(): number {
    return this.entries.reduce((sum, { id }) => sum + (this.store.getItem(ghostKey(id))?.length ?? 0), 0);
  }

  private list(entries: readonly GhostEntry[]): void {
    try {
      this.store.setItem(GHOSTS_KEY, JSON.stringify(entries));
    } catch {
      // Full, and with nothing left to throw out: the list is as it was, and what is gone from it is found missing by `open`.
    }
  }
}
