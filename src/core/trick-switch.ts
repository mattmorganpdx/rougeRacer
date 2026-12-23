import type { KeyValueStore } from '../race/records';

const KEY = 'rouge-racer:tricks';

/** Whether there are dirty tricks in Free Race, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class TrickSwitch {
  on = false;

  constructor(private store: KeyValueStore | null = null) {
    try {
      this.on = store?.getItem(KEY) === 'on';
    } catch {
      // Blocked: off.
    }
  }

  toggle(): void {
    this.on = !this.on;
    try {
      this.store?.setItem(KEY, this.on ? 'on' : 'off');
    } catch {
      // Quota or privacy mode: the choice still stands for this session.
    }
  }
}
