import type { CarInput, CarSpec } from '../car/types';
import type { Racer } from '../race/racers';
import type { Hazard } from '../race/tricks/types';
import type { Track } from '../track/types';

/** How a driver races, whatever they are driving. */
export interface AiProfile {
  /** 0..1. How close to the car's limit they corner. */
  pace: number;
  /** 0..1. How readily they lean on other cars: the room they leave alongside and how late they give up on a gap. */
  aggression: number;
  /** 0..1. The share of the corners worth drifting that they do drift, tightest first. */
  drift: number;
  /** 0..1. How much of the road's width they use. */
  line: number;
  /** 0..1. How much their pace varies from corner to corner. */
  erratic: number;
  /** 0..1. How far across they move to block a car that is about to pass. 0 never does. */
  defend: number;
  /**
   * Where they settle when the rubber band has its way, in metres ahead of the player; negative is behind. The band
   * eases them off beyond it and pushes them on short of it.
   */
  station: number;
  /** For whatever they do by chance. */
  seed: number;
  /** 0..1. How much harder they defend against and lean on the player than anybody else. None if left out. */
  grudge?: number;
  /** 0..1. The same against whoever leads the race, or is second to them when they lead it themselves, whoever that is. None if left out. */
  contrary?: number;
}

export interface DriverContext {
  self: Readonly<Racer>;
  /** The whole field, `self` included, player first. Not in race order: use `position` or `car.progress`. */
  racers: readonly Readonly<Racer>[];
  /** Dirty tricks on the road, `self`'s own included. */
  hazards?: readonly Readonly<Hazard>[];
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
