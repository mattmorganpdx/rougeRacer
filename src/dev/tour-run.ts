import { type Grade, loadStages } from '../bonus';
import { EventBus } from '../core/events';
import { Game } from '../core/game';
import { STEP } from '../core/loop';
import { ROSTER } from '../race/roster';
import { TRICKS } from '../race/tricks';
import type { TourDifficulty, TourOutcome, TourState } from '../race/tour';
import { BONUS_BOTS, BonusBot, steerOnly } from './bonus-bot';
import { Bot, PROFILES } from './bot';
import { BotKeyboard, packKeys } from './bot-keys';

// The bonus stages are fetched when they are needed.
await loadStages();

/** One tour to play, as plain data, so that it can be sent to a worker. */
export interface TourJob {
  profile: keyof typeof PROFILES;
  driver: string;
  difficulty: TourDifficulty;
  seed: number;
  /** Stop after this many races. Default when the tour is over. */
  races?: number;
  /** Go on with this one, which is the same driver's, instead of starting one. */
  from?: TourState;
}

/** One go at a stop. */
export interface TourRace {
  /** Index of the stop. */
  stop: number;
  outcome: 'finish' | 'timeUp';
  position: number;
  total: number;
  laps: readonly number[];
  /** Of the player, with what they had after it. */
  points: number;
  standing: number;
  /** Seconds the best rival came in behind the player; negative is ahead. Infinity if none had by then. */
  margin: number;
  /** On the player, by result. */
  tricks: { hit: number; dodged: number };
  /** Tricks of the race, whoever they were for. */
  played: number;
  /** One entry per step from GO, as in `PlaytestReport.keys`. */
  keys: number[];
  events: { t: number; type: string; payload: unknown }[];
}

export interface TourRun {
  races: TourRace[];
  /** Null if it was stopped before it was over. */
  outcome: TourOutcome | null;
  points: number;
  /** Of the best other driver. */
  best: number;
  encoresUsed: number;
  /** Of the Music Videos, in order. */
  grades: Grade[];
}

/** Who plays the Music Videos for each of the bots. */
const DANCERS = { clean: 'keen', grip: 'keen', sloppy: 'sloppy' } as const;

/** Somebody who looks on. */
export interface TourWatch {
  begin(game: Game, bus: EventBus): void;
  /** After every step. */
  step(): void;
  /** Seconds to stay at the hub and on the results. */
  linger: number;
}

/** Steps after which a phase that will not end is an error. */
const GIVE_UP = 600 / STEP;

/**
 * A whole tour through the real `Game` and `Input` with a bot at the keys, who takes every encore there is after running
 * out of time. Like in `playtest`, one that never drifts has a car that cannot. They look out for tricks, each as well as it drives.
 */
export function playTour({ profile, driver, difficulty, seed, races: most = Infinity, from }: TourJob, watch?: TourWatch): TourRun {
  const bot = PROFILES[profile];
  const roster = ROSTER.map((d) => (d.id === driver && bot.driftChance === 0 ? { ...d, spec: { ...d.spec, driftMinSpeed: Infinity } } : { ...d, ai: { ...d.ai, seed: d.ai.seed + seed * 100 } }));
  const bus = new EventBus();
  const store = from && { getItem: (key: string) => (key === 'rouge-racer:career' ? JSON.stringify({ current: from, history: [], begun: from.seed + 1 }) : null), setItem: () => {} };
  const game = new Game({ roster, bus, unlocks: [], store });
  const keyboard = new BotKeyboard();
  const races: TourRace[] = [];
  let encoresUsed = 0;
  const grades: Grade[] = [];
  bus.on('bonusGraded', ({ grade }) => grades.push(grade));
  let race: Pick<TourRace, 'tricks' | 'played' | 'keys' | 'events'>;
  bus.on('gridReset', () => (race = { tricks: { hit: 0, dodged: 0 }, played: 0, keys: [], events: [] }));
  bus.on('encoreUsed', () => encoresUsed++);
  bus.on('trick', ({ id, phase }) => phase === 'active' && !('answers' in TRICKS[id]) && race.played++);
  bus.on('trickResult', ({ who, result }) => who === driver && race.tricks[result]++);
  for (const type of ['checkpoint', 'showtimeStart', 'trick', 'trickResult', 'contact'] as const) bus.on(type, (payload) => race.events.push({ t: game.race.elapsed, type, payload }));

  const until = (phase: Game['phase'], each: () => void) => {
    for (let i = 0; game.phase !== phase; i++) {
      if (i > GIVE_UP) throw new Error(`Stuck in ${game.phase} at ${game.track.def.id} as ${driver}`);
      each();
    }
  };
  const step = (car = keyboard.input.read(STEP).car) => {
    game.update(STEP, car);
    watch?.step();
  };
  const idle = () => step();
  const linger = () => {
    for (let t = 0; t < (watch?.linger ?? 0); t += STEP) idle();
  };
  watch?.begin(game, bus);

  /** From the countdown to the results. */
  const drive = (stop: number) => {
    until('racing', idle);
    const driving = new Bot(game.track, game.player.spec, { ...bot, seed: 1 + seed * 100 + races.length }, driver);
    until('results', () => {
      const keys = driving.update(game.car, STEP, game);
      race.keys.push(packKeys(keys));
      keyboard.press(keys);
      idle();
    });
    keyboard.release();
    const { outcome, position, totalTime: total, lapTimes: laps } = game.lastResult!;
    const { points, position: standing } = game.tour!.standings.find((s) => s.id === driver)!;
    const home = game.racers.slice(1).flatMap((r) => r.finishTime ?? []);
    const margin = home.length > 0 ? Math.min(...home) - total : Infinity;
    races.push({ stop, outcome, position, total, laps, points, standing, margin, ...race });
  };

  if (from) game.resumeTour();
  else game.startTour(driver, difficulty);
  until('tour', idle);
  while (races.length < most && game.tour!.next?.kind === 'stop') {
    const { index } = game.tour!.next;
    linger();
    game.nextStop();
    drive(index);
    while (game.lastResult!.outcome === 'timeUp' && game.canRetry && races.length < most) {
      until('countdown', () => {
        idle();
        game.retry();
      });
      drive(index);
    }
    linger();
    game.openHub();
    const dancer = new BonusBot(BONUS_BOTS[DANCERS[profile]], 1 + seed * 100 + races.length);
    until('tour', () => {
      step(game.bonus && !game.bonus.result ? steerOnly(dancer.update(game.bonus)) : undefined);
      if (game.bonus?.result) game.confirm();
    });
  }
  linger();
  const { standings, outcome } = game.tour!;
  return {
    races,
    outcome,
    points: standings.find((s) => s.id === driver)!.points,
    best: Math.max(...standings.filter((s) => s.id !== driver).map((s) => s.points)),
    encoresUsed,
    grades,
  };
}

/** The same without what takes room, to be sent back from a worker. */
export function summarizeTour(job: TourJob) {
  const { races, ...run } = playTour(job);
  return { ...run, races: races.map(({ stop, outcome, position, margin, tricks, played }) => ({ stop, outcome, position, margin, ...tricks, played })) };
}
