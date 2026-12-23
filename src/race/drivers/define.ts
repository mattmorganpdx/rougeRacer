import type { AiProfile } from '../../ai/types';
import { type CarRatings, rateCar } from '../../car/ratings';
import type { CarSpec } from '../../car/types';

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
  | 'finned'
  | 'brake'
  | 'pickup'
  | 'teardrop';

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

/** `house` is there from the start; what the others take is in `unlocks.ts`. */
export type LiveryId = 'house' | 'tour' | 'encore' | 'gold';

/** A stage outfit for a car. */
export interface Livery {
  id: LiveryId;
  /** For display, in up to 16 characters. */
  name: string;
  colors: CarColors;
}

export type Band = 'lumigrams' | 'misfires' | 'zingers';

/** One of the cast (GDD §2) and what they drive. Any of them can be the player. */
export interface DriverDef {
  /** Stable key, used for `Racer.id` and in events. */
  id: string;
  /** For display. */
  name: string;
  band: Band;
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

const LIVERY_IDS: readonly LiveryId[] = ['house', 'tour', 'encore', 'gold'];

/** Gold records: the metal, and the black of the disc. A shade that is as easy to tell from every house livery as those are from each other. */
export const GOLD = 0xa88a0c;
export const VINYL = 0x1a0f22;

type Outfit = [name: string, body: number, accent: number, third?: number];

const colorsOf = ([, body, accent, third]: Outfit): CarColors => ({ body, accent, third });

type Entry = Omit<DriverDef, 'car' | 'colors' | 'liveries'> & { body: CarBody; outfits: Record<LiveryId, Outfit> };

export const driver = ({ body, outfits, ...def }: Entry): DriverDef => {
  const liveries = LIVERY_IDS.map((id) => ({ id, name: outfits[id][0], colors: colorsOf(outfits[id]) }));
  return { ...def, colors: liveries[0].colors, liveries, car: { name: def.spec.name, body, ratings: rateCar(def.spec) } };
};
