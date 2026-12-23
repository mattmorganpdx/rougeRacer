import type * as THREE from 'three';
import type { Racer } from '../../race/racers';
import type { Hazard } from '../../race/tricks';
import type { Track } from '../../track/types';

/** What there is round a trick. */
export interface TrickScene {
  track: Track;
  /** Everybody as drawn, by id. */
  racers: ReadonlyMap<string, Readonly<Racer>>;
  /** Seconds. Never goes back. */
  time: number;
  /** Nothing may flash. */
  calm: boolean;
}

/** What there is to see of one trick, from its warning to its end. */
export interface TrickLook {
  /**
   * Kept on the road at the middle of the hazard, with +z along the road, +y straight up from its surface and +x to its left.
   * With `free` it is left at the origin of the world.
   */
  readonly root: THREE.Object3D;
  readonly free?: true;
  /** Every frame. */
  update(hazard: Readonly<Hazard>, scene: TrickScene): void;
}
