import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { GhostDesk } from '../core/ghosts';
import type { Input, InputDevice } from '../core/input';
import { insist } from '../core/insist';
import type { Options } from '../core/options';
import type { StingerName } from '../audio/stingers';
import type { DriverDef, LiveryId } from '../race/roster';
import { nextVenue } from '../race/venue-pick';
import { signature } from './cast';
import { creditsFor } from './credits';
import { CAPS, el, showBindings } from './dom';
import { cssColor } from './field';
import { Hud } from './hud';
import { nextLivery } from './livery';
import type { GhostScreen } from './ghost-screen';
import { readLayout } from './keys';
import type { Narrator } from './narrator';
import type { OptionsScreen } from './options-screen';
import { PauseScreen, TIMING_STEP } from './pause';
import { ResultsScreen } from './results';
import { neighbour, SelectScreen } from './select';
import { RaceTiming } from './timing';
import { TitleScreen } from './title';
import type { TouchPads } from './touch-pads';
import { loadTourScreens } from './tour-now';
import type { Prize } from './tour-end';
import type { TourScreens } from './tour-screens';
import { nextVariant, VenueScreen } from './venue';
import { DriverWipe } from './wipe';
import './ui.css';
import './tour.css';
import './story.css';
import './comfort.css';

/** Seconds that a press takes a replay on by. */
const SKIP = 10;

/** Something over a screen, to which everything pressed goes while it is up. */
export interface OverScreen {
  readonly isOpen: boolean;
  close(): void;
  confirm(): void;
  /** Next was pressed. */
  turn(): void;
  move(across: number, along: number): void;
}

/** What the screens set off. */
export interface SoundControl {
  /** False until the browser lets the page make noise, which takes a key or a click. */
  readonly unlocked: boolean;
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
  private pauseMenu: PauseScreen;
  /** These have a file each, and are null until it has arrived. */
  private settings: OptionsScreen | null = null;
  private ghosts: GhostScreen | null = null;
  private narrator: Narrator | null = null;
  private pads: TouchPads | null = null;
  private ui: HTMLElement;
  private driver: DriverDef | null = null;

  constructor(
    private bus: EventBus,
    private root: HTMLElement,
    private game: Game,
    private sound: SoundControl,
    private options: Options,
    input: Input,
  ) {
    const ui = (this.ui = el('rr-ui', root));
    const start = () => game.start();
    const retry = () => game.retry();
    const quit = () => game.quit();
    this.hud = new Hud(bus, ui, game, this.timing, options);
    const openSelect = () => game.openSelect();
    this.title = new TitleScreen(bus, ui, game, options, { resume: () => game.resumeTour(), freeRace: openSelect, timeAttack: () => game.openSelect('timeAttack'), newTour: () => game.openSelect('tour'), options: () => this.openOptions(), video: (stage) => game.playVideo(stage) });
    const choices = { select: (id: string) => game.selectDriver(id), dress: (livery: LiveryId) => game.selectLivery(livery), next: () => game.confirm(), back: quit, harder: () => game.cycleDifficulty() };
    this.select = new SelectScreen(ui, game, choices, [
      { label: 'GEARS', caps: CAPS.transmission, value: ({ transmission }) => transmission.toUpperCase(), change: () => game.toggleTransmission() },
    ]);
    this.venue = new VenueScreen(ui, game, { select: (id, variant) => game.selectVenue(id, variant), race: start, back: openSelect, toggle: () => this.toggleOption() });
    // A tour can be gone on with, and over, before its screens are here.
    const won: Prize[] = [];
    const waiting = [bus.on('phase', () => (won.length = 0)), bus.on('unlock', (prize) => won.push(prize)), bus.on('driverUnlocked', (prize) => won.push(prize))];
    void loadTourScreens().then(({ TourScreens }) => {
      for (const stop of waiting) stop();
      this.tour = new TourScreens(bus, ui, game, sound, options, () => this.confirm(), won);
    });
    this.results = new ResultsScreen(bus, ui, game, this.timing, options, { retry, venue: () => game.openNextVenue(), drivers: openSelect, title: quit, onward: () => this.confirm(), watch: () => this.camera() });
    this.pauseMenu = new PauseScreen(bus, ui, game, this.timing, {
      resume: () => game.togglePause(),
      restart: retry,
      quit,
      toggleSound: () => options.toggle('muted'),
      skip: () => game.next(),
      options: () => this.openOptions(),
      adjustTiming: (ms) => options.adjustTiming(ms),
    });
    new DriverWipe(bus, ui, game);
    this.applyOptions();
    bus.on('optionsChanged', () => this.applyOptions());
    void readLayout().then((found) => found && showBindings(root, options.bindings));
    bus.on('phase', () => {
      // It closes a page at a time.
      while (this.settings?.isOpen) this.settings.close();
      this.ghosts?.close();
    });

    void insist('options', () => import('./options-screen')).then(({ OptionsScreen }) => (this.settings = new OptionsScreen(bus, ui, options, { input, sound, forgetRecords: () => game.forgetRecords(), credits: () => creditsFor(game.driver, game.roster.filter((d) => game.isDriverUnlocked(d.id)), game.venues) })));
    void insist('narrator', () => import('./narrator')).then(({ Narrator }) => (this.narrator = new Narrator(bus, ui, game)));
    void insist('touch controls', () => import('./touch-pads')).then(({ TouchPads }) => (this.pads = new TouchPads(ui, options, input, game, () => this.pause())));
  }

