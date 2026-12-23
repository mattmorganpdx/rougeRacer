import * as THREE from 'three';
import { GeoBuilder, rng, type V3 } from '../geometry';
import { PAL } from '../palette';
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

/** A wobbling stack on the boot with a warning sign over it, and then cones all over the road. */
export function coneSpill(): TrickLook {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mesh = (draw: (g: GeoBuilder) => void) => {
    const g = new GeoBuilder();
    draw(g);
    return new THREE.Mesh(g.build(), material);
  };
  const stack = mesh((g) => [0, 1, 2].forEach((i) => cone(g, [0, i * 0.28, 0])));
  const sign = mesh((g) => {
    for (const side of [0.06, -0.06]) {
      const face: V3 = [0, 0, side];
      g.quad([-0.75, 0, side], [0.75, 0, side], [0.05, 1.3, side], [-0.05, 1.3, side], PAL.yellow, face, true);
      g.quad([-0.1, 0.42, side * 2], [0.1, 0.42, side * 2], [0.12, 0.95, side * 2], [-0.12, 0.95, side * 2], PAL.ink, face, true);
      g.quad([-0.1, 0.15, side * 2], [0.1, 0.15, side * 2], [0.1, 0.32, side * 2], [-0.1, 0.32, side * 2], PAL.ink, face, true);
    }
  });
  const spill = mesh((g) => {
    const random = rng(5);
    for (let i = 0; i < CONES; i++) cone(g, [((i % 3) - 1) * 1.15 + (random() - 0.5) * 0.7, 0, (Math.floor(i / 3) - 1) * 1.35 + (random() - 0.5) * 0.8]);
  });
  const root = new THREE.Group();
  root.add(stack, sign, spill);

  return {
    root,
    update({ phase, time: age }, time) {
      const warning = phase === 'warn';
      stack.visible = warning;
      sign.visible = warning && Math.floor(time * 6) % 2 === 0;
      spill.visible = !warning;
      stack.position.set(Math.sin(time * 31) * 0.05, BOOT.up + Math.abs(Math.sin(time * 23)) * 0.12, BOOT.ahead);
      stack.rotation.z = Math.sin(time * 19) * 0.16;
      sign.position.set(0, BOOT.up + 1.7, BOOT.ahead);
      spill.position.y = BOOT.up * Math.max(0, 1 - (age / FALL) ** 2);
    },
  };
}
