import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { InputDevice } from '../core/input';
import type { Options } from '../core/options';
import type { DriverDef, LiveryId } from '../race/roster';
import { nextVenue } from '../race/venue-pick';
import { signature } from './cast';
import { CAPS, el } from './dom';
import { cssColor } from './field';
import { Hud } from './hud';
import { nextLivery } from './livery';
import { PauseScreen, TIMING_STEP } from './pause';
import { ResultsScreen } from './results';
import { neighbour, SelectScreen } from './select';
import { RaceTiming } from './timing';
import { TitleScreen } from './title';
import { TourEnd } from './tour-end';
import { TourHub } from './tour-hub';
import { nextVariant, VenueScreen } from './venue';
import { VideoScreen } from './video';
import { DriverWipe } from './wipe';
import './ui.css';
import './tour.css';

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
  private hub: TourHub;
  private end: TourEnd;
  private hud: Hud;
  private pause: PauseScreen;
  private video: VideoScreen;
  private ui: HTMLElement;
  private driver: DriverDef | null = null;

  constructor(
    bus: EventBus,
    private root: HTMLElement,
    private game: Game,
    private sound: SoundControl,
    private options: Options,
  ) {
    const ui = (this.ui = el('rr-ui', root));
    const start = () => game.start();
    const retry = () => game.retry();
    const quit = () => game.quit();
    this.hud = new Hud(bus, ui, game, this.timing, options);
    const openSelect = () => game.openSelect();
    this.title = new TitleScreen(bus, ui, { resume: () => game.resumeTour(), freeRace: openSelect, newTour: () => game.openSelect('tour'), video: (stage) => game.playVideo(stage) });
    const choices = { select: (id: string) => game.selectDriver(id), dress: (livery: LiveryId) => game.selectLivery(livery), next: () => game.confirm(), back: quit, harder: () => game.cycleDifficulty() };
    this.select = new SelectScreen(ui, game, choices, [
      { label: 'GEARS', caps: CAPS.transmission, value: ({ transmission }) => transmission.toUpperCase(), change: () => game.toggleTransmission() },
    ]);
    this.venue = new VenueScreen(ui, game, { select: (id, variant) => game.selectVenue(id, variant), race: start, back: openSelect, toggleTricks: () => game.toggleTricks() });
    this.hub = new TourHub(bus, ui, { race: () => game.nextStop(), abandon: () => game.abandonTour(), title: quit });
    this.end = new TourEnd(bus, ui, game, { title: quit });
    new ResultsScreen(bus, ui, game, this.timing, { retry, venue: () => game.openNextVenue(), drivers: openSelect, title: quit, onward: () => game.openHub() });
    this.pause = new PauseScreen(bus, ui, game, this.timing, {
      resume: () => game.togglePause(),
      restart: retry,
      quit,
      toggleSound: () => sound.setMuted(!sound.muted),
      skip: () => game.next(),
      toggleFlashing: () => options.toggleFlashing(),
      adjustTiming: (ms) => options.adjustTiming(ms),
    });
    this.video = new VideoScreen(bus, ui, game, { onward: () => game.confirm(), again: retry, title: quit });
    new DriverWipe(bus, ui, game);
  }

  /** Confirm was pressed. The title has a menu; everywhere else there is one way on. */
  confirm(): void {
    if (this.game.phase === 'title') this.title.confirm();
    else this.game.confirm();
  }

  /** Retry was pressed. In the tour hub that is to give up, which takes two goes. */
  retry(): void {
    if (this.game.phase === 'tour') this.hub.abandon();
    else this.game.retry();
  }

  /** Left (-1) or right (1) was pressed: along the menu, the line-up or the venues. Other screens have nothing to move along. */
  moveAcross(step: -1 | 1): void {
    const { game } = this;
    if (game.phase === 'title') this.title.move(step);
    if (game.phase === 'select') game.selectDriver(neighbour(game.roster.filter((d) => game.isDriverUnlocked(d.id)), game.driver.id, step));
    if (game.phase === 'venue') game.selectVenue(...nextVenue(game.venues, game, step));
    if (game.phase === 'paused' && game.bonus) this.options.adjustTiming(step * TIMING_STEP);
  }

  /** The key of the options was pressed: the gearbox on the select screen, tricks on the venue screen, flashing on the pause screen. */
  toggleOption(): void {
    const { game } = this;
    game.toggleTransmission();
    game.toggleTricks();
    if (game.phase === 'paused') this.options.toggleFlashing();
  }

  /** Up (-1) or down (1) was pressed: along the menu, or through the driver's liveries or the variants of the venue. */
  moveDown(step: -1 | 1): void {
    const { game } = this;
    if (game.phase === 'title') this.title.move(step);
    if (game.phase === 'select') game.selectLivery(nextLivery(game.driver.liveries, game.livery, step));
    if (game.phase === 'venue') game.selectVenue(game.venue.id, nextVariant(game.venue, game.variant, step));
  }

  /** Call once per rendered frame, in every phase. */
  update(device: InputDevice): void {
    const { dataset } = this.root;
    if (dataset.device !== device) dataset.device = device;
    const sound = this.sound.unlocked ? 'on' : 'locked';
    if (dataset.sound !== sound) dataset.sound = sound;
    const { phase, racers, race, driver, bonus } = this.game;
    const stage = bonus ? 'on' : 'off';
    if (dataset.stage !== stage) dataset.stage = stage;
    if (driver !== this.driver) {
      this.driver = driver;
      this.ui.dataset.player = driver.band;
      this.ui.style.setProperty('--me', cssColor(signature(driver.colors)));
    }
    // Only these: behind the results the rivals drive on, but `elapsed` has stopped.
    if (phase === 'countdown' || phase === 'racing') this.timing.record(racers, race.elapsed);
    this.pause.update(this.game, this.sound.muted, this.options);
    this.video.update(this.game);
    dataset.flashing = this.options.reducedFlashing ? 'reduced' : 'full';
    this.title.update(this.game);
    this.select.update(this.game);
    this.venue.update(this.game);
    this.hub.update(this.game);
    this.end.update(this.game);
    this.hud.update(this.game);
  }
}
