import type { GamePhase } from '../core/events';
import type { TrackZone } from '../track/types';

export interface Mix {
  /** Music level, 0..1. */
  music: number;
  /** Music low-pass cutoff, Hz. */
  cutoff: number;
  /** Engine and tyre level, 0..1. */
  car: number;
  /** Showtime layer level, 0..1. */
  chorus: number;
  /** Rival engines, 0..1. */
  rivals: number;
  /** Rivals' Showtime, 0..1. */
  shimmer: number;
  /** Car-to-car contact, 0..1. */
  contact: number;
}

const OPEN = 18000;

const PHASE_MIX: Record<GamePhase, Omit<Mix, 'chorus'>> = {
  title: { music: 0.55, cutoff: OPEN, car: 0, rivals: 0, shimmer: 0, contact: 0 },
  select: { music: 0.55, cutoff: OPEN, car: 0, rivals: 0, shimmer: 0, contact: 0 },
  venue: { music: 0.7, cutoff: OPEN, car: 0, rivals: 0, shimmer: 0, contact: 0 },
  tour: { music: 0.7, cutoff: OPEN, car: 0, rivals: 0, shimmer: 0, contact: 0 },
  bonus: { music: 1, cutoff: OPEN, car: 0, rivals: 0, shimmer: 0, contact: 0 },
  // The music drops out under the start lights and comes back in on GO.
  countdown: { music: 0, cutoff: OPEN, car: 1, rivals: 0.6, shimmer: 0, contact: 0 },
  racing: { music: 1, cutoff: OPEN, car: 1, rivals: 1, shimmer: 1, contact: 1 },
  paused: { music: 0.4, cutoff: 700, car: 0, rivals: 0, shimmer: 0, contact: 0 },
  replay: { music: 0.7, cutoff: OPEN, car: 0.7, rivals: 0.8, shimmer: 0.6, contact: 1 },
  results: { music: 0.55, cutoff: OPEN, car: 0.25, rivals: 0.2, shimmer: 0, contact: 0 },
};

/** The credits have the song to themselves, chorus and all. */
export const CREDITS: Mix = { music: 1, cutoff: OPEN, car: 0, chorus: 1, rivals: 0, shimmer: 0, contact: 0 };

/** In a bonus stage the chorus layer without the Showtime: the tune is there, but it has not got to its big moment. */
const TUNE = 0.45;

/** `tune` is whether there is one in the bonus stage yet. */
export function mixFor(phase: GamePhase, indoors: boolean, showtime: boolean, tune = false): Mix {
  const mix = { ...PHASE_MIX[phase], chorus: 0 };
  if (phase === 'bonus') mix.chorus = showtime ? 1 : tune ? TUNE : 0;
  if (phase !== 'racing') return mix;
  if (showtime) {
    mix.chorus = 1;
    // The player's own moment: the field steps back.
    mix.rivals *= 0.6;
    mix.shimmer = 0;
  }
  if (indoors) {
    mix.music *= 0.8;
    mix.cutoff = showtime ? 4000 : 1500;
  }
  return mix;
}

/** Whether lap fraction `f` is in a zone with a roof on. A zone's `to` may wrap past 1. */
export function isIndoors(zones: readonly TrackZone[] | undefined, f: number): boolean {
  return (zones ?? []).some((z) => z.indoors && ((f >= z.from && f < z.to) || f + 1 < z.to));
}
