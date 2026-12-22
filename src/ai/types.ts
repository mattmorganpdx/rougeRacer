import type { CarInput, CarSpec } from '../car/types';
import type { Racer } from '../race/racers';
import type { Track } from '../track/types';

/** How a driver races, whatever they are driving. */
export interface AiProfile {
  /** 0..1. How close to the car's limit they corner. */
  pace: number;
  /** 0..1. How readily they lean on other cars. The stub driver ignores it. */
  aggression: number;
}

export interface DriverContext {
  self: Readonly<Racer>;
  /** The whole field, `self` included, player first. Not in race order: use `position` or `car.progress`. */
  racers: readonly Readonly<Racer>[];
  dt: number;
}

/** Holds the controls of one car. Reads the sim, never changes it, and must be deterministic: races are replayed. */
export interface Driver {
  /**
   * Called once per step from GO, for every driver before any car moves, and on behind the results screen.
   * After the flag `Game` caps the speed, so a driver only has to keep steering.
   */
  update(ctx: DriverContext): CarInput;
  /** Forget the last race. Called before each new grid. */
  reset(): void;
}

export type CreateDriver = (profile: AiProfile, spec: CarSpec, track: Track) => Driver;
