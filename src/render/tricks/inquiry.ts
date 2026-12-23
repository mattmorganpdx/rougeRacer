import * as THREE from 'three';
import type { V3 } from '../geometry';
import { PAL } from '../palette';
import { paint, shape, stand } from './kit';
import type { TrickLook } from './types';

/** Metres over the car, ahead of it and to its right, where the camera behind has it clear of the road and of what the HUD says about it. */
const AT = { up: 1.9, ahead: 5, right: 3.4 };

/** A clipboard with a lot of ruled lines on it, following whoever is being looked into. It is stamped once it is official. */
export function inquiry(): TrickLook {
  const material = paint();
  const board = shape(material, (g) => {
    const slab = (x0: number, x1: number, y0: number, y1: number, z: number, color: number) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, undefined, true);
    for (const side of [-1, 1]) {
      slab(-0.8, 0.8, 0, 2, side * 0.02, 0x9a5a2c);
      slab(-0.68, 0.68, 0.1, 1.8, side * 0.05, PAL.white);
      slab(-0.3, 0.3, 1.78, 2.12, side * 0.08, PAL.steel);
      for (let i = 0; i < 5; i++) slab(-0.52, i % 2 ? 0.3 : 0.52, 1.42 - i * 0.26, 1.5 - i * 0.26, side * 0.08, PAL.ink);
    }
  });
  const stamp = shape(material, (g) => {
    for (const z of [-0.12, 0.12]) {
      const ring = Array.from({ length: 12 }, (_, i): [number, number] => [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)]);
      const at = ([x, y]: [number, number], r: number): V3 => [x * r, 0.85 + y * r, z];
      ring.forEach((p, i) => g.quad(at(p, 0.5), at(ring[(i + 1) % 12], 0.5), at(ring[(i + 1) % 12], 0.66), at(p, 0.66), PAL.red, undefined, true));
      g.quad([-0.09, 0.72, z], [0.09, 0.72, z], [0.12, 1.22, z], [-0.12, 1.22, z], PAL.red, undefined, true);
      g.quad([-0.09, 0.48, z], [0.09, 0.48, z], [0.09, 0.62, z], [-0.09, 0.62, z], PAL.red, undefined, true);
    }
  });
  const hung = new THREE.Group();
  hung.add(board, stamp);
  const root = new THREE.Group();
  root.add(hung);

  return {
    root,
    free: true,
    update({ phase, time: age, s, lateral }, { track, time }) {
      stand(root, track.sampleAt(s + AT.ahead), lateral + AT.right, AT.up);
      hung.position.y = 0.12 * Math.sin(time * 3);
      hung.rotation.y = 0.35 * Math.sin(time * 1.7);
      stamp.visible = phase === 'active';
      stamp.scale.setScalar(1 + 1.6 * Math.max(0, 1 - age / 0.2));
    },
  };
}
