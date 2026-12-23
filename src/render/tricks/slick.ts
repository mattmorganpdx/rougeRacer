import * as THREE from 'three';
import { isThrown } from '../../race/tricks/slick';
import { rng, type V3 } from '../geometry';
import { PAL } from '../palette';
import { lay, oval, paint, shape } from './kit';
import type { TrickLook } from './types';

const DARK = 0xb01266;
const SHINE = 0xffc2e4;
/** Metres up that a bottle of it comes from, and the seconds it is in the air. */
const BOTTLE = { from: 14, seconds: 1.5 };
/** Seconds it takes to spread. */
const SPREAD = 0.4;
/** Metres from the middle of the puddle to the back of the car it comes out of. */
const TAIL = 3;

/** Pink oil dripping off the back of a sensible saloon, and then a puddle of it, with an apology stuck in the middle. */
export function slick({ halfLength, halfWidth }: { halfLength: number; halfWidth: number }): TrickLook {
  const solid = paint();
  const random = rng(11);
  const wobble = Array.from({ length: 18 }, () => 0.86 + random() * 0.26);
  const puddle = shape(solid, (g) => {
    lay(g, oval(halfWidth + 0.35, halfLength + 0.4, 18, (i) => wobble[i]), 0.03, DARK);
    lay(g, oval(halfWidth, halfLength, 18, (i) => wobble[i]), 0.05, PAL.hotPink);
    for (const [x, z, w, l] of [[-0.7, 0.9, 0.5, 0.75], [0.75, -0.8, 0.3, 0.7], [0.5, 1.5, 0.22, 0.35]]) {
      const rim = oval(w, l, 8).map(([a, b]): V3 => [a + x, 0.07, b + z]);
      rim.forEach((p, i) => g.tri([x, 0.07, z], p, rim[(i + 1) % rim.length], SHINE, true));
    }
  });
  // A card on a stick, with a heart on it.
  const card = shape(solid, (g) => {
    g.box([0, 0, 0], [0.09, 0.9, 0.09], PAL.steel, { unlit: true });
    g.box([0, 0.75, 0], [1.3, 1, 0.08], PAL.white, { unlit: true });
    for (const z of [-0.06, 0.06]) {
      const heart: [number, number][] = [[0, 0.88], [0.4, 1.28], [0.36, 1.52], [0.18, 1.58], [0, 1.44], [-0.18, 1.58], [-0.36, 1.52], [-0.4, 1.28]];
      heart.forEach(([x, y], i) => g.tri([0, 1.25, z], [x, y, z], [...heart[(i + 1) % heart.length], z] as V3, PAL.hotPink, true));
    }
  });
  const drips = Array.from({ length: 5 }, () => shape(solid, (g) => g.tube([0, 0, 0], [0, 0.3, 0], 0.15, 0, 5, PAL.hotPink, true)));
  const trail = shape(solid, (g) => lay(g, oval(0.55, 1.3, 10, (i) => wobble[i]), 0.04, PAL.hotPink));
  // Where it is going to be, and what is on its way there.
  const mark = shape(solid, (g) => {
    const [outer, inner] = [oval(halfWidth + 0.2, halfLength + 0.2), oval(halfWidth - 0.15, halfLength - 0.2)];
    outer.forEach(([x, z], i) => {
      const next = (i + 1) % outer.length;
      g.quad([x, 0.05, z], [outer[next][0], 0.05, outer[next][1]], [inner[next][0], 0.05, inner[next][1]], [inner[i][0], 0.05, inner[i][1]], PAL.hotPink, undefined, true);
    });
  });
  const bottle = shape(solid, (g) => {
    g.tube([0, 0, 0], [0, 1.1, 0], 0.5, 0.42, 7, PAL.hotPink, true);
    g.tube([0, 1.1, 0], [0, 1.6, 0], 0.2, 0.16, 6, PAL.white, true);
  });
  const root = new THREE.Group();
  root.add(puddle, card, trail, mark, bottle, ...drips);

  return {
    root,
    update(hazard, { time, racers, track }) {
      const { phase, time: age, by } = hazard;
      const warning = phase === 'warn';
      const squall = racers.get(by);
      const thrown = warning && squall !== undefined && isThrown(hazard, squall, track);
      puddle.visible = card.visible = !warning;
      trail.visible = warning && !thrown;
      mark.visible = bottle.visible = thrown;
      mark.scale.setScalar(0.6 + 0.4 * Math.min(1, age / BOTTLE.seconds));
      bottle.position.y = BOTTLE.from * (1 - Math.min(1, age / BOTTLE.seconds) ** 2);
      bottle.rotation.set(time * 7, 0, time * 4);
      const spread = warning ? 0 : Math.min(1, age / SPREAD);
      puddle.scale.set(0.3 + 0.7 * spread, 1, 0.3 + 0.7 * spread);
      card.scale.setScalar(Math.max(0.01, Math.min(1, (age - SPREAD) / 0.25)));
      card.rotation.z = Math.sin(time * 3) * 0.12;
      trail.position.z = TAIL - 1;
      trail.scale.setScalar(0.6 + 0.4 * Math.min(1, age));
      drips.forEach((drip, i) => {
        drip.visible = warning && !thrown;
        const fall = (time * 2.2 + i / drips.length) % 1;
        drip.position.set((i - 2) * 0.32, 0.7 * (1 - fall * fall), TAIL - fall * 1.6);
      });
    },
  };
}
