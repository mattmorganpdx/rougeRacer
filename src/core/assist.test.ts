import { describe, expect, it } from 'vitest';
import type { CarInput } from '../car/types';
import { Bot, PROFILES } from '../dev/bot';
import { BotKeyboard } from '../dev/bot-keys';
import { findDriver } from '../race/roster';
import { venueTrack } from '../track/tracks';
import { AUTHORITY, assist, type Help } from './assist';
import { EventBus } from './events';
import { Game } from './game';
import { STEP } from './loop';

const glim = findDriver('glim')!;
const HELP: Help = { steering: 'strong', accelerate: true };
const IDLE: CarInput = { throttle: 0, brake: 0, steer: 0, showtime: false };

/** A race alone, with a bot that uses only some of its keys. */
function race(venue: string, help: Help, uses: readonly string[], profile = PROFILES.sloppy, onStep: (meant: CarInput, driven: CarInput, game: Game) => void = () => {}) {
  const track = venueTrack(venue, 'standard');
  const bus = new EventBus();
  const keyboard = new BotKeyboard();
  const game = new Game({ track: track.def.id, roster: [glim], bus, unlocks: [] });
  const bot = new Bot(track, glim.spec, profile);
  let walls = 0;
  bus.on('wallHit', () => walls++);
  game.start();
  while (game.phase === 'countdown') game.update(STEP, IDLE);
  while (game.phase === 'racing') {
    const keys = { ...bot.update(game.car, STEP) };
    for (const key of Object.keys(keys) as (keyof typeof keys)[]) keys[key] &&= uses.includes(key);
    keyboard.press(keys);
    const meant = keyboard.input.read(STEP).car;
    const driven = assist(meant, game.car, glim.spec, track, help);
    onStep(meant, driven, game);
    game.update(STEP, driven);
  }
  return { ...game.lastResult!, walls };
}
const ALL = ['left', 'right', 'throttle', 'brake', 'showtime'];

describe('help with driving', () => {
  it('is nothing at all when it is off', () => {
    const { car } = new Game({ roster: [glim], bus: new EventBus() });
    const input = { ...IDLE, steer: 0.3 };
    expect(assist(input, car, glim.spec, venueTrack('neon-boardwalk', 'standard'), { steering: 'off', accelerate: false })).toBe(input);
  });

  it('keeps the gas down but for the brake', () => {
    const { car } = new Game({ roster: [glim], bus: new EventBus() });
    const gas = (brake: number) => assist({ ...IDLE, brake }, car, glim.spec, venueTrack('neon-boardwalk', 'standard'), { steering: 'off', accelerate: true }).throttle;
    expect([gas(0), gas(0.1), gas(1)]).toEqual([1, 1, 0]);
  });

  it.each(['neon-boardwalk', 'galleria-loop', 'laser-peak', 'backlot-boulevard'])('gets somebody who only steers, and badly, to the flag at %s', (venue) => {
    const { outcome, walls } = race(venue, HELP, ['left', 'right']);
    expect(outcome).toBe('finish');
    expect(walls).toBeLessThan(race(venue, { steering: 'off', accelerate: true }, ['left', 'right']).walls * 0.75);
  });

  it('gets there with nobody at the wheel', () => {
    expect(race('neon-boardwalk', HELP, []).outcome).toBe('finish');
  });

  it('keeps a beginner off the walls, more so the stronger it is', () => {
    const [off, light, strong] = (['off', 'light', 'strong'] as const).map((steering) => race('galleria-loop', { steering, accelerate: false }, ALL).walls);
    expect(light).toBeLessThan(off * 0.9);
    expect(strong).toBeLessThan(light);
  });

  it.each(['light', 'strong'] as const)('takes no more of the wheel than %s is allowed, and leaves the pedals alone', (steering) => {
    const { idle, danger } = AUTHORITY[steering];
    race('neon-boardwalk', { steering, accelerate: false }, ALL, PROFILES.sloppy, (meant, driven) => {
      expect(Math.abs(driven.steer)).toBeLessThanOrEqual(1);
      const most = Math.max(idle * (1 - Math.abs(meant.steer)), danger) * (1 + Math.abs(meant.steer));
      expect(Math.abs(driven.steer - meant.steer)).toBeLessThanOrEqual(most + 1e-9);
      expect({ ...driven, steer: 0 }).toEqual({ ...meant, steer: 0 });
    });
  });

  it('never starts a slide by itself', () => {
    let slid = 0;
    race('neon-boardwalk', HELP, [], PROFILES.sloppy, (_meant, _driven, { car }) => (slid += car.drifting ? 1 : 0));
    expect(slid).toBe(0);
  });
});
