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

/** 0xrrggbb. */
export interface CarColors {
  body: number;
  accent: number;
  /** Each model has its own place for it, and makes do with the other two without. */
  third?: number;
}

/** `house` is there from the start; what the others take is in `wardrobe.ts`. */
export type LiveryId = 'house' | 'tour' | 'encore';

/** A stage outfit for a car. */
export interface Livery {
  id: LiveryId;
  /** For display, in up to 16 characters. */
  name: string;
  colors: CarColors;
}

/** One of the cast (GDD §2) and what they drive. Any of them can be the player. */
export interface DriverDef {
  /** Stable key, used for `Racer.id` and in events. */
  id: string;
  /** For display. */
  name: string;
  band: 'lumigrams' | 'misfires';
  /** What the car is wearing: the house livery in the roster and on every rival. For the player, see `Wardrobe.dress`. */
  colors: CarColors;
  /** One of each `LiveryId`, in that order. */
  liveries: readonly Livery[];
  car: CarDef;
  spec: CarSpec;
  /** Used whenever the player is not the one driving. */
  ai: AiProfile;
  /** Where they line up among the rivals: lowest on pole. The player starts last, whoever it is. */
  grid: number;
}

const LIVERY_IDS: readonly LiveryId[] = ['house', 'tour', 'encore'];

type Outfit = [name: string, body: number, accent: number, third?: number];

const colorsOf = ([, body, accent, third]: Outfit): CarColors => ({ body, accent, third });

type Entry = Omit<DriverDef, 'car' | 'colors' | 'liveries'> & { body: CarBody; outfits: Record<LiveryId, Outfit> };

const driver = ({ body, outfits, ...def }: Entry): DriverDef => {
  const liveries = LIVERY_IDS.map((id) => ({ id, name: outfits[id][0], colors: colorsOf(outfits[id]) }));
  return { ...def, colors: liveries[0].colors, liveries, car: { name: def.spec.name, body, ratings: rateCar(def.spec) } };
};

/**
 * Everyone, band by band with its singer first: the order to show them in. For the grid, see `rivalsOf`. A livery's body
 * has to be as easy to tell from each rival's as the house liveries are from each other.
 */
