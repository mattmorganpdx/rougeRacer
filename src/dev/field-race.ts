import { createDriver } from '../ai/driver';
import { EventBus, type GameEvents } from '../core/events';
import { Game } from '../core/game';
import { STEP } from '../core/loop';
import type { RaceResult } from '../race/race';
import { type DriverDef, GLIM } from '../race/roster';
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
}

export interface FieldReport {
  /** As shown to the player. */
  result: Readonly<RaceResult>;
  /** Player first, then in grid order. */
  racers: RacerReport[];
  contacts: GameEvents['contact'][];
  places: GameEvents['position'][];
}

const STUCK_SPEED = 2;
/** Seconds after which a race that will not end is abandoned. */
const GIVE_UP = 600;

/**
 * One whole race through the real `Game` with an AI driver standing in for the player, run on behind the results
 * until every rival has finished.
 */
export function raceField(track: Track, rivals: readonly DriverDef[]): FieldReport {
  const bus = new EventBus();
  const game = new Game({ track, spec: GLIM.spec, rivals, bus });
  const player = createDriver(GLIM.ai, GLIM.spec, track);
  const contacts: FieldReport['contacts'] = [];
  const places: FieldReport['places'] = [];
  bus.on('contact', (e) => contacts.push(e));
  bus.on('position', (e) => places.push(e));

  game.start();
  const { racers } = game;
  const reports = racers.map((r) => ({ id: r.id, grid: r.position, laps: [], finishTime: null, stuck: 0, scraping: 0 }) as RacerReport);
  const slow = racers.map(() => 0);
  const lapStart = racers.map(() => 0);
  let time = 0;
  const racing = () => game.phase !== 'results' || racers.some((r) => !r.isPlayer && !r.finished);
  while (time < GIVE_UP && racing()) {
    const { phase } = game;
    const before = racers.map((r) => ({ lap: r.lap, finished: r.finished }));
    game.update(STEP, player.update({ self: racers[0], racers, dt: STEP }));
    if (phase === 'countdown') continue;
    time += STEP;

    racers.forEach((r, i) => {
      if (before[i].finished || (r.isPlayer && phase === 'results')) return;
      const report = reports[i];
      if (r.lap > before[i].lap || r.finished) {
        report.laps.push(time - lapStart[i]);
        lapStart[i] = time;
      }
      report.finishTime = r.finishTime;
      slow[i] = Math.hypot(r.car.vx, r.car.vz) < STUCK_SPEED ? slow[i] + STEP : 0;
      report.stuck = Math.max(report.stuck, slow[i]);
      const room = track.sampleAt(r.car.s).width / 2 - r.spec.halfWidth - Math.abs(r.car.lateral);
      if (room < 0.05) report.scraping += STEP;
    });
  }
  if (!game.lastResult) throw new Error(`The player was still racing after ${GIVE_UP} s`);
  return { result: game.lastResult, racers: reports, contacts, places };
}

/** The same cast in a different grid order for each seed; seed 0 leaves it alone. */
export function shuffledGrid(rivals: readonly DriverDef[], seed: number): DriverDef[] {
  const grid = [...rivals];
  if (seed === 0) return grid;
  let state = seed;
  for (let i = grid.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 2 ** 32) * (i + 1));
    [grid[i], grid[j]] = [grid[j], grid[i]];
  }
  return grid;
}
