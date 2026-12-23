import * as THREE from 'three';
import type { V3 } from '../geometry';
import { PAL } from '../palette';
import { lay, oval, paint, shape } from './kit';
import type { TrickLook } from './types';

/** Metres over the road that the lamp hangs, and how far ahead and to the side of what it shines on: out of the way of the camera. */
const LAMP: V3 = [7, 19, 15];
const SIDES = 12;
const WARM = 0xfff3b8;

/** A shaft of light from somewhere up in the rig, and the pool it makes on the road. Thin until it has found its mark. */
export function spotlight({ halfLength, halfWidth }: { halfLength: number; halfWidth: number }): TrickLook {
  const [glow, ring, beam] = [paint(0.5), paint(0.9), paint(0.2)];
  const pool = shape(glow, (g) => lay(g, oval(halfWidth, halfLength, 24), 0.06, WARM));
  const rim = shape(ring, (g) => {
    const [inner, outer] = [oval(halfWidth, halfLength, 24), oval(halfWidth + 0.22, halfLength + 0.22, 24)];
    inner.forEach(([x, z], i) => {
      const next = (i + 1) % inner.length;
      g.quad([x, 0.08, z], [inner[next][0], 0.08, inner[next][1]], [outer[next][0], 0.08, outer[next][1]], [outer[i][0], 0.08, outer[i][1]], PAL.yellow, undefined, true);
    });
  });
  const shaft = shape(beam, (g) => {
    const foot = oval(halfWidth, halfLength, SIDES).map(([x, z]): V3 => [x, 0.05, z]);
    const head = oval(0.35, 0.35, SIDES).map(([x, z]): V3 => [LAMP[0] + x, LAMP[1], LAMP[2] + z]);
    foot.forEach((p, i) => g.quad(p, foot[(i + 1) % SIDES], head[(i + 1) % SIDES], head[i], WARM, undefined, true));
  });
  const root = new THREE.Group();
  root.add(shaft, pool, rim);

  return {
    root,
    update({ phase, decoyed }, { time, calm }) {
      const found = phase === 'active' && !decoyed;
      // Going easy on the eyes there is less of it, so that it can come and go without a jolt.
      const flicker = calm ? 0.3 : 0.92 + 0.08 * Math.sin(time * 17);
      glow.opacity = (found ? 0.5 : 0.28) * flicker;
      beam.opacity = (found ? 0.2 : 0.1) * flicker;
      const pulse = found || calm ? 1 : 1 + 0.06 * Math.sin(time * 14);
      rim.scale.set(pulse, 1, pulse);
    },
  };
}
