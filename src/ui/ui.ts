import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { InputDevice } from '../core/input';
import type { DriverDef, LiveryId } from '../race/roster';
import { signature } from './cast';
import { CAPS, el } from './dom';
import { cssColor } from './field';
import { Hud } from './hud';
import { nextLivery } from './livery';
import { PauseScreen } from './pause';
import { ResultsScreen } from './results';
import { neighbour, SelectScreen } from './select';
import { RaceTiming } from './timing';
import { TitleScreen } from './title';
import { DriverWipe } from './wipe';
import './ui.css';

/** The sound switch, as the pause screen needs it. */
export interface SoundControl {
  readonly muted: boolean;
  /** False until the browser lets the page make noise, which takes a key or a click. */
  readonly unlocked: boolean;
  setMuted(muted: boolean): void;
}

/** Every screen, built once. Which of them shows is decided in CSS from `data-phase` on the root. */
export class GameUi {
  private timing = new RaceTiming();
  private title: TitleScreen;
  private select: SelectScreen;
  private hud: Hud;
  private pause: PauseScreen;
  private ui: HTMLElement;
  private driver: DriverDef | null = null;

  constructor(
    bus: EventBus,
    private root: HTMLElement,
    private game: Game,
    private sound: SoundControl,
  ) {
    const ui = (this.ui = el('rr-ui', root));
    const start = () => game.start();
    const quit = () => game.quit();
    this.hud = new Hud(bus, ui, game, this.timing);
    const openSelect = () => game.openSelect();
    this.title = new TitleScreen(ui, game, openSelect);
    const choices = { select: (id: string) => game.selectDriver(id), dress: (livery: LiveryId) => game.selectLivery(livery), race: start, back: quit };
    this.select = new SelectScreen(ui, game, choices, [
      { label: 'GEARS', caps: CAPS.transmission, value: ({ transmission }) => transmission.toUpperCase(), change: () => game.toggleTransmission() },
    ]);
    new ResultsScreen(bus, ui, game, this.timing, { retry: start, drivers: openSelect, title: quit });
    this.pause = new PauseScreen(bus, ui, game, this.timing, {
      resume: () => game.togglePause(),
      restart: start,
      quit,
      toggleSound: () => sound.setMuted(!sound.muted),
    });
    new DriverWipe(bus, ui, game);
  }

  /** Left (-1) or right (1) was pressed. Only the select screen has anything to move along. */
  moveHighlight(step: -1 | 1): void {
    const { phase, roster, driver } = this.game;
    if (phase === 'select') this.game.selectDriver(neighbour(roster, driver.id, step));
  }

  /** Up (-1) or down (1) was pressed. Again only for the select screen, where they go through the driver's liveries. */
  changeLivery(step: -1 | 1): void {
    const { phase, driver, livery } = this.game;
    if (phase === 'select') this.game.selectLivery(nextLivery(driver.liveries, livery, step));
  }

  /** Call once per rendered frame, in every phase. */
  update(device: InputDevice): void {
    const { dataset } = this.root;
    if (dataset.device !== device) dataset.device = device;
    const sound = this.sound.unlocked ? 'on' : 'locked';
    if (dataset.sound !== sound) dataset.sound = sound;
    const { phase, racers, race, driver } = this.game;
    if (driver !== this.driver) {
      this.driver = driver;
      this.ui.dataset.player = driver.band;
      this.ui.style.setProperty('--me', cssColor(signature(driver.colors)));
    }
    // Only these: behind the results the rivals drive on, but `elapsed` has stopped.
    if (phase === 'countdown' || phase === 'racing') this.timing.record(racers, race.elapsed);
    this.pause.update(this.sound.muted);
    this.title.update(this.game);
    this.select.update(this.game);
    this.hud.update(this.game);
  }
}
