import type * as THREE from 'three';
import type { CarBody, DriverDef } from '../race/roster';
import { bluenote } from './cars/bluenote';
import { comet } from './cars/comet';
import { drizzle } from './cars/drizzle';
import { duchess } from './cars/duchess';
import { kickdrum } from './cars/kickdrum';
import { knuckle } from './cars/knuckle';
import { manifesto } from './cars/manifesto';
import { metronome } from './cars/metronome';
import { minuet } from './cars/minuet';
import { sashay } from './cars/sashay';
import { seance } from './cars/seance';
import { tantrum } from './cars/tantrum';
import type { V3 } from './geometry';
import { PAL } from './palette';

export type Band = DriverDef['band'];
export type CarColors = DriverDef['colors'];

/** Of whatever is lit up for a band. */
export const BAND_LIGHT: Readonly<Record<Band, number>> = { lumigrams: PAL.cyan, misfires: PAL.hotPink, zingers: PAL.orange };

/**
 * The shape of one body style, in the car's own frame: x left, y up, z forward, standing on the road at y 0. Paint and
 * band signature are the driver's, so geometry is built per driver. The wheels themselves are shared by every car.
 */
export interface CarModel {
  /** The painted shell and everything fixed to it. */
  shell(colors: CarColors, band: Band): THREE.BufferGeometry;
  /** Rear lamps in the band's layout, white for tinting. */
  lamps(band: Band): THREE.BufferGeometry;
  /** The band's mark on the tail, lit. */
  mark(band: Band): THREE.BufferGeometry;
  /** Where the brake flares shine from. */
  lampSpots: readonly V3[];
  /** Wheel centres, front pair first. */
  hubs: readonly V3[];
  wheelRadius: number;
  wheelWidth: number;
  /** Drawn size in metres from the middle, for the shadow and for keeping corners out of the walls. */
  halfLength: number;
  halfWidth: number;
}

const MODELS: Record<CarBody, CarModel> = {
  wedge: comet,
  hatchback: minuet,
  tourer: bluenote,
  fastback: sashay,
  muscle: kickdrum,
  supercar: tantrum,
  bruiser: knuckle,
  saloon: drizzle,
  finned: duchess,
  brake: manifesto,
  pickup: metronome,
  teardrop: seance,
};

export const carModel = (body: CarBody): CarModel => MODELS[body];
