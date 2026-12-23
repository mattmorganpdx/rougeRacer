import type { StopDef, TourDef } from './tour';

const BOTH_BANDS = ['glim', 'kit', 'azure', 'shay', 'rev', 'razz', 'moxie', 'squall', 'cortina'];
/** They arrive with the second leg, and stay. */
const ZINGERS = ['ruckus', 'velour', 'fugue'];

/**
 * A stop for these drivers, of whom there is room for nine: `out` sit it out. The player always races: if they are one of `out`,
 * the last of the others makes room.
 */
const stopFor =
  (cast: readonly string[]) =>
  (venue: string, variant: StopDef['variant'], tricks: StopDef['tricks'], out: readonly string[], rest: Partial<StopDef> = {}): StopDef => ({
    venue,
    variant,
    tricks,
    field: [...cast.filter((id) => !out.includes(id)), ...out],
    ...rest,
  });

/** Nine, so that nobody sits out unless the player is a Zinger who has come early. */
const opening = stopFor(BOTH_BANDS);
/** Three too many. Glim and Razz never sit out: a tour is hardly won against somebody who missed a stop of it. */
const stop = stopFor([...ZINGERS, ...BOTH_BANDS]);

/** The tour. A leg is every venue once. The tunings are measured with the bots: see `pnpm playtest tour`. */
export const GLAMOUR_PRIX: TourDef = {
  id: 'glamour-prix',
  name: 'The Glamour Prix',
  encores: 3,
  // The Metronome and the Séance win more tours than the rest, and the Duchess fewer.
  lead: { metronome: 5, seance: 5, duchess: -3 },
  // For a first-timer: whoever knows the way has time to spare in any car.
  clock: { difficulty: { openingAct: 2, headliner: 0, legend: 0 }, car: { sashay: 1, duchess: 1, manifesto: 1 } },
  legs: [
    {
      name: 'The Opening Night',
      rivals: { pace: 0, aggression: 0, station: 0, tail: 0 },
      stops: [
        opening('neon-boardwalk', 'standard', 1, ['squall']),
        opening('galleria-loop', 'standard', 1, ['rev']),
        opening('laser-peak', 'standard', 1, ['kit']),
        opening('backlot-boulevard', 'standard', 1, ['cortina'], { bonus: 'video-1' }),
      ],
    },
    {
      name: 'The Difficult Second Leg',
      rivals: { pace: 0.04, aggression: 0.1, station: 12, tail: 0 },
      stops: [
        // All three of them, and their own song.
        stop('neon-boardwalk', 'night', 2, ['kit', 'rev', 'squall'], { song: 'zingers' }),
        stop('galleria-loop', 'reverse', 2, ['shay', 'cortina', 'velour']),
        stop('laser-peak', 'night', 2, ['kit', 'moxie', 'fugue']),
        stop('backlot-boulevard', 'reverse', 2, ['azure', 'squall', 'ruckus'], { bonus: 'video-2' }),
      ],
    },
    {
      name: 'The Farewell Leg',
      rivals: { pace: 0.08, aggression: 0.2, station: 26, tail: 20 },
      stops: [
        stop('galleria-loop', 'extended', 3, ['rev', 'moxie', 'fugue']),
        stop('laser-peak', 'extended', 3, ['shay', 'cortina', 'velour']),
        stop('backlot-boulevard', 'extended', 3, ['rev', 'moxie', 'ruckus']),
        stop('neon-boardwalk', 'extended', 3, ['kit', 'azure', 'squall']),
      ],
    },
  ],
  difficulties: {
    openingAct: { pace: -0.2, aggression: -0.2, station: -120, tail: -70 },
    headliner: { pace: 0.02, aggression: 0, station: 6, tail: -66 },
    legend: { pace: 0.075, aggression: 0.1, station: 20, tail: -40 },
  },
};
