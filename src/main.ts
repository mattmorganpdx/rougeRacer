import { GameAudio } from './audio/audio';
import { comet } from './car/specs';
import { EventBus } from './core/events';
import { Game } from './core/game';
import { Input } from './core/input';
import { startLoop } from './core/loop';
import { McDirector } from './mc/director';
import type { KeyValueStore } from './race/records';
import { Renderer } from './render/renderer';
import { buildTrack } from './track/build';
import { neonBoardwalk } from './track/tracks/neon-boardwalk';
import { Hud } from './ui/hud';
import { PhaseBanner } from './ui/phase-banner';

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

const bus = new EventBus();
const input = new Input();
const track = buildTrack(neonBoardwalk);
const game = new Game({ track, spec: comet, bus, store: browserStore() });
const renderer = new Renderer(canvas, track);
const hud = new Hud(uiRoot);
const banner = new PhaseBanner(uiRoot);
const audio = new GameAudio(bus);
const mc = new McDirector(bus, uiRoot);

// For CSS and scripts/shot.mjs.
uiRoot.dataset.phase = game.phase;
bus.on('phase', ({ phase }) => (uiRoot.dataset.phase = phase));

// Placeholder menu keys until the UI and gamepad issues land.
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Enter' || e.code === 'Space') game.confirm();
  if (e.code === 'Escape' || e.code === 'KeyP') game.togglePause();
});

startLoop(
  (dt) => {
    game.update(dt, input.read());
    if (game.phase !== 'paused') mc.update(dt);
  },
  () => {
    renderer.render(game.car);
    hud.update(game.car, game.race);
    banner.update(game);
    audio.update(game.car);
  },
);