  /** The ghosts have arrived, and what there is to see of them follows. */
  attachGhosts(desk: GhostDesk): void {
    void insist('ghost screens', () => import('./ghost-screen')).then(({ GhostScreen }) => (this.ghosts = new GhostScreen(this.bus, this.ui, this.game, desk, () => this.camera())));
  }

  /** Over the venue screen of Time Attack: who there is to race against, and codes to send and to take in. */
  openGhosts(): void {
    if (this.game.phase === 'venue' && this.game.mode === 'timeAttack' && !this.over) this.ghosts?.open();
  }

  /** The camera was asked for: another one, in a race and in a replay, or from the results all of them. */
  camera(): void {
    const { game, options } = this;
    if (this.over) return;
    if (game.phase === 'racing') options.cycle('camera');
    if (game.phase === 'replay') options.cycle('replayCamera');
    if (game.phase === 'results') game.watchReplay();
  }

  /** What CSS goes by. */
  private applyOptions(): void {
    const { options, root } = this;
    Object.assign(root.dataset, {
      flashing: options.reducedFlashing ? 'reduced' : 'full',
      motion: options.reducedMotion ? 'reduced' : 'full',
      contrast: options.highContrast ? 'high' : 'usual',
      cues: options.colourSafe ? 'shapes' : 'colours',
      captions: options.captionSize,
    });
    root.style.setProperty('--caption-ground', String(options.captionBackground));
    showBindings(root, options.bindings);
  }

  /** Over the title or the pause screen, once it is here; the second time it closes again. */
  openOptions(): void {
    if (this.over) return this.over.close();
    const { phase } = this.game;
    if ((phase !== 'title' && phase !== 'paused') || this.title.covered) return;
    this.settings?.open();
  }

  /** The options or the ghosts, if they are up: then everything that is pressed is for them. */
  private get over(): OverScreen | null {
    return [this.settings, this.ghosts].find((s) => s?.isOpen) ?? null;
  }

  /** Whether something has the whole screen, and the MCs keep off it. */
  get full(): boolean {
    return this.telling || this.title.covered || this.over !== null;
  }

  /** Confirm was pressed. The title has a menu, and some screens of the tour have more to show before they let go; everywhere else there is one way on. */
  confirm(): void {
    const { game, over } = this;
    if (over) return over.confirm();
    if (game.phase === 'title') return this.title.confirm();
    if (game.phase === 'paused') return this.pauseMenu.confirm();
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
    if (this.over) return this.over.close();
    if (this.game.phase !== 'title' || !this.title.back()) this.game.back();
  }

  /** Pause was pressed. It also closes what is over the pause screen. */
  pause(): void {
    if (this.over) this.over.close();
    else this.game.togglePause();
  }

  /** Next was pressed. */
  next(): void {
    if (this.over) return this.over.turn();
    if (this.telling) return this.tour?.skipStory();
    if (this.game.phase === 'tour' && this.game.tour?.next) this.options.cycle('story');
    this.game.cycleDifficulty();
    this.game.next();
  }

  /** Retry was pressed. In the tour hub that is to give up, which takes two goes. */
  retry(): void {
    if (this.telling || this.over) return;
    if (this.game.phase === 'tour') this.tour?.abandon();
    else this.game.retry();
  }

  /** Left (-1) or right (1) was pressed: along the menu, the line-up or the venues. Other screens have nothing to move along. */
  moveAcross(step: -1 | 1): void {
    const { game, over } = this;
    if (over) return over.move(step, 0);
    if (game.phase === 'title') this.moveMenu(this.title, step);
    if (game.phase === 'select') game.selectDriver(neighbour(game.roster.filter((d) => game.isDriverUnlocked(d.id)), game.driver.id, step));
    if (game.phase === 'venue') game.selectVenue(...nextVenue(game.venues, game, step));
    if (game.settled && game.mode === 'tour') this.results.flip();
    if (game.phase === 'replay' && step > 0) game.skipReplay(SKIP);
    if (game.phase !== 'paused') return;
    if (game.bonus) this.options.adjustTiming(step * TIMING_STEP);
    else this.moveMenu(this.pauseMenu, step);
  }

  private moveMenu(menu: { move(step: number): void; readonly picked: string }, step: number): void {
    menu.move(step);
    this.narrator?.say(menu.picked);
  }

  /** The key of the switch there is on some screens was pressed: the gearbox on the select screen, tricks on the venue screen, or in Time Attack who to race against. */
  toggleOption(): void {
    const { game } = this;
    if (this.over) return;
    game.toggleTransmission();
    game.toggleTricks();
    this.openGhosts();
  }

  /** Up (-1) or down (1) was pressed: along the menu, or through the driver's liveries or the variants of the venue. */
  moveDown(step: -1 | 1): void {
    const { game, over } = this;
    if (over) return over.move(0, step);
    if (game.phase === 'title') this.moveMenu(this.title, step);
    if (game.phase === 'paused') this.moveMenu(this.pauseMenu, step);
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
    const over = this.settings?.isOpen ? 'options' : this.ghosts?.isOpen ? 'ghosts' : '';
    if (dataset.over !== over) dataset.over = over;
    this.pads?.update(device);
    this.pauseMenu.update(this.game, this.options);
    this.title.update(this.game);
    this.select.update(this.game);
    this.venue.update(this.game);
    this.tour?.update();
    this.results.update();
    this.ghosts?.update();
    this.hud.update(this.game, device);
  }
}
