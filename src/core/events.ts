import type { Grade, Judgement } from '../bonus/types';
import type { LiveryId } from '../race/roster';
import type { TourDifficulty } from '../race/tour';
import type { TrickId, TrickPhase } from '../race/tricks';
import type { Track, VariantId } from '../track/types';
import type { GhostKind, GhostOutcome } from './ghosts';
import type { OptionName } from './options';

/** Free Race is one race anywhere, and Time Attack one against nobody but a ghost; the tour is a string of them, in an order of its own. */
export type GameMode = 'free' | 'timeAttack' | 'tour';

/**
 * `select` is the driver select screen, with the field parked on the grid behind it. After it comes `venue` in Free Race and
 * `tour` in a tour: the hub between its stops, and at the end of it the closing screen. `bonus` is the stage between two legs.
 * `replay` is the race that has just ended once more, from the results and back to them.
 */
export type GamePhase = 'title' | 'select' | 'venue' | 'tour' | 'bonus' | 'countdown' | 'racing' | 'paused' | 'results' | 'replay';

/**
 * Everything the simulation announces. Presentation modules subscribe; they never mutate sim state.
 * Events without a racer id are about the player: rivals drift, hit walls and lap in silence.
 */
export interface GameEvents {
  /**
   * Not emitted for the initial `title`. Pausing works in `countdown`, `racing` and `bonus`, and a paused race can be
   * restarted, so `previous` cannot tell a fresh race from a resume: listen for `gridReset`.
   */
  phase: { phase: GamePhase; previous: GamePhase };
  /**
   * New cars and a new race have replaced the old ones: on start, retry, quit, going back to select and going on to the next
   * venue, just before the `phase` they lead to, into a replay and back out of it, and on every change of driver, livery or venue. Drop anything left over
   * from the race before. An unfinished drift or Showtime has already been ended. `player` is the id of the player's driver, who may be somebody else than
   * last time. `rivals` are the ids of the others on the grid, from pole; if left out, the usual ones for that player.
   */
  gridReset: { player: string; rivals?: readonly string[] };
  /**
   * The highlight on the select screen has moved to this driver, who is now the player: `GameView` and `gridReset` have
   * already caught up. The driver remembered from the last visit is not announced; read `GameView.driver`.
   */
  driverSelected: { id: string };
  /**
   * The highlight on the select screen has moved to this one of the driver's liveries, and the player's car is wearing
   * it. A `locked` one is only being tried on: they will race in the last one they chose that is theirs.
   */
  liverySelected: { driver: string; livery: LiveryId; locked: boolean };
  /**
   * The highlight on the venue screen has moved to this venue and variant, and the field is on the grid there:
   * `GameView` and `gridReset` have already caught up. `track` is `GameView.track`. Going on to the next stop
   * from the results is announced as well, just after the `phase`; the one remembered from the last visit is not. A tour
   * announces its stops in the same way, as it gets to them, and the return to where Free Race was left.
   */
  venueSelected: { venue: string; variant: VariantId; track: Track };
  /** n = 3, 2, 1, then 0 for GO. From the venue screen the 3 comes `TITLE_CARD` seconds into the `countdown` phase, otherwise at once. */
  countdown: { n: number };
  raceStart: Record<string, never>;
  /**
   * `lap` is the lap just completed (1-based). `best` means it beat the track's all-time best lap; the first lap ever
   * driven has nothing to beat, so it does not count. `fastest` means nobody has done a quicker one in this race.
   */
  lap: { lap: number; lapTime: number; best: boolean; fastest: boolean; final: boolean };
  /**
   * `index` is into `TrackDef.checkpoints`; the start line, on non-final laps, is `checkpoints.length`
   * and follows that lap's `lap` event. `bonus` seconds are already on the clock.
   */
  checkpoint: { index: number; bonus: number };
  driftStart: Record<string, never>;
  driftEnd: { duration: number };
  wallHit: { speed: number };
  glamFull: Record<string, never>;
  showtimeStart: Record<string, never>;
  showtimeEnd: Record<string, never>;
  lowTime: { remaining: number };
  timeUp: Record<string, never>;
  /**
   * The player took the flag. Follows the final `lap`. `bestLap` is this race's best; `record` means a new all-time
   * best total. `position` is the final place out of `total`; a solo race is 1 of 1.
   */
  raceFinish: { totalTime: number; bestLap: number; record: boolean; position: number; total: number };

  /**
   * The player has earned a livery for this driver with the race just finished. After its `raceFinish` and the `phase`
   * to results. A first win can earn two, the better one last. Or with a whole tour: after its `tourFinished`.
   */
  unlock: { driver: string; livery: LiveryId };
  /** Somebody can be picked from now on who could not before. Comes at the end of a tour, after `tourFinished`. */
  driverUnlocked: { id: string };

