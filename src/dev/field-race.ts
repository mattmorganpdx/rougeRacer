import { createDriver } from '../ai/driver';
import { EventBus } from '../core/events';
import { Game } from '../core/game';
import { STEP } from '../core/loop';
import type { RaceResult } from '../race/race';
import { type DriverDef, GLIM } from '../race/roster';
import type { Track } from '../track/types';
import { FieldWatch } from './field-watch';

export interface FieldReport extends Pick<FieldWatch, 'racers' | 'contacts' | 'places' | 'leadChanges'> {
  /** As shown to the player. */
  result: Readonly<RaceResult>;
}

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
  game.start();
  const watch = new FieldWatch(game, bus);
  const { racers } = game;
  let time = 0;
  while (time < GIVE_UP && (game.phase !== 'results' || watch.waiting)) {
    const { phase } = game;
    game.update(STEP, player.update({ self: racers[0], racers, dt: STEP }));
    if (phase === 'countdown') continue;
    time += STEP;
    watch.step();
  }
  if (!game.lastResult) throw new Error(`The player was still racing after ${GIVE_UP} s`);
  const { racers: reports, contacts, places, leadChanges } = watch;
  return { result: game.lastResult, racers: reports, contacts, places, leadChanges };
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
