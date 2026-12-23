import type * as THREE from 'three';
import type { Hazard } from '../../race/tricks';

/** What there is to see of one trick, from its warning to its end. */
export interface TrickLook {
  /** Kept on the road at the middle of the hazard, with +z along the road and +x to its left. */
  readonly root: THREE.Object3D;
  /** Every frame. `time` is in seconds and never goes back. */
  update(hazard: Readonly<Hazard>, time: number): void;
}
