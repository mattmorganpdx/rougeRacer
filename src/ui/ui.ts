import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { InputDevice } from '../core/input';
import type { DriverDef, LiveryId } from '../race/roster';
import { nextVenue } from '../race/venue-pick';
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
import { nextVariant, VenueScreen } from './venue';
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
  private venue: VenueScreen;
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
    this.title = new TitleScreen(ui, openSelect);
    const choices = { select: (id: string) => game.selectDriver(id), dress: (livery: LiveryId) => game.selectLivery(livery), next: () => game.openVenue(), back: quit };
    this.select = new SelectScreen(ui, game, choices, [
      { label: 'GEARS', caps: CAPS.transmission, value: ({ transmission }) => transmission.toUpperCase(), change: () => game.toggleTransmission() },
    ]);
    this.venue = new VenueScreen(ui, game, { select: (id, variant) => game.selectVenue(id, variant), race: start, back: openSelect });
    new ResultsScreen(bus, ui, game, this.timing, { retry: start, venue: () => game.openNextVenue(), drivers: openSelect, title: quit });
    this.pause = new PauseScreen(bus, ui, game, this.timing, {
      resume: () => game.togglePause(),
      restart: start,
      quit,
      toggleSound: () => sound.setMuted(!sound.muted),
    });
    new DriverWipe(bus, ui, game);
  }

  /** Left (-1) or right (1) was pressed: along the line-up, or along the tour. Other screens have nothing to move along. */
  moveAcross(step: -1 | 1): void {
    const { game } = this;
    if (game.phase === 'select') game.selectDriver(neighbour(game.roster, game.driver.id, step));
    if (game.phase === 'venue') game.selectVenue(...nextVenue(game.venues, game, step));
  }

  /** Up (-1) or down (1) was pressed: through the driver's liveries, or the variants of the venue. */
  moveDown(step: -1 | 1): void {
    const { game } = this;
    if (game.phase === 'select') game.selectLivery(nextLivery(game.driver.liveries, game.livery, step));
    if (game.phase === 'venue') game.selectVenue(game.venue.id, nextVariant(game.venue, game.variant, step));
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
    this.venue.update(this.game);
    this.hud.update(this.game);
  }
}
