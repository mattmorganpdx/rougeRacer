import type { StopDef, TourDef } from './tour';

/** The two bands, in any order. A race has room for nine, so a tenth here only races in place of somebody who does not. */
const BOTH_BANDS = ['glim', 'kit', 'azure', 'shay', 'rev', 'razz', 'moxie', 'squall', 'cortina'];

const stop = (venue: string, variant: StopDef['variant'], tricks: StopDef['tricks'], rest: Partial<StopDef> = {}): StopDef => ({
  venue,
  variant,
  tricks,
  field: BOTH_BANDS,
  ...rest,
});

/** The tour. A leg is every venue once. The tunings are measured with the bots: see `pnpm playtest tour`. */
export const GLAMOUR_PRIX: TourDef = {
  id: 'glamour-prix',
  name: 'The Glamour Prix',
  encores: 3,
  legs: [
    {
      name: 'The Opening Night',
      rivals: { pace: 0, aggression: 0, station: 0, tail: 0 },
      stops: [
        stop('neon-boardwalk', 'standard', 1),
        stop('galleria-loop', 'standard', 1),
        stop('laser-peak', 'standard', 1),
        stop('backlot-boulevard', 'standard', 1, { bonus: 'video-1' }),
      ],
    },
    {
      name: 'The Difficult Second Leg',
      rivals: { pace: 0.04, aggression: 0.1, station: 12, tail: 0 },
      stops: [
        stop('neon-boardwalk', 'night', 2),
        stop('galleria-loop', 'reverse', 2),
        stop('laser-peak', 'night', 2),
        stop('backlot-boulevard', 'reverse', 2, { bonus: 'video-2' }),
      ],
    },
    {
      name: 'The Farewell Leg',
      rivals: { pace: 0.08, aggression: 0.2, station: 26, tail: 0 },
      stops: [
        stop('galleria-loop', 'extended', 3),
        stop('laser-peak', 'extended', 3),
        stop('backlot-boulevard', 'extended', 3),
        stop('neon-boardwalk', 'extended', 3),
      ],
    },
  ],
  difficulties: {
    openingAct: { pace: -0.12, aggression: -0.2, station: -110, tail: -40 },
    headliner: { pace: 0, aggression: 0, station: 0, tail: -60 },
    legend: { pace: 0.08, aggression: 0.1, station: 22, tail: -40 },
  },
};
