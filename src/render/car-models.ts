import type * as THREE from 'three';
import type { CarBody, DriverDef } from '../race/roster';
import { cometModel } from './comet';
import type { V3 } from './geometry';

export type Band = DriverDef['band'];
export type CarColors = DriverDef['colors'];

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
  /** Drawn size in metres from the middle, for the shadow and for keeping corners out of the walls. */
  halfLength: number;
  halfWidth: number;
}

/** Bodies without an entry are drawn as the Comet. */
const MODELS: Partial<Record<CarBody, CarModel>> = {
  wedge: cometModel,
};

export const carModel = (body: CarBody): CarModel => MODELS[body] ?? cometModel;
