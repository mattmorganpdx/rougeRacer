import { synthiaEncore } from './synthia-encore';
import type { TrickDef } from './types';

/** Of the speed of whoever has just had a bunch of flowers land on the windscreen. */
const KEPT = 0.88;

/**
 * The Zingers send flowers to both sides. Whatever was after one of them is given the first bunch and goes no further, as with
 * SYNTHIA's Encore; whoever did it gets the other, and has to look round it for a moment.
 */
export const bouquet: TrickDef = {
  ...synthiaEncore,
  owner: { band: 'zingers' },
  level: 2,
  returned(car) {
    car.vx *= KEPT;
    car.vz *= KEPT;
  },
};
