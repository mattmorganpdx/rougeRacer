import type { GameEvents } from '../core/events';

/** What a spell of place changes came to. */
export interface PlaceNews {
  /** The place held before it began. */
  from: number;
  to: number;
  total: number;
  /** The last car to change sides with the player and stay there; null if that cannot be told. */
  rival: string | null;
}

/** Seconds without a change of place before a fight counts as settled. */
export const SETTLE = 1;
/** A run in one direction is reported after this many seconds even if it is still going. */
export const RUN_LIMIT = 4;

interface Fight {
  from: number;
  to: number;
  total: number;
  /** Direction of the first change. */
  gaining: boolean;
  oneWay: boolean;
  /** Rivals known to be on the other side of the player from where they began, latest last; true if passed. */
  swaps: Map<string, boolean>;
  age: number;
  quiet: number;
  settled: boolean;
}

/** Boils a burst of `position` events down to one piece of news, or none if the player ends up where they began. */
export class PlaceFight {
  private fight: Fight | null = null;

  /** `unheard`: the last news never aired, so this change carries on from where that began. */
  change({ position, previous, total, rival }: GameEvents['position'], unheard: boolean): void {
    const gaining = position < previous;
    if (!this.fight || (this.fight.settled && !unheard)) {
      this.fight = {
        from: previous, to: position, total, gaining, oneWay: true, swaps: new Map(), age: 0, quiet: 0, settled: false,
      };
    }
    const f = this.fight;
    f.to = position;
    f.total = total;
    f.quiet = 0;
    f.settled = false;
    f.oneWay &&= gaining === f.gaining;
    if (rival === null) {
      // Several cars at once, any of whom may have undone an earlier swap.
      f.swaps.clear();
    } else {
      const undone = f.swaps.get(rival) === !gaining;
      f.swaps.delete(rival);
      if (!undone) f.swaps.set(rival, gaining);
    }
  }

  clear(): void {
    this.fight = null;
  }

  /** Returns the news on the step the fight settles. */
  update(dt: number): PlaceNews | null {
    const f = this.fight;
    if (!f || f.settled) return null;
    f.age += dt;
    f.quiet += dt;
    if (f.quiet < SETTLE && !(f.oneWay && f.age >= RUN_LIMIT)) return null;
    f.settled = true;
    const { from, to, total } = f;
    if (to === from) return null;
    const rivals = [...f.swaps].filter(([, passed]) => passed === to < from);
    return { from, to, total, rival: rivals.at(-1)?.[0] ?? null };
  }
}