  /** A new tour, before the `phase` to its hub, or the return to one, `resumed`. */
  tourStarted: { driver: string; difficulty: TourDifficulty; resumed: boolean };
  /** The hub is up, for the stop with this index: after the `phase` and `venueSelected`. `rival` is the id of the driver to beat there, null at the first. */
  stopAnnounced: { stop: number; rival: string | null };
  /**
   * A race of the tour has been counted, after the `phase` to results. `points` are the player's; the standings are their
   * places among the drivers. Running out of time is worth nothing, but can still be taken back for an encore.
   */
  stopFinished: { points: number; standingsBefore: number; standingsAfter: number };
  /** The stop is about to be driven again, before its `gridReset`; or somebody is back who left in the middle of it, after `tourStarted`. `left` is without this one. */
  encoreUsed: { left: number };
  /** The closing screen is up: after the `phase`. `cut` if the player ran out of time with no encores left. */
  tourFinished: { place: number; bandPlace: number; cut: boolean };

  /**
   * One of the dirty tricks: `warn` gives it away, it can do something from `active` on, and it is over at `end`. `by` and
   * `target` are racer ids, the target null if it is for nobody in particular; `by` can also be the management (`TrickDef.owner`),
   * or the player. An answer to a trick (`TrickDef.answers`) has no `warn`. `at` is metres round the lap. Where
   * it is from step to step is in `GameView.hazards`.
   */
  trick: { id: TrickId; by: string; target: string | null; phase: TrickPhase; at: number };
  /**
   * What came of it for this racer: anybody at all can be hit, once per trick, and its target can dodge it, as can somebody
   * who goes through it unharmed. `dodged` can also mean that it has gone for a hologram of them.
   */
  trickResult: { id: TrickId; by: string; who: string; result: 'hit' | 'dodged' };

  /** A Music Video is about to be played, from the top: after the `phase`. `again` if it has been seen to its end before. */
  bonusStart: { stage: string; again: boolean };
  /** The car has got to a gate, or failed to. `combo` is with this one. */
  bonusGate: { result: Judgement; lane: number; combo: number };
  /** The end of a bend that asked for a drift. */
  bonusHold: { result: Judgement; combo: number };
  /** Before the `bonusGate` or `bonusHold` that ended it. */
  bonusComboLost: { combo: number };
  /** For a full combo. */
  bonusShowtime: Record<string, never>;
  /** The song has got to the big section. */
  bonusDrop: Record<string, never>;
  /** The song is over. The phase stays `bonus` for the grade. `best` if it beats every one before it, which a first one does. */
  bonusGraded: { stage: string; grade: Grade; best: boolean; points: number; encores: number };

  /** There is a ghost on the grid: after the `gridReset`, before the `countdown`. `driver` is an id; `seconds` is what there is to beat, if it has a time. */
  ghostReady: { kind: GhostKind; driver: string; seconds: number | null };
  /**
   * The player has got to a gate of a race against a ghost: just after its `checkpoint` or `lap`. `seconds` are how far behind the ghost they are, negative
   * for ahead; `gate` as `checkpoint.index`. `final` at the flag.
   */
  split: { seconds: number; gate: number; final: boolean };
  /** The race against it is over, the whole way: after the `phase` to results. `unlocked` if that has brought out a harder one. */
  ghostResult: GhostOutcome;

  /**
   * The player gained or lost places; lower is better. Waits for the new place to hold for a moment, so running side
   * by side is not a stream of these; `Racer.position` is live. `rival` is the id of the one car the player passed or
   * was passed by, or null if there were several.
   */
  position: { position: number; previous: number; total: number; rival: string | null };
  /**
   * Two cars hit each other, at a closing `speed` in m/s. Any two, so filter for the player, who is always `a`.
   * Rate-limited per pair; leaning on each other does not count. `by` is whichever of them ran into the other, or null
   * when it was about as much one as the other.
   */
  contact: { a: string; b: string; speed: number; by: string | null };
  /**
   * The player has changed these of their options, in any phase: `Options` has them already. Not from the simulation, which never
   * hears of it: `transmission` is for the next grid, and the rest is for whoever shows, plays or steers something.
   */
  optionsChanged: { changed: readonly OptionName[] };

  /**
   * Anyone took the flag, the player included (just before their final `lap`). `time` is seconds from GO.
   * Nothing is announced for rivals who finish behind the results screen.
   */
  racerFinish: { id: string; position: number; time: number };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private handlers: { [K in keyof GameEvents]?: Handler<GameEvents[K]>[] } = {};

  on<K extends keyof GameEvents>(type: K, handler: Handler<GameEvents[K]>): () => void {
    const list = (this.handlers[type] ??= []) as Handler<GameEvents[K]>[];
    list.push(handler);
    return () => {
      const i = list.indexOf(handler);
      if (i >= 0) list.splice(i, 1);
    };
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    const list = this.handlers[type] as Handler<GameEvents[K]>[] | undefined;
    if (list) for (const h of [...list]) h(payload);
  }
}
