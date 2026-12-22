export interface CarSpec {
  id: string;
  name: string;
  /** m/s */
  maxSpeed: number;
  /** m/s² at standstill, tapering to 0 at maxSpeed. */
  accel: number;
  /** m/s² */
  brake: number;
  /** rad/s of yaw at full lock at low speed. */
  steerRate: number;
  /** How fast velocity re-aligns with heading, 1/s. Higher = grippier. */
  grip: number;
  /** Metres from centre to side, for wall contact. */
  halfWidth: number;
}

export interface CarInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
  showtime: boolean;
}

export interface CarState {
  x: number;
  y: number;
  z: number;
  /** Radians. Forward = (sin θ, 0, cos θ). */
  heading: number;
  vx: number;
  vz: number;
  /** Signed speed along the heading, m/s. */
  speed: number;
  /** Smoothed steering actually applied, -1..1. */
  steer: number;
  /** Track arc-length in [0, length). */
  s: number;
  /** Signed metres right of the centreline. */
  lateral: number;
  /** Unwrapped metres travelled along the track since the start line. Drives lap counting. */
  progress: number;
  drifting: boolean;
  /** Radians between heading and velocity; sign follows the slide direction. */
  driftAngle: number;
  /** Glam Meter, 0..1. */
  glam: number;
  /** Seconds of Showtime boost remaining; 0 when inactive. */
  showtime: number;
}
