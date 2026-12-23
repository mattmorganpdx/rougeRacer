import * as THREE from 'three';
import { PAL } from '../palette';
import { paint, shape, stand } from './kit';
import type { TrickLook } from './types';

/** Where the two bunches land, in metres ahead of the car and to its right, how high they go on the way, and the seconds that takes. */
const SPOTS = [[9, -3.2], [9, 3.2]] as const;
const TOSS = { height: 2.4, seconds: 0.55 };
/** Seconds they take to go at the end. */
const WILT = 0.35;

const LEAF = 0x1f9e5a;
const PAPER = 0xf2e6c8;
const RIBBON = 0xff5a1f;
/** Heads of the flowers: metres across and along from the middle of the bunch, how high, and what colour. */
const HEADS = [[0, 0, 2.25, PAL.hotPink], [-0.6, 0.1, 2, PAL.yellow], [0.6, -0.1, 2, PAL.white], [-0.3, -0.45, 1.8, PAL.violet], [0.32, 0.45, 1.8, PAL.orange]] as const;

/** One bunch for each side, the same down to the ribbon, thrown out in front of a Zinger. */
export function bouquet(duration: number): TrickLook {
  const root = new THREE.Group();
  const material = paint();
  const bunches = SPOTS.map(() =>
    shape(material, (g) => {
      g.tube([0, 0, 0], [0, 1.15, 0], 0.16, 0.85, 7, PAPER, true);
      g.tube([0, 0.42, 0], [0, 0.6, 0], 0.47, 0.54, 7, RIBBON, true);
      for (const [x, z, y, color] of HEADS) {
        g.tube([x * 0.4, 0.9, z * 0.4], [x, y, z], 0.07, 0.07, 4, LEAF, true);
        // Turned to whoever is coming.
        g.star([x, y, z - 0.05], [1, 0, 0], [0, 1, 0], 0.5, 0.16, color);
        g.box([x, y - 0.12, z - 0.2], [0.24, 0.24, 0.14], color === PAL.yellow ? PAL.orange : PAL.yellow, { unlit: true });
      }
    }),
  );
  root.add(...bunches);
  return {
    root,
    free: true,
    update({ time: age, s, lateral }, { track, time }) {
      const way = Math.min(1, age / TOSS.seconds);
      const size = Math.max(0.01, Math.min(1, 0.4 + way, (duration - age) / WILT));
      bunches.forEach((bunch, i) => {
        const [ahead, right] = SPOTS[i];
        const c = track.sampleAt(s + ahead * way);
        const most = c.width / 2 - 1;
        stand(bunch, c, Math.min(most, Math.max(-most, lateral + right * way)), TOSS.height * 4 * way * (1 - way));
        bunch.scale.setScalar(size);
        bunch.rotateZ(Math.sin(time * 4 + i * 2) * 0.1);
      });
    },
  };
}
