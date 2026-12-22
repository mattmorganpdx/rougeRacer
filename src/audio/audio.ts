import type { CarState } from '../car/types';
import type { EventBus } from '../core/events';

/** Skeleton: silent. Engine, tyres and music are synthesized here with WebAudio. */
export class GameAudio {
  constructor(_bus: EventBus) {}

  /** Called once per rendered frame with the player car. */
  update(_car: CarState): void {}
}
