import { GameAudio } from './audio/audio';
import { createCar, stepCar } from './car/physics';
import { comet } from './car/specs';
import { EventBus } from './core/events';
import { Input } from './core/input';
import { startLoop } from './core/loop';
import { McDirector } from './mc/director';
import { Race } from './race/race';
import { Renderer } from './render/renderer';
import { buildTrack } from './track/build';
import { neonBoardwalk } from './track/tracks/neon-boardwalk';
import { Hud } from './ui/hud';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;

const bus = new EventBus();
const input = new Input();
const track = buildTrack(neonBoardwalk);
const car = createCar(track);
const race = new Race(track, bus);
const renderer = new Renderer(canvas, track);
const hud = new Hud(uiRoot);
const audio = new GameAudio(bus);
const mc = new McDirector(bus, uiRoot);

startLoop(
  (dt) => {
    stepCar(car, input.read(), comet, track, dt, bus);
    race.update(dt, car);
    mc.update(dt);
  },
  () => {
    renderer.render(car);
    hud.update(car, race.state);
    audio.update(car);
  },
);
