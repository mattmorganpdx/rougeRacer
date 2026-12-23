import type { Racer } from '../race/racers';
import type { RivalRules } from '../track/types';

/** The most the band slows a driver who is ahead of their station, and speeds up one who is behind it. */
export const EASE = 0.17;
export const PUSH = 0.1;
/** Metres from their station at which most of that is in force. */
const REACH = 70;
/** Metres further up the road that everyone means to be of a player in a manual, who has a little more to chase them with. */
const MANUAL_LEAD = 20;

/** What the rubber band multiplies a rival's pace by, on a track with these rules. 1 at their station, and when there is no player to race. */
export function bandScale(self: Readonly<Racer>, racers: readonly Readonly<Racer>[], station: number, { lead: leads }: RivalRules = {}): number {
  const player = racers.find((r) => r.isPlayer);
  if (!player || player === self) return 1;
  const lead = station + (player.car.gear > 0 ? MANUAL_LEAD : 0) + (leads?.[player.spec.id] ?? 0);
  const pull = Math.tanh((self.car.progress - player.car.progress - lead) / REACH);
  return 1 - pull * (pull > 0 ? EASE : PUSH);
}
