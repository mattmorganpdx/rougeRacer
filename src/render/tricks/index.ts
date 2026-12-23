import * as THREE from 'three';
import type { Hazard, TrickId } from '../../race/tricks';
import { surfaceY } from '../../track/query';
import type { Track } from '../../track/types';
import { disposeTree } from '../world';
import { coneSpill } from './cone-spill';
import type { TrickLook } from './types';

const LOOKS: Readonly<Record<TrickId, () => TrickLook>> = {
  'cone-spill': coneSpill,
};

/** Draws the dirty tricks that are on the road. */
export class TrickLooks {
  readonly group = new THREE.Group();
  private up = new Map<string, TrickLook>();

  update(hazards: readonly Readonly<Hazard>[], track: Track, time: number): void {
    for (const [id, look] of this.up) {
      if (hazards.some((h) => h.id === id)) continue;
      disposeTree(look.root);
      this.up.delete(id);
    }
    for (const hazard of hazards) {
      let look = this.up.get(hazard.id);
      if (!look) {
        look = LOOKS[hazard.kind]();
        this.up.set(hazard.id, look);
        this.group.add(look.root);
      }
      const c = track.sampleAt(hazard.s);
      look.root.position.set(c.pos.x + c.right.x * hazard.lateral, surfaceY(c, hazard.lateral), c.pos.z + c.right.z * hazard.lateral);
      look.root.rotation.y = Math.atan2(c.tangent.x, c.tangent.z);
      look.update(hazard, time);
    }
  }
}
