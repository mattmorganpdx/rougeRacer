import type { LiveryId } from '../race/roster';
import type { Track, VariantId } from '../track/types';

/** `select` is the driver select screen and `venue` the one after it, with the field parked on the grid behind them. */
export type GamePhase = 'title' | 'select' | 'venue' | 'countdown' | 'racing' | 'paused' | 'results';

/**
 * Everything the simulation announces. Presentation modules subscribe; they never mutate sim state.
 * Events without a racer id are about the player: rivals drift, hit walls and lap in silence.
 */
export interface GameEvents {
  /**
   * Not emitted for the initial `title`. Pausing works in `countdown` and `racing`, and a paused race can be
   * restarted, so `previous` cannot tell a fresh race from a resume: listen for `gridReset`.
   */
  phase: { phase: GamePhase; previous: GamePhase };
  /**
   * New cars and a new race have replaced the old ones: on start, retry, quit, going back to select and going on to the next
   * venue, just before the `phase` they lead to, and on every change of driver, livery or venue. Drop anything left over
   * from the race before. An unfinished drift or Showtime has already been ended. `player` is the id of the player's driver, who may be somebody else than
   * last time; the rest of the roster are the rivals.
   */
  gridReset: { player: string };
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
   * from the results is announced as well, just after the `phase`; the one remembered from the last visit is not.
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
   * to results. A first win can earn two, the better one last.
   */
  unlock: { driver: string; livery: LiveryId };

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
