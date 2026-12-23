export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A control point of the closed centreline spline. */
export interface TrackNode extends Vec3 {
  /** Road width in metres at this node; falls back to `TrackDef.defaultWidth`. */
  width?: number;
  /** Banking in radians, positive tilts the right edge down. */
  bank?: number;
}

/** A kind of surroundings. Each theme in `render/themes` declares the ones it can dress, and a track uses no others. */
export type ZoneKind = string;

/** A stretch of the lap with its own scenery and lighting. `from`/`to` are lap fractions; `to` may wrap past 1. */
export interface TrackZone {
  kind: ZoneKind;
  from: number;
  to: number;
  /** Under a roof: no sun, no verge, and the music is muffled. */
  indoors?: boolean;
}

/**
 * How the rivals race on a track. The Lumigrams' and the Misfires' cars are balanced on Neon Boardwalk, which does without
 * for them; these make up for what another road does to that. Measured with the bots: see `pnpm balance`.
 */
export interface RivalRules {
  /**
   * 0..1. A rival short of their place by enough for this share of the rubber band's push slides every corner a player
   * would, for the Glam and the kick, and not only those that need it. On a road that is nearly flat out, corner speed
   * alone catches nobody. Never if left out.
   */
  slideFrom?: number;
  /**
   * Metres further up the road that everyone means to be of a player in this car, by `CarSpec.id`; negative is further
   * back. For cars that suit this road better, or worse, than they suit Neon Boardwalk. 0 if left out.
   */
  lead?: Readonly<Record<string, number>>;
}

export interface TrackDef {
  /** `trackId` of the venue and variant: what records are kept under. */
  id: string;
  /** Of the venue, whichever variant this is. */
  name: string;
  /** Id of its look, in `render/themes`. */
  theme: string;
  /** Id of its music, in `audio/songs`. */
  song: string;
  /** Raced after dark. For the theme and the song to act on. */
  night?: boolean;
  /** The standard layout driven the other way. */
  reversed?: boolean;
  laps: number;
  defaultWidth: number;
  /** Closed loop, driven in array order. Node 0 is the start/finish line. */
  nodes: TrackNode[];
  /** Checkpoint positions as fractions of a lap in (0, 1), ascending. The start line is implicit. */
  checkpoints: number[];
  /** Scenery zones for the renderer and audio. Gaps are plain road. */
  zones?: TrackZone[];
  /** Seconds on the clock at race start. */
  startTime: number;
  /** Seconds added at each checkpoint and at the start line. */
  checkpointBonus: number;
  rivals?: RivalRules;
}

export type VariantId = 'standard' | 'reverse' | 'night' | 'extended';

/** What a variant may set for itself instead of taking it from the standard layout. */
export type VariantRules = Partial<Pick<TrackDef, 'laps' | 'startTime' | 'checkpointBonus' | 'checkpoints' | 'rivals'>>;

/** A place to race, with its variants. */
export interface VenueDef {
  id: string;
  name: string;
  /** One line, for the venue screen. */
  blurb: string;
  /** Its `id` and `name` are the venue's. */
  standard: TrackDef;
  /** Every venue can be raced backwards and at night. Its checkpoints are in the direction of travel. */
  reverse?: VariantRules;
  night?: VariantRules;
  /** An alternative route, for venues that have one. */
  extended?: TrackDef;
}

/** The centreline frame at arc-length `s`. `right` is horizontal and unit length. */
export interface TrackSample {
  s: number;
  pos: Vec3;
  tangent: Vec3;
  right: Vec3;
  /** Unit normal of the road surface, including slope and `bank`. */
  up: Vec3;
  width: number;
  /** Radians, positive tilts the right edge down. */
  bank: number;
}

export interface TrackProjection {
  /** Arc-length along the lap, in [0, length). */
  s: number;
  /** Signed metres from the centreline; positive is to the right of travel. */
  lateral: number;
  sample: TrackSample;
}

export interface Track {
  def: TrackDef;
  length: number;
  /** Evenly spaced samples, `sampleSpacing` metres apart. */
  samples: readonly TrackSample[];
  sampleSpacing: number;
  sampleAt(s: number): TrackSample;
  /**
   * Nearest point on the centreline to (x, z), ignoring height. Pass the previous `s` as a hint: it is faster and keeps
   * the result on the same stretch where two parts of the lap run close together.
   */
  project(x: number, z: number, hintS?: number): TrackProjection;
}
