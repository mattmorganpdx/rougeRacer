import * as THREE from 'three';
import { type Hazard, type TrickId, TRICKS } from '../../race/tricks';
import { disposeTree } from '../world';
import { bouquet } from './bouquet';
import { coneSpill } from './cone-spill';
import { feedback } from './feedback';
import { inquiry } from './inquiry';
import { paint, stand } from './kit';
import { loophole } from './loophole';
import { WarningSign } from './sign';
import { slick } from './slick';
import { spotlight } from './spotlight';
import { hologram, synthiaEncore } from './synthia-encore';
import type { TrickLook, TrickScene } from './types';

export const LOOKS: Readonly<Record<TrickId, (hazard: Readonly<Hazard>, scene: TrickScene) => TrickLook>> = {
  'cone-spill': coneSpill,
  spotlight,
  loophole: (hazard, { track }) => loophole(hazard, track, TRICKS.loophole.duration),
  slick,
  feedback,
  inquiry,
  'synthia-encore': ({ by }, { racers }) => synthiaEncore(racers.get(by), TRICKS['synthia-encore'].duration),
  bouquet: () => bouquet(TRICKS.bouquet.duration),
};

/** One of each kind that the looks are made of (`tricks.test.ts` sees to that), to have their shaders compiled before the first trick. */
export const trickMaterials = (): THREE.Material[] => [paint(), paint(0.5), hologram().material];

/** Draws the dirty tricks that are on the road, and a sign over whoever is about to do one. */
export class TrickLooks {
  readonly group = new THREE.Group();
  private up = new Map<string, { look: TrickLook; sign: WarningSign }>();

  /** `pixels` is how many the picture has to a metre at a distance of one. */
  update(hazards: readonly Readonly<Hazard>[], scene: TrickScene, camera: THREE.PerspectiveCamera, pixels: number): void {
    for (const [id, { look, sign }] of this.up) {
      if (hazards.some((h) => h.id === id)) continue;
      disposeTree(look.root);
      disposeTree(sign.root);
      this.up.delete(id);
    }
    for (const hazard of hazards) {
      let drawn = this.up.get(hazard.id);
      if (!drawn) {
        drawn = { look: LOOKS[hazard.kind](hazard, scene), sign: new WarningSign() };
        this.up.set(hazard.id, drawn);
        this.group.add(drawn.look.root, drawn.sign.root);
      }
      const { look, sign } = drawn;
      if (!look.free) stand(look.root, scene.track.sampleAt(hazard.s), hazard.lateral);
      look.update(hazard, scene);
      const culprit = scene.racers.get(hazard.by);
      if (hazard.phase === 'warn' && culprit && !culprit.isPlayer) sign.update(culprit.car.x, culprit.car.y, culprit.car.z, camera, pixels, scene.time, scene.calm);
      else sign.root.visible = false;
    }
  }
}
