import type { KeyValueStore } from './records';
import type { DriverDef } from './roster';
import { startTour, stopsOf, type StopResult, type TourDef, type TourDifficulty, type TourState } from './tour';
import type { Feat } from './unlocks';

const KEY = 'rouge-racer:career';

/** A tour seen through to its end. One that was cut short or given up is not kept. */
export interface TourRecord {
  driver: string;
  difficulty: TourDifficulty;
  /** Among the drivers. */
  place: number;
}

/** The tour under way and the ones behind it, remembered across visits. Keeps working in memory if the store is missing, full or blocked. */
export class TourBook {
  current: TourState | null = null;
  /** Oldest first. */
  history: readonly TourRecord[] = [];
  /** Tours begun, given up or not. */
  private begun = 0;

  /** Whatever makes no sense for this tour and these drivers is dropped. */
  constructor(
    private def: TourDef,
    private roster: readonly DriverDef[],
    private store: KeyValueStore | null = null,
  ) {
    const { current, history, begun } = this.saved();
    this.current = this.readTour(current);
    this.history = Array.isArray(history) ? history.filter((r): r is TourRecord => this.isRecord(r)) : [];
    this.begun = isCount(begun) ? begun : this.history.length;
  }

  /** What anybody has done on tour. */
  get feats(): Feat[] {
    const won = this.history.some((r) => r.place === 1);
    return [...(this.history.length > 0 ? ['tourFinish' as const] : []), ...(won ? ['tourWin' as const] : [])];
  }

  /** In place of the one under way, if any. */
  begin(driver: string, difficulty: TourDifficulty): TourState {
    const state = startTour(this.def, driver, difficulty, this.begun++);
    this.save(state);
    return state;
  }

  save(state: TourState | null): void {
    this.current = state;
    this.write();
  }

  /** The one under way is over: `record` it, unless it is not worth it. */
  close(record: TourRecord | null): void {
    if (record) this.history = [...this.history, record];
    this.save(null);
  }

  private write(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ current: this.current, history: this.history, begun: this.begun }));
    } catch {
      // Quota or privacy mode: it still counts for this session.
    }
  }

  private saved(): Record<string, unknown> {
    try {
      return Object(JSON.parse(this.store?.getItem(KEY) ?? '{}'));
    } catch {
      return {};
    }
  }

  private isRecord(saved: unknown): boolean {
    const { driver, difficulty, place } = Object(saved) as Partial<Record<keyof TourRecord, unknown>>;
    return this.isDriver(driver) && this.isDifficulty(difficulty) && isCount(place) && place > 0;
  }

  private readTour(saved: unknown): TourState | null {
    const { tour, driver, difficulty, seed, encores, results, bonuses, cut, underway } = Object(saved) as Partial<Record<keyof TourState, unknown>>;
    const sound =
      tour === this.def.id &&
      this.isDriver(driver) &&
      this.isDifficulty(difficulty) &&
      isCount(seed) &&
      isCount(encores) &&
      typeof cut === 'boolean' &&
      Array.isArray(results) &&
      results.length <= stopsOf(this.def).length &&
      results.every((r) => isResult(r) && r.order.includes(driver)) &&
      Array.isArray(bonuses) &&
      bonuses.length <= this.bonusesBy(results.length) &&
      bonuses.every(isBonus);
    // Saves from before there was an `underway` have none.
    return sound ? { ...(saved as TourState), underway: underway === true } : null;
  }

  /** Bonus stages that come after the first so many stops. */
  private bonusesBy(stops: number): number {
    return stopsOf(this.def).slice(0, stops).filter((s) => s.bonus).length;
  }

  private isDriver(id: unknown): id is string {
    return this.roster.some((d) => d.id === id);
  }

  private isDifficulty(id: unknown): id is TourDifficulty {
    return typeof id === 'string' && Object.hasOwn(this.def.difficulties, id);
  }
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function isResult(saved: unknown): saved is StopResult {
  const { outcome, order, fastest } = Object(saved) as Partial<Record<keyof StopResult, unknown>>;
  const known = outcome === 'finish' || outcome === 'timeUp';
  return known && Array.isArray(order) && order.every((id) => typeof id === 'string') && (fastest === null || typeof fastest === 'string');
}

function isBonus(saved: unknown): boolean {
  const { stage, points, encores, grade } = Object(saved) as Record<string, unknown>;
  return typeof stage === 'string' && isCount(points) && isCount(encores) && (grade === null || typeof grade === 'string');
}
