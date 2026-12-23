import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { InputDevice } from '../core/input';
import type { Options } from '../core/options';
import type { StingerName } from '../audio/stingers';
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
import { loadTourScreens } from './tour-now';
import type { Prize } from './tour-end';
import type { TourScreens } from './tour-screens';
import { nextVariant, VenueScreen } from './venue';
import { VideoScreen } from './video';
import { DriverWipe } from './wipe';
import './ui.css';
import './tour.css';
import './story.css';

/** The sound switch, as the pause screen needs it, and what the screens of the tour set off. */
export interface SoundControl {
  readonly muted: boolean;
  /** False until the browser lets the page make noise, which takes a key or a click. */
  readonly unlocked: boolean;
  setMuted(muted: boolean): void;
  cue(name: StingerName): void;
  /** The song at full strength, for the credits. */
  setCredits(on: boolean): void;
}

/** Every screen, built once. Which of them shows is decided in CSS from `data-phase` on the root. */
export class GameUi {
  private timing = new RaceTiming();
  private title: TitleScreen;
  private select: SelectScreen;
  private venue: VenueScreen;
  /** Null until they have arrived. */
  private tour: TourScreens | null = null;
  private results: ResultsScreen;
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
    this.title = new TitleScreen(bus, ui, game, { resume: () => game.resumeTour(), freeRace: openSelect, newTour: () => game.openSelect('tour'), video: (stage) => game.playVideo(stage) });
    const choices = { select: (id: string) => game.selectDriver(id), dress: (livery: LiveryId) => game.selectLivery(livery), next: () => game.confirm(), back: quit, harder: () => game.cycleDifficulty() };
    this.select = new SelectScreen(ui, game, choices, [
      { label: 'GEARS', caps: CAPS.transmission, value: ({ transmission }) => transmission.toUpperCase(), change: () => game.toggleTransmission() },
    ]);
    this.venue = new VenueScreen(ui, game, { select: (id, variant) => game.selectVenue(id, variant), race: start, back: openSelect, toggleTricks: () => game.toggleTricks() });
    // A tour can be gone on with, and over, before its screens are here.
    const won: Prize[] = [];
    const waiting = [bus.on('phase', () => (won.length = 0)), bus.on('unlock', (prize) => won.push(prize)), bus.on('driverUnlocked', (prize) => won.push(prize))];
    void loadTourScreens().then(({ TourScreens }) => {
      for (const stop of waiting) stop();
      this.tour = new TourScreens(bus, ui, game, sound, () => this.confirm(), won);
    });
    this.results = new ResultsScreen(bus, ui, game, this.timing, { retry, venue: () => game.openNextVenue(), drivers: openSelect, title: quit, onward: () => this.confirm() });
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

  /** Whether something has the whole screen, and the MCs keep off it. */
  get full(): boolean {
    return this.telling || this.title.covered;
  }

  /** Confirm was pressed. The title has a menu, and some screens of the tour have more to show before they let go; everywhere else there is one way on. */
  confirm(): void {
    const { game } = this;
    if (game.phase === 'title') return this.title.confirm();
    if (game.phase === 'results' && game.mode === 'tour' && (!game.settled || this.results.showStandings())) return;
    // Not before there is a hub to be seen.
    if (game.phase === 'tour' && (!this.tour || this.tour.confirm())) return;
    game.confirm();
  }

  private get telling(): boolean {
    return this.tour?.telling ?? false;
  }

  /** Back was pressed. */
  back(): void {
    if (this.game.phase !== 'title' || !this.title.back()) this.game.back();
  }

  /** Next was pressed. */
  next(): void {
    if (this.telling) return this.tour?.skipStory();
    this.game.cycleDifficulty();
    this.game.next();
  }

  /** Retry was pressed. In the tour hub that is to give up, which takes two goes. */
  retry(): void {
    if (this.telling) return;
    if (this.game.phase === 'tour') this.tour?.abandon();
    else this.game.retry();
  }

  /** Left (-1) or right (1) was pressed: along the menu, the line-up or the venues. Other screens have nothing to move along. */
  moveAcross(step: -1 | 1): void {
    const { game } = this;
    if (game.phase === 'title') this.title.move(step);
    if (game.phase === 'select') game.selectDriver(neighbour(game.roster.filter((d) => game.isDriverUnlocked(d.id)), game.driver.id, step));
    if (game.phase === 'venue') game.selectVenue(...nextVenue(game.venues, game, step));
    if (game.settled && game.mode === 'tour') this.results.flip();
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
    if (game.phase === 'tour') this.tour?.scroll(step);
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
    this.tour?.update();
    this.results.update();
    this.hud.update(this.game);
  }
}
