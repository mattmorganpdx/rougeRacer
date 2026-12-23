import type * as THREE from 'three';
import type { BonusStage } from '../../bonus/types';
import type { ZoneKind } from '../../track/types';
import type { Land, TrackField } from '../field';
import type { V3 } from '../geometry';
import type { Fog } from '../sky';
import type { Steps } from '../steps';

/** The look of a venue: everything on screen but the cars, their effects and SYNTHIA's checkpoint gates. */
export interface Theme {
  /** The kinds of zone it dresses. A test holds every track with this theme to them. */
  zones: readonly ZoneKind[];
  /** The lie of the land, for `TrackField`. */
  land: Land;
  /** For the title and venue screens, which cut from one to the next. */
  flights: readonly Flight[];
  /** Puts the venue up round a track, for the dark if its `def.night` says so. The track may be `def.reversed`. No step may take longer than a few milliseconds: the game goes on in between. */
  build(field: TrackField): Steps<Scenery>;
}

/** A camera flight along the road. */
export interface Flight {
  /** Where it starts: a lap fraction of the standard layout. */
  at: number;
  /** m/s. */
  speed: number;
  /** Metres above the road. */
  height: number;
  /** Metres right of the centreline. */
  lateral: number;
}

export interface Scenery {
  /** Everything there is. Whatever is in here is disposed of with it. */
  root: THREE.Object3D;
  fog: Fog;
  /** Unit direction towards the sun or moon. The select screen's turntable stands in front of it, beyond the lap. */
  sun: V3;
  light: CarLight;
  update(frame: SceneryFrame): void;
}

/** The light on the cars. Scenery has its own baked in. */
export interface CarLight {
  /** Direction it comes from. */
  from: V3;
  key: { color: number; intensity: number };
  /** From all round. */
  hemi: { sky: number; ground: number; intensity: number };
  /** Intensity from all round `s` metres along the lap in an `indoors` zone, where there is no key light. */
  indoors(s: number): number;
}

export interface SceneryFrame {
  /** Seconds, which stop while the game is paused. */
  time: number;
  camera: THREE.Camera;
  /** 0..1, how far into Showtime the player is. */
  excitement: number;
  /** How high to draw the sun, as the y of a unit vector, when the select screen wants it somewhere else; otherwise null. */
  sunHeight: number | null;
  /** The bonus stage that is being played here; null in a race. */
  stage: BonusStage | null;
  /** Nothing may flash (`Options.reducedFlashing`). Only bonus stages go by it so far. */
  calm: boolean;
}
