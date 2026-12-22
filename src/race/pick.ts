import type { KeyValueStore } from './records';
import type { DriverDef } from './roster';

const KEY = 'rouge-racer:driver';

/** Who the player is, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class DriverPick {
  current: DriverDef;

  /** Whoever is in the store, if they are still in the roster; otherwise `fallback`, or the first of the roster. */
  constructor(
    private roster: readonly DriverDef[],
    fallback?: string,
    private store: KeyValueStore | null = null,
  ) {
    this.current = this.find(this.saved()) ?? this.find(fallback) ?? roster[0];
  }

  /** Returns true, and saves, if this changes the pick. */
  choose(id: string): boolean {
    const driver = this.find(id);
    if (!driver || driver === this.current) return false;
    this.current = driver;
    try {
      this.store?.setItem(KEY, id);
    } catch {
      // Quota or privacy mode: the pick still stands for this session.
    }
    return true;
  }

  private find(id: string | null | undefined): DriverDef | undefined {
    return this.roster.find((d) => d.id === id);
  }

  private saved(): string | null {
    try {
      return this.store?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  }
}
