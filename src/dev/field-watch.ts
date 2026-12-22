import { createDriver } from '../ai/driver';
import { stepCar } from '../car/physics';
import type { EventBus, GameEvents } from '../core/events';
import type { Game } from '../core/game';
import { STEP } from '../core/loop';
import { createRacers } from '../race/racers';
import type { DriverDef } from '../race/roster';
import type { Track } from '../track/types';

export interface RacerReport {
  id: string;
  /** Grid slot, 1 = pole. */
  grid: number;
  laps: number[];
  /** Seconds from GO to the flag, null if never. */
  finishTime: number | null;
  /** Longest spell below `STUCK_SPEED` between GO and the flag, in seconds. */
  stuck: number;
  /** Seconds spent against a wall. */
  scraping: number;
  /** Metres round the lap of each wall hit. */
  hits: number[];
  drifts: number;
  showtimes: number;
}

const STUCK_SPEED = 2;

/** Keeps a record of every car in a race through `Game`. Create it once the race has started. */
export class FieldWatch {
  /** Player first, then in grid order. */
  readonly racers: RacerReport[];
  readonly contacts: GameEvents['contact'][] = [];
  readonly places: GameEvents['position'][] = [];
  /** Times the car in front was no longer the same one, while the player raced. */
  leadChanges = 0;
  private leader: string | null = null;
  private slow: number[];
  private lapStart: number[];
  private before: { lap: number; finished: boolean; drifting: boolean; showtime: number; wallCooldown: number }[];
  private time = 0;

  constructor(
    private game: Game,
    bus: EventBus,
  ) {
    bus.on('contact', (e) => this.contacts.push(e));
    bus.on('position', (e) => this.places.push(e));
    this.racers = game.racers.map((r) => ({
      id: r.id, grid: r.position, laps: [], finishTime: null, stuck: 0, scraping: 0, hits: [], drifts: 0, showtimes: 0,
    }));
    this.slow = game.racers.map(() => 0);
    this.lapStart = game.racers.map(() => 0);
    this.before = this.snapshot();
  }

  /** Whether there is a rival still to take the flag. */
  get waiting(): boolean {
    return this.game.racers.some((r) => !r.isPlayer && !r.finished);
  }

  /** Call after every `Game.update` from GO. */
  step(): void {
    const { game, before } = this;
    const over = game.phase === 'results';
    this.time += STEP;
    this.before = this.snapshot();
    if (!over) {
      const leader = game.racers.find((r) => r.position === 1)?.id ?? null;
      if (this.leader !== null && leader !== this.leader) this.leadChanges++;
      this.leader = leader;
    }
    game.racers.forEach((r, i) => {
      if (before[i].finished || (r.isPlayer && over && !r.finished)) return;
      const report = this.racers[i];
      if (r.lap > before[i].lap || r.finished) {
        report.laps.push(this.time - this.lapStart[i]);
        this.lapStart[i] = this.time;
      }
      report.finishTime = r.finishTime;
      if (r.car.drifting && !before[i].drifting) report.drifts++;
      if (r.car.showtime > 0 && before[i].showtime === 0) report.showtimes++;
      if (r.car.wallCooldown > before[i].wallCooldown) report.hits.push(r.car.s);
      this.slow[i] = Math.hypot(r.car.vx, r.car.vz) < STUCK_SPEED ? this.slow[i] + STEP : 0;
      report.stuck = Math.max(report.stuck, this.slow[i]);
      const room = game.track.sampleAt(r.car.s).width / 2 - r.spec.halfWidth - Math.abs(r.car.lateral);
      if (room < 0.05) report.scraping += STEP;
    });
  }

  private snapshot() {
    return this.game.racers.map((r) => ({
      lap: r.lap, finished: r.finished, drifting: r.car.drifting, showtime: r.car.showtime, wallCooldown: r.car.wallCooldown,
    }));
  }
}

/** Lap times of a rival with the track to themselves, so without the rubber band. */
export function soloLaps(track: Track, def: DriverDef): number[] {
  const racers = createRacers(track, def, []);
  const [self] = racers;
  const driver = createDriver(def.ai, def.spec, track);
  const laps: number[] = [];
  let last = 0;
  for (let time = 0; laps.length < track.def.laps && time < 600; time += STEP) {
    stepCar(self.car, driver.update({ self, racers, dt: STEP }), def.spec, track, STEP);
    if (self.car.progress < track.length * (laps.length + 1)) continue;
    laps.push(time - last);
    last = time;
  }
  return laps;
}

/** The same cast with different luck. */
export function reseeded(rivals: readonly DriverDef[], seed: number): DriverDef[] {
  return rivals.map((r) => ({ ...r, ai: { ...r.ai, seed: r.ai.seed + seed * 100 } }));
}
