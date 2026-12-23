import type { CarInput } from '../car/types';

/** What a bonus stage was worth to the tour it was part of. Kept in the save. */
export interface BonusResult {
  /** `StopDef.bonus` of the stop it followed. */
  stage: string;
  /** For the player, on top of those from the races. */
  points: number;
  /** Given back. */
  encores: number;
  /** For display; null if it was not played. */
  grade: string | null;
}

/** A bonus stage being played: pure simulation, stepped by `Game` for as long as the phase is `bonus`. */
export interface BonusStage {
  readonly id: string;
  /** Null until it is over. The tour goes on at the end of the step that sets it. */
  readonly result: BonusResult | null;
  update(dt: number, input: CarInput): void;
}
