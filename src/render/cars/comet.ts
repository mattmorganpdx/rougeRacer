import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, flankStripe, GLASS, glint, hubs, hull, modelOf, pair, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.28, 0.66, 0.26, 0.74, 0.34, 0.66, 0.4],
  [2.05, 0.82, 0.19, 0.9, 0.38, 0.78, 0.47],
  [1.2, 0.88, 0.18, 0.96, 0.5, 0.84, 0.64],
  [0.6, 0.88, 0.18, 0.95, 0.56, 0.84, 0.77],
  [-0.6, 0.88, 0.18, 0.95, 0.6, 0.86, 0.84],
  [-1.5, 0.88, 0.24, 0.98, 0.64, 0.92, 0.9],
  [-1.95, 0.84, 0.36, 0.98, 0.68, 0.92, 0.93],
  [-2.08, 0.8, 0.44, 0.95, 0.67, 0.89, 0.89],
];

const CABIN: Frame[] = [
  [0.72, 0.76, 0.74, 0.7, 0.76],
  [-0.12, 0.82, 0.8, 0.58, 1.21],
  [-0.85, 0.84, 0.84, 0.57, 1.2],
  [-1.72, 0.8, 0.9, 0.7, 0.94],
];

const HUBS = hubs(0.35, { x: 0.88, z: 1.38 }, { x: 0.95, z: -1.36 });

/** Glim's: a wedge from its nose to a wing as high as the roof. */
export const comet = modelOf({
  hubs: HUBS,
  wheelRadius: 0.35,
  wheelWidth: 0.32,
  halfLength: 2.1,
  halfWidth: 0.95,
  tail: { y: 0.785, z: -2.12, halfWidth: 0.88, height: 0.1 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.ink, PAL.white], [lower, PAL.ink]);
    flankStripe(g, BODY, -0.07, 0, accent);
    flankStripe(g, BODY, -0.12, -0.07, paint.pinstripe);

    cabin(g, CABIN, [[roof, GLASS], [GLASS, roof], [roof, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    // Louvres down the fastback.
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.7) / 4.4;
      g.box([0, 1.2 - t * 0.27, -0.85 - t * 0.9], [1.12 + t * 0.2, 0.05, 0.1], roof);
    }
    bonnetMark(g, band, paint, [1.5, 0.575], [0.9, 0.705], 0.42);

    // Pop-up headlights, always up.
    pair(g, [0.55, 0.48, 1.62], [0.42, 0.3, 0.26], body);
    boxLamps(g, [0.55, 0.53, 1.75], [0.34, 0.2, 0.03]);
    pair(g, [0.97, 0.78, 0.38], [0.16, 0.13, 0.2], trim);
    for (const s of SIDES) g.tube([s * 0.4, 0.42, -1.9], [s * 0.4, 0.42, -2.2], 0.08, 0.08, 6, PAL.steel);
    tailStripe(g, 0.5, -2.1, 0.9, paint);

    pair(g, [0.72, 0.88, -1.86], [0.08, 0.27, 0.3], trim);
    g.box([0, 1.1, -1.94], [1.86, 0.12, 0.44], wing);
    arches(g, HUBS, 0.45, [0.975, 1]);
  },
});
