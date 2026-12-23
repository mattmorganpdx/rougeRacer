import { GameAudio } from './audio/audio';
import { loadStages } from './bonus';
import type { CarInput } from './car/types';
import { assist } from './core/assist';
import { EventBus } from './core/events';
import { Game } from './core/game';
import { Input } from './core/input';
import { insist } from './core/insist';
import { startLoop } from './core/loop';
import { Options, type OptionValues } from './core/options';
import { McDirector } from './mc/director';
import { roomy } from './race/ghost/room';
import { tidy } from './race/ghost/tidy';
import type { KeyValueStore } from './race/records';
import { ROSTER } from './race/roster';
import { Renderer } from './render/renderer';
import { loadTheme, THEME_IDS, themeNow } from './render/themes';
import { isForFocus } from './ui/dom';
import { GameUi } from './ui/ui';

/** Merely touching `localStorage` throws when the browser blocks site data. */
function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;

/** What the browser knows about what the player would like, until they say so themselves. */
function wishes(): Partial<OptionValues> {
  const asks = (query: string) => window.matchMedia(query).matches;
  const calm = asks('(prefers-reduced-motion: reduce)');
  return { reducedMotion: calm, reducedFlashing: calm, highContrast: asks('(prefers-contrast: more)') };
}

const bus = new EventBus();
const store = roomy(browserStore());
const options = new Options(store, wishes(), bus);
const input = new Input({
  bindings: options.bindings,
  reserved: isForFocus,
  // Nobody has touched anything yet, but there is nothing else to touch.
  device: window.matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keyboard',
});
const game = new Game({ roster: ROSTER, bus, store, options, isReady: ({ def }) => themeNow(def.theme) !== undefined });
const { track, venue, variant } = game;

/** Once there is a venue to show. */
function begin(): void {
  // These follow `venueSelected` from here on.
  const renderer = new Renderer(canvas, track, bus, options);
  const audio = new GameAudio(bus, track, options);
  const ui = new GameUi(bus, uiRoot, game, audio, options, input);
  const mc = new McDirector(bus, uiRoot, { venue: venue.id, variant, laps: track.def.laps, total: game.racers.length }, () => ui.full);

  // For scripts/video.mjs.
  if (import.meta.env.DEV) Object.assign(globalThis, { __game: game, __audio: audio });

  // For CSS, scripts/shot.mjs and scripts/e2e.mjs.
  uiRoot.dataset.phase = game.phase;
  bus.on('phase', ({ phase }) => (uiRoot.dataset.phase = phase));

  // Keys released in another window are never reported, so the car would drive on without its driver.
  window.addEventListener('blur', () => game.pause());
  // A phone that is put away does not always say the first.
  document.addEventListener('visibilitychange', () => document.hidden && game.pause());
  bus.on('optionsChanged', () => (input.bindings = options.bindings));
  // Whoever goes on with Space has not asked for Showtime.
  bus.on('phase', ({ previous }) => previous === 'paused' && input.spend('confirm'));

  /** Whether what `drive` last gave had any help in it. */
  let helped = false;
  /**
   * What the player means, on its way to the car. Whatever comes out is all that the race knows of who is at the wheel (`player.input`),
   * and all that a replay has to go by: hence `tidy`, which has it in as many shades as can be written down.
   */
  const drive = (meant: CarInput): CarInput => {
    if (game.phase !== 'racing') return meant;
    const oneThumb = input.device === 'touch' && options.touchLayout !== 'buttons';
    const help = { steering: options.steeringAssist, accelerate: options.autoAccelerate || oneThumb };
    helped = help.steering !== 'off' || help.accelerate;
    return tidy(assist(meant, game.car, game.player.spec, game.track, help), game.player.input.steer);
  };

  /** From the latest step: `input.read` consumes presses, so rendering must not call it. */
  let brake = 0;

  startLoop(
    (dt) => {
      const { car, pressed } = input.read(dt);
      // First, so that Confirm in the same step is about where the highlight has gone.
      if (pressed.left !== pressed.right) ui.moveAcross(pressed.left ? -1 : 1);
      if (pressed.up !== pressed.down) ui.moveDown(pressed.up ? -1 : 1);
      if (pressed.confirm) ui.confirm();
      if (pressed.pause) ui.pause();
      if (pressed.options) ui.openOptions();
      if (pressed.mute) options.toggle('muted');
      if (pressed.camera) ui.camera();
      if (pressed.retry) ui.retry();
      if (pressed.back) ui.back();
      if (pressed.next) ui.next();
      if (pressed.transmission) ui.toggleOption();
      // The DOM listeners in `GameAudio` cover keys; pad buttons have no events.
      if (input.device === 'pad' && !audio.unlocked && Object.values(pressed).some(Boolean)) audio.wake();
      const driven = drive(car);
      game.update(dt, driven, helped);
      // In a replay it is what was pressed then that counts.
      const shown = game.phase === 'replay' ? game.player.input : driven;
      brake = shown.brake;
      audio.setThrottle(shown.throttle);
      if (game.phase !== 'paused') mc.update(dt);
    },
    () => {
      renderer.render(game.racers, { brake }, game.hazards, game.bonus, game.ghost);
      ui.update(input.device);
      audio.update(game.racers, game.bonus);
      // Once a frame, after its steps, which is when the stage should be where the song is.
      if (audio.songTime !== null) game.hearSong(audio.songTime);
    },
  );

  // The other venues, so that by the time anyone gets to it there is nothing left to wait for.
  for (const id of THEME_IDS) void loadTheme(id);
  void loadStages();
  void insist('ghosts', () => import('./core/ghosts')).then(({ GhostDesk }) => {
    const desk = new GhostDesk(bus, store, ROSTER, game.venues);
    game.attachGhosts(desk);
    ui.attachGhosts(desk);
  });
  mc.onCaption((caption) => audio.speak(caption));
  void insist('voices', () => import('./audio/voices')).then(({ Voices }) => audio.attachVoices(Voices));
}

// Not a top-level await: the themes share code with this file, and may be waiting for it.
void loadTheme(track.def.theme).then(begin);
