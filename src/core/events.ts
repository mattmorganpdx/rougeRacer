export type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'results';

/** Everything the simulation announces. Presentation modules subscribe; they never mutate sim state. */
export interface GameEvents {
  /**
   * Not emitted for the initial `title`. Pausing works in `countdown` and `racing`, and a paused race can be
   * restarted, so `previous` cannot tell a fresh race from a resume: listen for `gridReset`.
   */
  phase: { phase: GamePhase; previous: GamePhase };
  /**
   * A new car and race have replaced the old ones: on start, retry and quit, just before the `phase` they lead to.
   * Drop anything left over from the race before. An unfinished drift or Showtime has already been ended.
   */
  gridReset: Record<string, never>;
  /** n = 3, 2, 1, then 0 for GO. */
  countdown: { n: number };
  raceStart: Record<string, never>;
  /**
   * `lap` is the lap just completed (1-based). `best` means it beat the track's all-time best lap; the first lap ever
   * driven has nothing to beat, so it does not count.
   */
  lap: { lap: number; lapTime: number; best: boolean; final: boolean };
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
  /** Follows the final `lap`. `bestLap` is this race's best; `record` means a new all-time best total. */
  raceFinish: { totalTime: number; bestLap: number; record: boolean };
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
