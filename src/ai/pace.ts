import type { Racer } from '../race/racers';

/** The most the band slows a driver who is ahead of their station, and speeds up one who is behind it. */
export const EASE = 0.1;
export const PUSH = 0.06;
/** Metres from their station at which most of that is in force. */
const REACH = 70;

/** What the rubber band multiplies a rival's pace by. 1 at their station, and when there is no player to race. */
export function bandScale(self: Readonly<Racer>, racers: readonly Readonly<Racer>[], station: number): number {
  const player = racers.find((r) => r.isPlayer);
  if (!player || player === self) return 1;
  const pull = Math.tanh((self.car.progress - player.car.progress - station) / REACH);
  return 1 - pull * (pull > 0 ? EASE : PUSH);
}