export const ROSTER: readonly DriverDef[] = [
  driver({
    id: 'glim',
    name: 'Glim',
    band: 'lumigrams',
    outfits: {
      house: ['Showstopper', 0xff3fa4, 0x2ff3ff],
      tour: ['After Hours', 0x3b1fb0, 0xff3fa4, 0x2ff3ff],
      encore: ['Hologram', 0x2cc0ff, 0xff3fa4, 0x7a2cd6],
    },
    body: 'wedge',
    spec: comet,
    ai: { pace: 0.59, aggression: 0.3, drift: 1, line: 0.9, erratic: 0.2, defend: 0, station: 45, seed: 1 },
    grid: 2,
  }),
  driver({
    id: 'kit',
    name: 'Kit',
    band: 'lumigrams',
    outfits: {
      house: ['Lemon Fizz', 0xffe14d, 0xff1f8f],
      tour: ['Travel Sick', 0x8ede10, 0xfff4ff, 0x9a4dff],
      encore: ['Hit Single', 0xc9a2ff, 0xffe14d, 0xff1f8f],
    },
    body: 'hatchback',
    spec: minuet,
    ai: { pace: 0.23, aggression: 0.4, drift: 0.5, line: 0.8, erratic: 0.4, defend: 0, station: -170, seed: 9 },
    grid: 9,
  }),
  driver({
    id: 'azure',
    name: 'Azure',
    band: 'lumigrams',
    outfits: {
      house: ['True Blue', 0x2f7bff, 0xfff4ff],
      tour: ['Bare Metal', 0x98a2bc, 0xff8a3c, 0x3a3352],
      encore: ['Twelve Bar', 0x1c35b4, 0xffd23c, 0x2ff3ff],
    },
    body: 'tourer',
    spec: bluenote,
    ai: { pace: 0.56, aggression: 0.5, drift: 0.2, line: 1, erratic: 0.1, defend: 0, station: 30, seed: 3 },
    grid: 3,
  }),
  driver({
    id: 'shay',
    name: 'Shay',
    band: 'lumigrams',
    outfits: {
      house: ['Ultraviolet', 0x9a4dff, 0x52ffc0],
      tour: ['Swatch Book', 0x0f8f9a, 0xff7a6a, 0xffe14d],
      encore: ['Last Look', 0x9a1f8f, 0x52ffc0, 0xffd23c],
    },
    body: 'fastback',
    spec: sashay,
    ai: { pace: 0.35, aggression: 0.3, drift: 1, line: 1, erratic: 0.1, defend: 0, station: -85, seed: 7 },
    grid: 7,
  }),
  driver({
    id: 'rev',
    name: 'Rev',
    band: 'lumigrams',
    outfits: {
      house: ['Backbeat', 0xff8a3c, 0x2ff3ff],
      tour: ['Drum-Off', 0x86104f, 0xfff0d8, 0xffb02e],
      encore: ['Quarter Mile', 0x23a03a, 0xffe14d, 0xfff4ff],
    },
    body: 'muscle',
    spec: kickdrum,
    ai: { pace: 0.39, aggression: 0.6, drift: 0.4, line: 0.85, erratic: 0.2, defend: 0, station: -130, seed: 5 },
    grid: 5,
  }),
  driver({
    id: 'razz',
    name: 'Razz',
    band: 'misfires',
    outfits: {
      house: ['Front Row', 0xe8203a, 0xffd23c],
      tour: ['Old Money', 0x0f6a44, 0xe8c25a, 0x6a1230],
      encore: ['New Money', 0x150c22, 0xffc21c, 0xff2fa0],
    },
    body: 'supercar',
    spec: tantrum,
    ai: { pace: 0.89, aggression: 1, drift: 0.6, line: 0.85, erratic: 0.7, defend: 0.3, station: 108, seed: 2 },
    grid: 1,
  }),
  driver({
    id: 'moxie',
    name: 'Moxie',
    band: 'misfires',
    outfits: {
      house: ['Blackout', 0x3a3352, 0xb6ff3c],
      tour: ['Unmarked', 0x1b6a8c, 0xfff4ff, 0xe3122f],
      encore: ['Loophole', 0x90ea10, 0x1a1030, 0xff3fa4],
    },
    body: 'bruiser',
    spec: knuckle,
    ai: { pace: 0.86, aggression: 0.9, drift: 0.6, line: 0.8, erratic: 0.2, defend: 1, station: 60, seed: 4 },
    grid: 4,
  }),
  driver({
    id: 'squall',
    name: 'Squall',
    band: 'misfires',
    outfits: {
      house: ['Light Drizzle', 0x3fd9b0, 0x7a2cd6],
      tour: ['Silver Lining', 0x7a86a8, 0xf4f6ff, 0x3fd9b0],
      encore: ['Sunny Spell', 0x74c4ff, 0xffe14d, 0xff8a3c],
    },
    body: 'saloon',
    spec: drizzle,
    ai: { pace: 0.56, aggression: 0.1, drift: 0.6, line: 0.9, erratic: 0.1, defend: 0, station: -65, seed: 8 },
    grid: 8,
  }),
  driver({
    id: 'cortina',
    name: 'Cortina',
    band: 'misfires',
    outfits: {
      house: ['Faded Ermine', 0xf0e6ff, 0xb0308c],
      tour: ['High Tea', 0xffa8c4, 0x1f9e8c, 0xfff4e0],
      encore: ['Crown Jewels', 0x6a1f9a, 0xffd23c, 0x1fb07a],
    },
    body: 'finned',
    spec: duchess,
    ai: { pace: 0.28, aggression: 0.7, drift: 1, line: 0.9, erratic: 1, defend: 0.2, station: 50, seed: 6 },
    grid: 6,
  }),
];

export const findDriver = (id: string | null | undefined): DriverDef | undefined => ROSTER.find((d) => d.id === id);

/** Everyone but `id`, in grid order from pole. */
export function rivalsOf(id: string, roster: readonly DriverDef[] = ROSTER): DriverDef[] {
  return roster.filter((d) => d.id !== id).sort((a, b) => a.grid - b.grid);
}
