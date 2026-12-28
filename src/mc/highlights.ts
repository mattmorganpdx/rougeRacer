import type { McCategory } from './types';

/**
 * Every number behind Highlights, to turn if there is still too much talk or has come to be too little. `node scripts/commentary.mjs` measures
 * what comes of it. In seconds, unless it says otherwise.
 */
export const TUNING = {
  /** The silence after a remark. */
  quiet: 6.5,
  /** How much longer it is for every second that the remark took over `long`. */
  quietPerSecond: 1,
  long: 3,
  /** The part of the silence that is kept even for what cannot wait for the end of it (`soon`). */
  breath: 2,
  /** How long nothing has to have been said before there is filler. */
  fillerAfter: 12,
  /** 0..1, how often a `call` may have a reply. All else is one line, the first if it was written as an exchange. */
  replyChance: 0.2,
  /** The longest that one line should take. A longer one is only drawn if there is nothing shorter. */
  brief: 4,
  /** The longest that a line and its reply may take. */
  briefExchange: 7.5,
  /** How long a call can wait for somebody to finish, not counting any silence after that. Knocks have less: see `RULES`. */
  patience: 8,
  /** How soon the same kind of call can come again, from the beginning of one to the beginning of the next. */
  repeatAfter: {
    /** Checkpoints and laps. Less than there is between any two gates, so that none is left out. */
    gate: 10,
    /** Places won and lost. What happens meanwhile is called afterwards, as one. */
    place: 16,
    /** Walls and other cars. */
    knock: 90,
    /** The player's own tricks. */
    own: 45,
    /** Anything else, each by itself. */
    other: 12,
  },
} as const;

export interface Highlight {
  /**
   * `urgent`: no use later, so it does not wait for anything. `call`: waits until it is quiet and has been for a while, and does not get old by that.
   * `soon`: the same, but a short while will do. `filler`: only if it has been quiet for a good while already.
   */
  part: 'urgent' | 'soon' | 'call' | 'filler';
  /** Categories that count as the same kind of call. By default each is a kind by itself. */
  kind?: Exclude<keyof typeof TUNING.repeatAfter, 'other'>;
  /**
   * If there has just been one of its kind: say it `later`, when it will still be true, or `anyway`, instead of any of its kind that is waiting.
   * By default it is left out.
   */
  repeats?: 'later' | 'anyway';
}

/** What waits for a silence to end. */
export const isPatient = (highlight: Highlight | undefined): boolean => highlight?.part === 'call' || highlight?.part === 'soon';

/** All that happens in a race. What is not in here is as it is in Full: the countdown, the finish and what follows it, the menus, and the Music Videos. */
export const HIGHLIGHTS: Partial<Record<McCategory, Highlight>> = {
  raceStart: { part: 'urgent' },
  lowTime: { part: 'soon' },
  trickWarn: { part: 'urgent' },

  trickHit: { part: 'soon' },
  trickDodged: { part: 'soon' },
  trickOwn: { part: 'call', kind: 'own' },
  // These two are the call for the gate on the line as well.
  lapComplete: { part: 'soon', kind: 'gate', repeats: 'anyway' },
  bestLap: { part: 'soon', kind: 'gate', repeats: 'anyway' },
  checkpoint: { part: 'soon', kind: 'gate' },
  finalLap: { part: 'soon' },

  lead: { part: 'call', kind: 'place', repeats: 'later' },
  leadLost: { part: 'call', kind: 'place', repeats: 'later' },
  topThree: { part: 'call', kind: 'place', repeats: 'later' },
  lastPlace: { part: 'call', kind: 'place', repeats: 'later' },
  overtake: { part: 'call', kind: 'place', repeats: 'later' },
  overtaken: { part: 'call', kind: 'place', repeats: 'later' },
  rivalWin: { part: 'call' },
  contact: { part: 'call', kind: 'knock' },
  driftWall: { part: 'call', kind: 'knock' },
  wallHit: { part: 'call', kind: 'knock' },

  firstDrift: { part: 'filler' },
  longDrift: { part: 'filler' },
  glamFull: { part: 'filler' },
  showtime: { part: 'filler' },
  rivalHome: { part: 'filler' },
};
