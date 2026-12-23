import type { AiProfile } from './types';

/** What a tour adds to everybody's `AiProfile`, by leg and by difficulty. Less makes them easier to beat. */
export interface RivalTuning {
  pace: number;
  aggression: number;
  /** Metres further up the road for the rubber band to put them, on top of `TrackDef.rivals`. */
  station: number;
  /** The same for those alone whose place is behind the player. It is they who a slow player races. */
  tail: number;
}

/** `AiProfile.grudge` of whoever is the player's rival of the moment. */
export const GRUDGE = 0.35;

const unit = (v: number) => Math.min(1, Math.max(0, v));

/** The profile with all of these added to it. */
export function tuned(profile: AiProfile, tunings: readonly RivalTuning[]): AiProfile {
  const sum = (key: keyof RivalTuning) => tunings.reduce((total, t) => total + t[key], 0);
  return {
    ...profile,
    pace: unit(profile.pace + sum('pace')),
    aggression: unit(profile.aggression + sum('aggression')),
    station: profile.station + sum('station') + (profile.station < 0 ? sum('tail') : 0),
  };
}
