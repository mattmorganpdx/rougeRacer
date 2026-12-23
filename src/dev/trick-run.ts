import { racingLine } from '../ai/line';
import { createCar, stepCar } from '../car/physics';
import { EventBus } from '../core/events';
import { Game } from '../core/game';
import { STEP } from '../core/loop';
import { GLAMOUR_PRIX } from '../race/glamour-prix';
import { createRacers, type Racer } from '../race/racers';
import { findDriver, ROSTER } from '../race/roster';
import type { TourDef } from '../race/tour';
import { TrickDirector, type TrickId, type TrickLevel, type TrickOutcome, TRICKS } from '../race/tricks';
import { venueTrack } from '../track/tracks';
import type { VariantId } from '../track/types';
import { Bot, PROFILES } from './bot';
import { BotKeyboard } from './bot-keys';

/** Steps after which a race that will not end is an error. */
const GIVE_UP = 600 / STEP;

type Counts = Record<TrickOutcome, number>;
const none = (): Counts => ({ hit: 0, dodged: 0 });

export interface TrickRaceJob {
  venue: string;
  variant: VariantId;
  level: TrickLevel;
  profile: keyof typeof PROFILES;
  driver: string;
  seed: number;
}

export interface TrickRace {
  outcome: 'finish' | 'timeUp';
  position: number;
  total: number;
  /** By trick: how many there were, what came of them for the player and for the rest, and how many were the player's own. */
  tricks: Partial<Record<TrickId, { played: number; own: number; player: Counts; rivals: Counts }>>;
}

/** One race as the only stop of a tour, which makes it the last, with this many tricks in it. */
export function raceTricks({ venue, variant, level, profile, driver, seed }: TrickRaceJob): TrickRace {
  const bot = PROFILES[profile];
  const tour: TourDef = {
    ...GLAMOUR_PRIX,
    legs: [{ name: '', rivals: GLAMOUR_PRIX.legs[1].rivals, stops: [{ venue, variant, field: ROSTER.map((d) => d.id), tricks: level }] }],
  };
  const roster = ROSTER.map((d) => (d.id === driver && bot.driftChance === 0 ? { ...d, spec: { ...d.spec, driftMinSpeed: Infinity } } : { ...d, ai: { ...d.ai, seed: d.ai.seed + seed * 100 } }));
  const bus = new EventBus();
  const game = new Game({ roster, bus, tour });
  const tricks: TrickRace['tricks'] = {};
  const of = (id: TrickId) => (tricks[id] ??= { played: 0, own: 0, player: none(), rivals: none() });
  bus.on('trick', ({ id, by, phase }) => {
    if (phase !== 'active') return;
    of(id).played++;
    if (by === driver) of(id).own++;
  });
  bus.on('trickResult', ({ id, who, result }) => of(id)[who === driver ? 'player' : 'rivals'][result]++);
  const keyboard = new BotKeyboard();
  const idle = () => game.update(STEP, keyboard.input.read(STEP).car);
  // The tricks of a tour are seeded by how many have been started.
  for (let i = 0; i < seed; i++) {
    game.startTour(driver, 'headliner');
    game.quit();
  }
  game.startTour(driver, 'headliner');
  game.nextStop();
  for (let i = 0; game.phase !== 'racing'; i++) idle();
  const driving = new Bot(game.track, game.player.spec, { ...bot, seed: 1 + seed * 100 }, driver);
  for (let i = 0; game.phase === 'racing'; i++) {
    if (i > GIVE_UP) throw new Error(`Still racing at ${game.track.def.id} as ${driver}`);
    keyboard.press(driving.update(game.car, STEP, game));
    idle();
  }
  const { outcome, position, totalTime: total } = game.lastResult!;
  return { outcome, position, total, tricks };
}

export interface TrickCostJob {
  venue: string;
  variant: VariantId;
  trick: TrickId;
  profile: keyof typeof PROFILES;
  seed: number;
  /** Whether the bot sees them coming. */
  alert: boolean;
}

/** Metres ahead of the player that somebody drives who does nothing else, by the trick they do. */
const LEADS: Partial<Record<TrickId, number>> = { 'cone-spill': 40, slick: 40, feedback: 18, loophole: 25, spotlight: -30 };

/**
 * What a trick costs somebody alone on the road with a culprit who goes exactly as fast as they do and cannot be touched. The same
 * laps with and without, so that all there is between them is the tricks.
 */
export function trickCost({ venue, variant, trick, profile, seed, alert }: TrickCostJob): { seconds: number; count: number } & Counts & { walls: number } {
  const track = venueTrack(venue, variant);
  const def = TRICKS[trick];
  const culprit = findDriver('driver' in def.owner ? def.owner.driver : 'razz')!;
  const { lateral } = racingLine(track, 2.3, 0.9);
  const drive = (tricks: Partial<typeof TRICKS>) => {
    const racers = createRacers(track, findDriver('glim')!, [culprit]) as [Racer, Racer];
    const [player, other] = racers;
    const bus = new EventBus();
    const counts = none();
    let count = 0;
    let walls = 0;
    bus.on('wallHit', () => walls++);
    bus.on('trick', ({ phase }) => phase === 'active' && count++);
    bus.on('trickResult', ({ who, result }) => who === player.id && counts[result]++);
    const director = new TrickDirector({ tricks, track, racers, level: 3, seed, bus });
    const keyboard = new BotKeyboard();
    const bot = new Bot(track, player.spec, { ...PROFILES[profile], alert: alert ? 1 : 0, seed: seed + 1 });
    const end = track.length * track.def.laps;
    let steps = 0;
    for (; player.car.progress < end; steps++) {
      if (steps > GIVE_UP) throw new Error(`Never got round ${track.def.id}`);
      keyboard.press(bot.update(player.car, STEP, { hazards: director.hazards, gadget: null }));
      stepCar(player.car, keyboard.input.read(STEP).car, player.spec, track, STEP, bus);
      const { progress, speed } = player.car;
      const at = progress + LEADS[trick]!;
      const sample = track.sampleAt(at);
      Object.assign(other.car, createCar(track, at, lateral[Math.floor(sample.s / track.sampleSpacing) % lateral.length]), { progress: at, speed });
      director.update(STEP);
    }
    return { seconds: steps * STEP, count, ...counts, walls };
  };
  const [clear, tricked] = [drive({}), drive({ [trick]: def })];
  return { ...tricked, seconds: tricked.seconds - clear.seconds, walls: tricked.walls - clear.walls };
}
