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

export type ZoneKind = 'stage' | 'beach' | 'city' | 'tunnel' | 'hill';

/** A stretch of the lap with its own scenery and lighting. `from`/`to` are lap fractions; `to` may wrap past 1. */
export interface TrackZone {
  kind: ZoneKind;
  from: number;
  to: number;
}

export interface TrackDef {
  id: string;
  name: string;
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
