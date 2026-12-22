import type { AiProfile } from '../ai/types';
import { type CarRatings, rateCar } from '../car/ratings';
import { bluenote, comet, drizzle, duchess, kickdrum, knuckle, minuet, sashay, tantrum } from '../car/specs';
import type { CarSpec } from '../car/types';

/** Body styles, for `src/render/car-models.ts` to give a shape to. */
export type CarBody =
  | 'wedge'
  | 'hatchback'
  | 'tourer'
  | 'fastback'
  | 'muscle'
  | 'supercar'
  | 'bruiser'
  | 'saloon'
  | 'finned';

/** A car as it is shown to the player. How it drives is in `DriverDef.spec`. */
export interface CarDef {
  name: string;
  body: CarBody;
  /** 1 to 5, worked out from the spec. */
  ratings: CarRatings;
}

/** One of the cast (GDD §2) and what they drive. Any of them can be the player. */
export interface DriverDef {
  /** Stable key, used for `Racer.id` and in events. */
  id: string;
  /** For display. */
  name: string;
  band: 'lumigrams' | 'misfires';
  /** 0xrrggbb. */
  colors: { body: number; accent: number };
  car: CarDef;
  spec: CarSpec;
  /** Used whenever the player is not the one driving. */
  ai: AiProfile;
  /** Where they line up among the rivals: lowest on pole. The player starts last, whoever it is. */
  grid: number;
}

type Entry = Omit<DriverDef, 'car'> & { body: CarBody };

const driver = ({ body, ...def }: Entry): DriverDef => ({
  ...def,
  car: { name: def.spec.name, body, ratings: rateCar(def.spec) },
});

/** Everyone, band by band with its singer first: the order to show them in. For the grid, see `rivalsOf`. */
export const ROSTER: readonly DriverDef[] = [
  driver({
    id: 'glim',
    name: 'Glim',
    band: 'lumigrams',
    colors: { body: 0xff3fa4, accent: 0x2ff3ff },
    body: 'wedge',
    spec: comet,
    ai: { pace: 0.59, aggression: 0.3, drift: 1, line: 0.9, erratic: 0.2, defend: 0, station: 45, seed: 1 },
    grid: 2,
  }),
  driver({
    id: 'kit',
    name: 'Kit',
    band: 'lumigrams',
    colors: { body: 0xffe14d, accent: 0xff1f8f },
    body: 'hatchback',
    spec: minuet,
    ai: { pace: 0.32, aggression: 0.4, drift: 0.5, line: 0.8, erratic: 0.4, defend: 0, station: -170, seed: 9 },
    grid: 9,
  }),
  driver({
    id: 'azure',
    name: 'Azure',
    band: 'lumigrams',
    colors: { body: 0x2f7bff, accent: 0xfff4ff },
    body: 'tourer',
    spec: bluenote,
    ai: { pace: 0.6, aggression: 0.5, drift: 0.2, line: 1, erratic: 0.1, defend: 0, station: 30, seed: 3 },
    grid: 3,
  }),
  driver({
    id: 'shay',
    name: 'Shay',
    band: 'lumigrams',
    colors: { body: 0x9a4dff, accent: 0x52ffc0 },
    body: 'fastback',
    spec: sashay,
    ai: { pace: 0.32, aggression: 0.3, drift: 1, line: 1, erratic: 0.1, defend: 0, station: -85, seed: 7 },
    grid: 7,
  }),
  driver({
    id: 'rev',
    name: 'Rev',
    band: 'lumigrams',
    colors: { body: 0xff8a3c, accent: 0x2ff3ff },
    body: 'muscle',
    spec: kickdrum,
    ai: { pace: 0.48, aggression: 0.6, drift: 0.4, line: 0.85, erratic: 0.2, defend: 0, station: -130, seed: 5 },
    grid: 5,
  }),
  driver({
    id: 'razz',
    name: 'Razz',
    band: 'misfires',
    colors: { body: 0xe8203a, accent: 0xffd23c },
    body: 'supercar',
    spec: tantrum,
    ai: { pace: 0.89, aggression: 1, drift: 0.6, line: 0.85, erratic: 0.7, defend: 0.3, station: 100, seed: 2 },
    grid: 1,
  }),
  driver({
    id: 'moxie',
    name: 'Moxie',
    band: 'misfires',
    colors: { body: 0x3a3352, accent: 0xb6ff3c },
    body: 'bruiser',
    spec: knuckle,
    ai: { pace: 0.86, aggression: 0.9, drift: 0.6, line: 0.8, erratic: 0.2, defend: 1, station: 60, seed: 4 },
    grid: 4,
  }),
  driver({
    id: 'squall',
    name: 'Squall',
    band: 'misfires',
    colors: { body: 0x3fd9b0, accent: 0x7a2cd6 },
    body: 'saloon',
    spec: drizzle,
    ai: { pace: 0.6, aggression: 0.1, drift: 0.6, line: 0.9, erratic: 0.1, defend: 0, station: -65, seed: 8 },
    grid: 8,
  }),
  driver({
    id: 'cortina',
    name: 'Cortina',
    band: 'misfires',
    colors: { body: 0xf0e6ff, accent: 0xb0308c },
    body: 'finned',
    spec: duchess,
    ai: { pace: 0.34, aggression: 0.7, drift: 1, line: 0.9, erratic: 1, defend: 0.2, station: 50, seed: 6 },
    grid: 6,
  }),
];

export const findDriver = (id: string | null | undefined): DriverDef | undefined => ROSTER.find((d) => d.id === id);

/** Everyone but `id`, in grid order from pole. */
export function rivalsOf(id: string, roster: readonly DriverDef[] = ROSTER): DriverDef[] {
  return roster.filter((d) => d.id !== id).sort((a, b) => a.grid - b.grid);
}
