export interface CarSpec {
  id: string;
  name: string;
  /** m/s. Full throttle on the flat settles here, or a little above in a manual (`topSpeed`); only Showtime goes further. */
  maxSpeed: number;
  /** m/s² at standstill, tapering to 0 at maxSpeed. */
  accel: number;
  /**
   * Top speed of each gear in a manual, m/s, first gear first. The last has room for Showtime. Ignored by an automatic,
   * which pulls as if it were always in a fair gear.
   */
  gears: readonly number[];
  /** m/s² */
  brake: number;
  /** Fraction of maxSpeed available in reverse. */
  reverseRatio: number;
  /** Rolling resistance off the throttle, m/s². */
  coastDrag: number;
  /** Aerodynamic drag off the throttle, 1/m (deceleration = airDrag × speed²). */
  airDrag: number;

  /** rad/s of yaw at full lock at low speed. */
  steerRate: number;
  /** Speed at which full-lock yaw has halved, m/s. Lower = heavier steering at pace. */
  steerFalloffSpeed: number;
  /** Fraction of yaw lost at maxSpeed on top of the falloff, fading in over the last third of the speed range. */
  understeer: number;
  /** How fast velocity re-aligns with heading, 1/s. Higher = grippier. */
  grip: number;
  /** Fraction of the slide's energy returned as forward speed when gripping, 0..1. Lower = corners cost more speed. */
  gripKeep: number;

  /** Minimum speed to start a drift, m/s. */
  driftMinSpeed: number;
  /** A drift ends below this speed, m/s. */
  driftExitSpeed: number;
  /** Seconds after a lift or brake tap in which steer + throttle still starts a drift. */
  driftWindow: number;
  /** rad/s of yaw at full lock while drifting. */
  driftSteerRate: number;
  /** Extra rad/s of yaw as the rear steps out, fading over the first moments of a drift. */
  driftKick: number;
  /** Replaces `grip` while drifting. Lower = longer, wider slides. */
  driftGrip: number;
  /** Replaces `gripKeep` while drifting. */
  driftKeep: number;
  /** How fast the nose swings back into line once the wheel is released, 1/s. Higher = straighter exits. */
  driftAlign: number;
  /** Hard limit on the slide angle, radians. The car cannot spin past it. */
  driftMaxAngle: number;
  /** The drift ends when the slide angle falls below this, radians. */
  driftEndAngle: number;
  /** Speed gained on a clean exit from a drift of a second or longer, m/s. */
  driftExitKick: number;

  /** Glam per second at driftMaxAngle and maxSpeed. */
  glamRate: number;
  /** Glam lost per wall hit, unless the meter is full. */
  glamWallLoss: number;
  /** Seconds of boost from a full meter. */
  showtimeDuration: number;
  /** Multiplier on maxSpeed during Showtime. */
  showtimeSpeed: number;
  /** Multiplier on accel during Showtime. */
  showtimeAccel: number;

  /** Relative to the Comet's 1. Only matters in contact with other cars: heavier gives way less. */
  mass: number;
  /** Metres from centre to side, for contact with walls and other cars. The same as the drawn body's. */
  halfWidth: number;
  /** Metres from centre to bumper, for contact with other cars. Walls take no notice of it. The same as the drawn body's. */
  halfLength: number;
  /** Fraction of the into-the-wall speed that is bounced back. */
  wallBounce: number;
  /** m/s of along-the-wall speed lost per m/s of into-the-wall speed in a hit. */
  wallScrub: number;
  /** The same for leaning on a wall, which happens afresh every step. */
  wallDrag: number;
  /** How fast a nose pointing into a wall is turned along it, 1/s. */
  wallAlign: number;
}

export interface CarInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
  showtime: boolean;
  /** 1 to change up, -1 to change down, for the one step it is pressed on. Ignored by an automatic. */
  shift?: -1 | 0 | 1;
  /** The player's dirty trick, on the step it is pressed on. The car takes no notice of it. */
  trick?: boolean;
}

export interface CarState {
  x: number;
  y: number;
  z: number;
  /** Radians. Forward = (sin θ, 0, cos θ). */
  heading: number;
  vx: number;
  vz: number;
  /** Signed speed along the heading, m/s. In a drift this is less than the ground speed, hypot(vx, vz). */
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
  /** Radians between heading and velocity; positive in a right-hand drift. 0 when stopped or reversing. */
  driftAngle: number;
  /** Direction of the current drift: 1 right, -1 left, 0 when not drifting. */
  driftSide: number;
  /** Seconds the current drift has lasted; 0 when not drifting. */
  driftTime: number;
  /** Seconds left in which steer + throttle will start a drift. */
  driftReady: number;
  /** Glam Meter, 0..1. */
  glam: number;
  /** Seconds of Showtime boost remaining; 0 when inactive. */
  showtime: number;
  /** Seconds until another wall contact counts as a new hit. */
  wallCooldown: number;
  /** Gear the driver has chosen, from 1; 0 for the whole race in an automatic. */
  gear: number;
  /** Seconds until the gear just chosen takes up the drive. */
  shifting: number;
}
