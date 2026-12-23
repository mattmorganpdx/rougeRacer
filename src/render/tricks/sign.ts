import * as THREE from 'three';
import type { V3 } from '../geometry';
import { PAL } from '../palette';
import { TAG_HEIGHT } from '../tag-art';
import { paint, shape } from './kit';

/** Metres above the road that a name tag stands at, and pixels of the picture between it and the sign. */
const TAG = { foot: 1.65, clear: 2 };
const HEIGHT = 1.3;
/** Pixels high it is at the least, however far off. */
const LEAST = 15;
/** Blinks a second: slow enough to be nobody's idea of flashing. */
const BLINKS = 2.5;

/** The yellow triangle over whoever is up to something, clear of their name. */
export class WarningSign {
  readonly root: THREE.Mesh;
  private at = new THREE.Vector3();

  constructor() {
    this.root = shape(paint(), (g) => {
      const slab = (half: number, y0: number, y1: number, tip: number, z: number, color: number) => {
        const face: V3 = [0, 0, z];
        g.quad([-half, y0, z], [half, y0, z], [tip, y1, z], [-tip, y1, z], color, face, true);
      };
      for (const side of [1, -1]) {
        slab(0.88, -0.09, 1.46, 0.05, side * 0.03, PAL.ink);
        slab(0.74, 0, HEIGHT, 0.04, side * 0.06, PAL.yellow);
        slab(0.1, 0.42, 0.95, 0.13, side * 0.09, PAL.ink);
        slab(0.1, 0.12, 0.3, 0.1, side * 0.09, PAL.ink);
      }
    });
  }

  /** Over the car at this spot on the road. `pixels` is how many the picture has to a metre at a distance of one. */
  update(x: number, y: number, z: number, camera: THREE.PerspectiveCamera, pixels: number, time: number, calm: boolean): void {
    const depth = Math.max(1, -this.at.set(x, y + TAG.foot, z).applyMatrix4(camera.matrixWorldInverse).z);
    const pixel = depth / pixels;
    this.root.position.set(x, y + TAG.foot + (TAG_HEIGHT + TAG.clear) * pixel, z);
    this.root.scale.setScalar(Math.max(1, (LEAST * pixel) / HEIGHT));
    this.root.quaternion.copy(camera.quaternion);
    this.root.visible = calm || (time * BLINKS) % 1 < 0.7;
  }
}
