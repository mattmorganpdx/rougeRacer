import type { KeyValueStore } from '../race/records';

export type Transmission = 'automatic' | 'manual';

const KEY = 'rouge-racer:transmission';

/** How the player changes gear, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class TransmissionPick {
  current: Transmission;

  /** What is in the store comes first. */
  constructor(
    fallback: Transmission = 'automatic',
    private store: KeyValueStore | null = null,
  ) {
    const saved = this.saved();
    this.current = saved === 'manual' || saved === 'automatic' ? saved : fallback;
  }

  toggle(): void {
    this.current = this.current === 'manual' ? 'automatic' : 'manual';
    try {
      this.store?.setItem(KEY, this.current);
    } catch {
      // Quota or privacy mode: the choice still stands for this session.
    }
  }

  private saved(): string | null {
    try {
      return this.store?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  }
}
