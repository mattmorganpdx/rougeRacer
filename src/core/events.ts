export type GamePhase = 'title' | 'countdown' | 'racing' | 'paused' | 'results';

/** Everything the simulation announces. Presentation modules subscribe; they never mutate sim state. */
export interface GameEvents {
  phase: { phase: GamePhase; previous: GamePhase };
  /** n = 3, 2, 1, then 0 for GO. */
  countdown: { n: number };
  raceStart: Record<string, never>;
  /** `lap` is the lap just completed (1-based). */
  lap: { lap: number; lapTime: number; best: boolean; final: boolean };
  checkpoint: { index: number; bonus: number };
  driftStart: Record<string, never>;
  driftEnd: { duration: number };
  wallHit: { speed: number };
  glamFull: Record<string, never>;
  showtimeStart: Record<string, never>;
  showtimeEnd: Record<string, never>;
  lowTime: { remaining: number };
  timeUp: Record<string, never>;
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
