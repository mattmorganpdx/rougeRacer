/** Particles that can be alive at once, player's and everyone else's kept apart. */
export const PLAYER_SLOTS = 360;
export const RIVAL_SLOTS = 360;

/** Longest a particle lives, seconds. */
export const SMOKE_LIFE = 0.8;
export const STAR_LIFE = 1.2;
/** Slots of the rivals' share left alone for contact sparks. */
export const RIVAL_SPARKS = 60;

/** Particles per second from one close rival with nobody to share with. */
const RIVAL_SMOKE = 90;
const RIVAL_STARS = 50;
const NEAR = 25;
/** Metres beyond which a rival's effects are not worth drawing. */
export const FX_RANGE = 130;

/** Hands out the slots of one share in turn, so a new particle only ever replaces the oldest of its own share. */
export class SlotRing {
  private next = 0;

  constructor(
    private first: number,
    private size: number,
  ) {}

  take(): number {
    const slot = this.first + this.next;
    this.next = (this.next + 1) % this.size;
    return slot;
  }
}

export interface FxDemand {
  drifting: boolean;
  showtime: boolean;
  /** Metres from the camera. */
  distance: number;
}

export interface FxRate {
  /** Particles per second. */
  smoke: number;
  stars: number;
}

/**
 * What each rival may emit. Distant ones get less, and if all of them together would still outrun the rivals' share,
 * everyone is cut back alike, so nobody's smoke is cut short by somebody else's.
 */
export function shareFx(rivals: readonly FxDemand[]): FxRate[] {
  const wanted = rivals.map(({ drifting, showtime, distance }): FxRate => {
    const weight = distance > FX_RANGE ? 0 : 1 - 0.6 * Math.min(1, Math.max(0, (distance - NEAR) / (FX_RANGE - NEAR)));
    return { smoke: drifting ? RIVAL_SMOKE * weight : 0, stars: showtime ? RIVAL_STARS * weight : 0 };
  });
  const alive = wanted.reduce((sum, { smoke, stars }) => sum + smoke * SMOKE_LIFE + stars * STAR_LIFE, 0);
  const cut = Math.min(1, (RIVAL_SLOTS - RIVAL_SPARKS) / Math.max(1, alive));
  return wanted.map(({ smoke, stars }) => ({ smoke: smoke * cut, stars: stars * cut }));
}
