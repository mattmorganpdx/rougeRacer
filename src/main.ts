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

const bus = new EventBus();
const input = new Input();
const track = buildTrack(neonBoardwalk);
const game = new Game({ track, spec: comet, bus, store: browserStore() });
const renderer = new Renderer(canvas, track, bus);
const ui = new GameUi(bus, uiRoot, game);
const audio = new GameAudio(bus);
const mc = new McDirector(bus, uiRoot);

// For CSS and scripts/shot.mjs.
uiRoot.dataset.phase = game.phase;
bus.on('phase', ({ phase }) => (uiRoot.dataset.phase = phase));

/** From the latest step: `input.read` consumes presses, so rendering must not call it. */
let brake = 0;

startLoop(
  (dt) => {
    const { car, pressed } = input.read(dt);
    if (pressed.confirm) game.confirm();
    if (pressed.pause) game.togglePause();
    if (pressed.back) game.quit();
    game.update(dt, car);
    brake = car.brake;
    if (game.phase !== 'paused') mc.update(dt);
  },
  () => {
    renderer.render(game.car, { brake });
    ui.update();
    audio.update(game.car);
  },
);
