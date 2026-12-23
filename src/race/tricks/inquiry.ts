import type { Track } from '../../track/types';
import type { TrickContext, TrickDef } from './types';

/** Seconds off the next checkpoint. */
const FINE = 5;
/** Seconds of it that a second of sliding wins back. */
const CHARM = 1.25;
const WARN = 3;
/** Seconds there have to be from the announcement to the checkpoint, so that there is a corner to slide in. */
const NOTICE = 11;

/** Metres to the next checkpoint or start line that puts time on the clock, or Infinity if there are none left. */
export function toCheckpoint({ def, length }: Track, progress: number): number {
  const lap = Math.floor(progress / length);
  const next = [lap, lap + 1].flatMap((l) => [...def.checkpoints, 1].map((f) => (l + f) * length)).find((at) => at > progress);
  return next === undefined || next >= def.laps * length ? Infinity : next - progress;
}

const over = ({ self, racers, track }: TrickContext) => {
  const leader = racers.find((r) => r.position === 1);
  // Only the player has a clock, and he does not pay to have his own band looked into.
  if (!leader?.isPlayer || leader.driver.band === self.driver.band) return null;
  const left = toCheckpoint(track, leader.car.progress);
  return left !== Infinity && left > leader.car.speed * NOTICE ? leader : null;
};

/**
 * Derek Payola has a word with a steward, who finds something to look into about the car in the lead: the next checkpoint
 * is worth less. Unless they put on a show first: every slide on the way there takes something off it, and Showtime all of it. A steward
 * who is clapping is not writing.
 */
export const inquiry: TrickDef = {
  owner: { office: 'derek', for: 'misfires' },
  level: 3,
  finale: true,
  advice: 'none',
  warn: WARN,
  duration: 60,
  size: { halfLength: 0, halfWidth: 0 },
  trigger(ctx) {
    const target = over(ctx);
    return target && { s: target.car.s, lateral: target.car.lateral, target: target.id };
  },
  move(hazard, { racers }) {
    return racers.find((r) => r.id === hazard.target)?.car ?? hazard;
  },
  judge({ car }, clock, { first, dt }) {
    if (first) clock.fine = FINE;
    // The checkpoint has had it.
    if (clock.fine === 0) return 'hit';
    if (car.drifting) clock.fine = Math.max(0, clock.fine - CHARM * dt);
    return car.showtime > 0 || clock.fine === 0 ? 'dodged' : null;
  },
};
