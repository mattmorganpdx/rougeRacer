import type { AiProfile } from '../ai/types';
import { comet } from '../car/specs';
import type { CarSpec } from '../car/types';

/** One of the cast (GDD §2) and what they drive. */
export interface DriverDef {
  /** Stable key, used for `Racer.id` and in events. */
  id: string;
  /** For display. */
  name: string;
  band: 'lumigrams' | 'misfires';
  /** 0xrrggbb. */
  colors: { body: number; accent: number };
  spec: CarSpec;
  /** Used whenever the player is not the one driving. */
  ai: AiProfile;
}

/** Stand-in cars until M3: the Comet with a few numbers moved in the direction of the GDD's car-style column. */
const tuned = (driver: string, changes: Partial<CarSpec>): CarSpec => ({ ...comet, id: `comet-${driver}`, ...changes });

/** The player's driver. */
export const GLIM: DriverDef = {
  id: 'glim',
  name: 'Glim',
  band: 'lumigrams',
  colors: { body: 0xff3fa4, accent: 0x2ff3ff },
  spec: comet,
  ai: { pace: 0.8, aggression: 0.3 },
};

/** The other eight, in grid order from pole. */
export const RIVALS: readonly DriverDef[] = [
  {
    id: 'razz',
    name: 'Razz',
    band: 'misfires',
    colors: { body: 0xe8203a, accent: 0xffd23c },
    // Top speed, poor handling
    spec: tuned('razz', { maxSpeed: 60, steerRate: 1.5, grip: 5.5 }),
    ai: { pace: 0.85, aggression: 1 },
  },
  {
    id: 'azure',
    name: 'Azure',
    band: 'lumigrams',
    colors: { body: 0x2f7bff, accent: 0xfff4ff },
    // Grip, top speed
    spec: tuned('azure', { maxSpeed: 59.5, accel: 11.5, grip: 6.8 }),
    ai: { pace: 0.8, aggression: 0.5 },
  },
  {
    id: 'moxie',
    name: 'Moxie',
    band: 'misfires',
    colors: { body: 0x3a3352, accent: 0xb6ff3c },
    // Heavy bruiser
    spec: tuned('moxie', { mass: 1.4, accel: 11.5, steerRate: 1.55 }),
    ai: { pace: 0.7, aggression: 0.9 },
  },
  {
    id: 'rev',
    name: 'Rev',
    band: 'lumigrams',
    colors: { body: 0xff8a3c, accent: 0x2ff3ff },
    // Heavy, fast acceleration
    spec: tuned('rev', { mass: 1.25, accel: 13.5, maxSpeed: 57 }),
    ai: { pace: 0.65, aggression: 0.6 },
  },
  {
    id: 'cortina',
    name: 'Cortina',
    band: 'misfires',
    colors: { body: 0xf0e6ff, accent: 0xb0308c },
    // Drift
    spec: tuned('cortina', { driftSteerRate: 1.4, driftMaxAngle: 0.9, grip: 5.7 }),
    ai: { pace: 0.6, aggression: 0.7 },
  },
  {
    id: 'shay',
    name: 'Shay',
    band: 'lumigrams',
    colors: { body: 0x9a4dff, accent: 0x52ffc0 },
    // Drift specialist
    spec: tuned('shay', { driftSteerRate: 1.4, driftKeep: 0.93, glamRate: 0.4, maxSpeed: 57.5 }),
    ai: { pace: 0.55, aggression: 0.3 },
  },
  {
    id: 'squall',
    name: 'Squall',
    band: 'misfires',
    colors: { body: 0x3fd9b0, accent: 0x7a2cd6 },
    // Balanced
    spec: tuned('squall', {}),
    ai: { pace: 0.45, aggression: 0.1 },
  },
  {
    id: 'kit',
    name: 'Kit',
    band: 'lumigrams',
    colors: { body: 0xffe14d, accent: 0xff1f8f },
    // Light, twitchy
    spec: tuned('kit', { mass: 0.85, accel: 12.5, maxSpeed: 57, steerRate: 1.75 }),
    ai: { pace: 0.4, aggression: 0.4 },
  },
];

/** Everyone, player first. */
export const ROSTER: readonly DriverDef[] = [GLIM, ...RIVALS];
