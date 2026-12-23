import { gapAlong } from './road';
import type { TrickDef } from './types';

/**
 * SYNTHIA puts on a hologram or two of a Lumigram somebody is after, and lets them have that instead. Not to be
 * mistaken for the encores of a tour, which are another go at a race.
 */
export const synthiaEncore: TrickDef = {
  owner: { band: 'lumigrams' },
  level: 1,
  answers: true,
  advice: 'none',
  warn: 0,
  duration: 3,
  size: { halfLength: 0, halfWidth: 0 },
  trigger({ self, hazards, track }) {
    // Not one they are past already. Nor paperwork: a steward knows who he is writing to.
    const coming = ({ s, halfLength }: (typeof hazards)[number]) => gapAlong(self.car.s, s, track.length) > -halfLength - self.spec.halfLength;
    const threat = hazards.some((h) => h.target === self.id && h.advice === 'avoid' && !h.decoyed && coming(h));
    return threat ? { s: self.car.s, lateral: self.car.lateral, target: null } : null;
  },
  move: (_, { self }) => self.car,
};
