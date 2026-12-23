import * as THREE from 'three';
import { type GeoBuilder, rng, type V3 } from '../geometry';
import { PAL } from '../palette';
import { paint, shape } from './kit';
import type { TrickLook } from './types';

const CONES = 9;
const HEIGHT = 0.95;
/** Metres up that they ride on the boot, and how far in front of where they will land. */
const BOOT = { up: 1.15, ahead: 2.2 };
/** Seconds they take to land. */
const FALL = 0.35;

function cone(g: GeoBuilder, [x, y, z]: V3): void {
  g.box([x, y, z], [0.62, 0.08, 0.62], 0xd9541c);
  const [low, mid, high] = [0.08, 0.42, 0.62].map((h): V3 => [x, y + h * HEIGHT, z]);
  g.tube(low, mid, 0.25, 0.16, 7, PAL.orange, true);
  g.tube(mid, high, 0.16, 0.11, 7, PAL.white, true);
  g.tube(high, [x, y + HEIGHT, z], 0.11, 0, 7, PAL.orange, true);
}

/** A wobbling stack on the boot, and then cones all over the road. */
export function coneSpill(): TrickLook {
  const material = paint();
  const stack = shape(material, (g) => [0, 1, 2].forEach((i) => cone(g, [0, i * 0.28, 0])));
  const spill = shape(material, (g) => {
    const random = rng(5);
    for (let i = 0; i < CONES; i++) cone(g, [((i % 3) - 1) * 1.15 + (random() - 0.5) * 0.7, 0, (Math.floor(i / 3) - 1) * 1.35 + (random() - 0.5) * 0.8]);
  });
  const root = new THREE.Group();
  root.add(stack, spill);

  return {
    root,
    update({ phase, time: age }, { time }) {
      stack.visible = phase === 'warn';
      spill.visible = phase !== 'warn';
      stack.position.set(Math.sin(time * 31) * 0.05, BOOT.up + Math.abs(Math.sin(time * 23)) * 0.12, BOOT.ahead);
      stack.rotation.z = Math.sin(time * 19) * 0.16;
      spill.position.y = BOOT.up * Math.max(0, 1 - (age / FALL) ** 2);
    },
  };
}
