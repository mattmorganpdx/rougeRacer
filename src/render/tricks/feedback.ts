import * as THREE from 'three';
import type { V3 } from '../geometry';
import { PAL } from '../palette';
import { paint, shape, stand } from './kit';
import type { TrickLook } from './types';

const WAVES = 8;
/** Lengths of the beam a second. */
const RUN = 0.9;
/** Zigzags to a wave, and how high it stands. */
const TEETH = 6;
const HEIGHT = 1.15;

/** Jagged waves out of the back of a faded luxury coupé. A few small ones to begin with. */
export function feedback({ halfLength, halfWidth }: { halfLength: number; halfWidth: number }): TrickLook {
  const [front, back] = [paint(0.95), paint(0.45)];
  const wave = (material: THREE.Material, color: number, thick: number, z: number) =>
    shape(material, (g) => {
      const at = (i: number, up: number): V3 => [((i / TEETH) * 2 - 1) * halfWidth, (i % 2 ? HEIGHT : 0.2) + up, z];
      for (let i = 0; i < TEETH; i++) g.quad(at(i, 0), at(i + 1, 0), at(i + 1, thick), at(i, thick), color, undefined, true);
    });
  const waves = Array.from({ length: WAVES }, (_, i) => {
    const group = new THREE.Group();
    group.add(wave(front, i % 2 ? PAL.cyan : PAL.violet, 0.34, 0), wave(back, PAL.white, 0.12, 0.1));
    return group;
  });
  const floor = Array.from({ length: WAVES }, () =>
    shape(back, (g) => {
      const reach = halfLength / WAVES;
      g.quad([-halfWidth, 0.05, -reach], [halfWidth, 0.05, -reach], [halfWidth, 0.05, reach], [-halfWidth, 0.05, reach], PAL.violet, [0, 1, 0], true);
    }),
  );
  const root = new THREE.Group();
  root.add(...waves, ...floor);

  return {
    root,
    free: true,
    update({ phase, by, s, lateral, decoyed }, { track, racers, time, calm }) {
      const warning = phase === 'warn';
      const start = s + halfLength;
      const hers = racers.get(by)?.car.lateral ?? lateral;
      /** Out of her exhaust at first, and in line with the rest of it from a third of the way on. */
      const across = (u: number) => hers + (lateral - hers) * Math.min(1, u * 3);
      waves.forEach((group, i) => {
        const u = (i / WAVES + (calm ? time * 0.25 : time * RUN)) % 1;
        stand(group, track.sampleAt(start - u * 2 * halfLength), across(u));
        const size = (0.45 + 0.55 * Math.min(1, u * 3)) * (warning ? 0.75 : 1);
        group.scale.set(size, size, 1);
        group.visible = !warning || u < 0.35;
      });
      floor.forEach((strip, i) => {
        const u = (i + 0.5) / WAVES;
        stand(strip, track.sampleAt(start - u * 2 * halfLength), across(u));
        strip.visible = !warning || i % 2 === 0;
      });
      back.opacity = warning ? 0.2 : decoyed ? 0.15 : 0.4;
    },
  };
}
