import type { KeyValueStore } from './records';
import type { DriverDef, Livery, LiveryId } from './roster';

const KEY = 'rouge-racer:liveries';

/** What a driver has to do in a race to be given a livery. */
export type Feat = 'finish' | 'win';

/** The feat each livery takes; null for the one everybody starts with. */
export const EARNED_BY: Readonly<Record<LiveryId, Feat | null>> = { house: null, tour: 'finish', encore: 'win' };

/** What the player did in a race they took the flag in. Nobody wins a race against nobody. */
export const featsOf = ({ position, total }: { position: number; total: number }): Feat[] =>
  position === 1 && total > 1 ? ['finish', 'win'] : ['finish'];

interface Collection {
  unlocked: Set<LiveryId>;
  worn: LiveryId;
}

/**
 * The liveries each driver has earned and the one they last chose, remembered across visits. Keeps working in memory if
 * the store is missing, full or blocked.
 */
export class Wardrobe {
  private collections: ReadonlyMap<string, Collection>;
  /** One definition per driver and livery, so that the same outfit is always the same object. */
  private dressed = new Map<Livery, DriverDef>();

  constructor(
    roster: readonly DriverDef[],
    private store: KeyValueStore | null = null,
  ) {
    const saved = this.saved();
    this.collections = new Map(roster.map((d) => [d.id, readCollection(d, saved[d.id])]));
  }

  isUnlocked(driver: DriverDef, livery: LiveryId): boolean {
    return this.collections.get(driver.id)?.unlocked.has(livery) ?? livery === 'house';
  }

  /** What this driver goes out in. Always unlocked. */
  worn(driver: DriverDef): LiveryId {
    return this.collections.get(driver.id)?.worn ?? 'house';
  }

  /** Returns true, and saves, if this changes what they go out in. */
  wear(driver: DriverDef, livery: LiveryId): boolean {
    const own = this.collections.get(driver.id);
    if (!own || own.worn === livery || !own.unlocked.has(livery)) return false;
    own.worn = livery;
    this.save();
    return true;
  }

  /** Hands over, and saves, whatever these feats earn that this driver did not have yet. It is not put on. */
  award(driver: DriverDef, feats: readonly Feat[]): Livery[] {
    const own = this.collections.get(driver.id);
    if (!own) return [];
    const earned = driver.liveries.filter(({ id }) => {
      const feat = EARNED_BY[id];
      return feat !== null && feats.includes(feat) && !own.unlocked.has(id);
    });
    for (const { id } of earned) own.unlocked.add(id);
    if (earned.length > 0) this.save();
    return earned;
  }

  /** `driver`, as in the roster, in one of their liveries, locked or not. The house livery changes nothing. */
  dress(driver: DriverDef, livery: LiveryId): DriverDef {
    const outfit = driver.liveries.find((l) => l.id === livery);
    if (!outfit || outfit.colors === driver.colors) return driver;
    const known = this.dressed.get(outfit) ?? { ...driver, colors: outfit.colors };
    this.dressed.set(outfit, known);
    return known;
  }

  private save(): void {
    const collections = [...this.collections].map(([id, { unlocked, worn }]) => [id, { unlocked: [...unlocked], worn }]);
    try {
      this.store?.setItem(KEY, JSON.stringify(Object.fromEntries(collections)));
    } catch {
      // Quota or privacy mode: they are still theirs for this session.
    }
  }

  private saved(): Record<string, unknown> {
    try {
      return Object(JSON.parse(this.store?.getItem(KEY) ?? '{}'));
    } catch {
      return {};
    }
  }
}

/** Whatever of it makes sense: a livery that is not there any more, or was never earned, is not worn. */
function readCollection(driver: DriverDef, saved: unknown): Collection {
  const { unlocked, worn } = Object(saved) as { unlocked?: unknown; worn?: unknown };
  const ids = Array.isArray(unlocked) ? unlocked : [];
  const theirs = driver.liveries.map((l) => l.id).filter((id) => EARNED_BY[id] === null || ids.includes(id));
  return { unlocked: new Set(theirs), worn: theirs.find((id) => id === worn) ?? 'house' };
}
