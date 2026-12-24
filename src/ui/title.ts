import { STAGES } from '../bonus';
import type { GameView } from '../core/game';
import type { EventBus } from '../core/events';
import type { Options } from '../core/options';
import { isNew } from './coach';
import { button, CAPS, type Caps, el, keyCaps, mark, Menu, Readout } from './dom';
import { holder } from './field';
import { formatTime, placeName } from './format';
import { logo } from './logo';
import { TourHistory } from './tour-history';
import { tally } from './venue-marks';

const CONTROLS: [caps: Caps, label: string][] = [
  [CAPS.steer, 'STEER'],
  [CAPS.throttle, 'GAS'],
  [CAPS.brake, 'BRAKE'],
  [CAPS.showtime, 'SHOWTIME'],
  [CAPS.pause, 'PAUSE'],
];

export interface TitleActions {
  /** Go on with the tour under way. */
  resume(): void;
  freeRace(): void;
  timeAttack(): void;
  newTour(): void;
  options(): void;
  /** Play this Music Video again. */
  video(stage: string): void;
}

type TitleChoice = Exclude<keyof TitleActions, 'video'> | 'history' | 'videos';

/** What there is to do, the usual thing first: with a tour under way that is to go on with it. */
export const titleMenu = (onTour: boolean, videos = false, toured = false): { action: TitleChoice; label: string }[] => [
  ...(onTour ? [{ action: 'resume' as const, label: 'CONTINUE TOUR' }] : []),
  { action: 'freeRace', label: 'FREE RACE' },
  { action: 'timeAttack', label: 'TIME ATTACK' },
  { action: 'newTour', label: onTour ? 'NEW TOUR' : 'GO ON TOUR' },
  ...(toured ? [{ action: 'history' as const, label: 'TOUR HISTORY' }] : []),
  ...(videos ? [{ action: 'videos' as const, label: 'VIDEOS' }] : []),
  { action: 'options', label: 'OPTIONS' },
];

/** The Music Videos that have been seen, with their best grades: SOFT FOCUS · A */
export const videoMenu = (videos: GameView['videos']): { stage: string; label: string }[] =>
  Object.keys(STAGES).filter((stage) => videos[stage]).map((stage) => ({ stage, label: `${STAGES[stage].title.toUpperCase()} · ${videos[stage]}` }));

export class TitleScreen {
  private list: HTMLElement;
  private menu = new Menu();
  /** What the menu was last drawn for. */
  private onTour: boolean | null = null;
  private videos: GameView['videos'] = {};
  private toured = false;
  /** It lists the Music Videos instead. */
  private showing = false;
  private history: TourHistory;
  /** For somebody new, who cannot know. */
  private lights: HTMLElement;
  private place: Readout;
  private progress: Readout;
  /** What `progress` was last worked out from. */
  private log: GameView['venueLog'] | null = null;
  private bestLap: Readout;
  private bestTotal: Readout;
  private lapDriver: Readout;
  private totalDriver: Readout;

  constructor(bus: EventBus, root: HTMLElement, private game: GameView, private options: Pick<Options, 'reducedFlashing'>, private actions: TitleActions) {
    const screen = mark(el('rr-screen rr-title', root), 'region', 'Rouge Racer, title');
    screen.appendChild(logo());
    el('rr-tagline', screen, 'BIG HAIR. BIGGER SLIDES.');
    const start = el('rr-start', screen);
    this.list = mark(el('rr-menu', start), 'group', 'Menu');
    keyCaps(start, CAPS.confirm);
    bus.on('phase', ({ phase }) => phase === 'title' && this.fill(false));

    const controls = el('rr-controls', screen);
    for (const [caps, label] of CONTROLS) {
      const item = el('rr-control', controls);
      keyCaps(item, caps);
      el('', item, label);
    }
    el('rr-tip rr-for-hands', screen, 'TO DRIFT: LIFT OFF, STEER, FLOOR IT');
    el('rr-tip rr-for-fingers', screen, 'TO DRIFT: TAP THE BRAKE, STEER, FLOOR IT');

    this.lights = el('rr-tip rr-lights', screen, 'FLASHING LIGHTS: THERE ARE FEWER UNDER OPTIONS, PICTURE');

    el('rr-unlock', screen, 'CLICK OR PRESS A KEY FOR SOUND');

    const card = el('rr-plate rr-title-best', screen);
    el('rr-title-at', card, 'RECORDS AT');
    this.place = new Readout('rr-title-track', card);
    const lapRow = el('rr-row', card);
    el('rr-label', lapRow, 'BEST LAP');
    this.lapDriver = new Readout('rr-label rr-record-driver', lapRow);
    this.bestLap = new Readout('rr-time', lapRow);
    const totalRow = el('rr-row', card);
    el('rr-label', totalRow, 'BEST RACE');
    this.totalDriver = new Readout('rr-label rr-record-driver', totalRow);
    this.bestTotal = new Readout('rr-time', totalRow);
    this.progress = new Readout('rr-title-tour', card);
    this.history = new TourHistory(screen);
    bus.on('phase', () => this.history.close());
  }

  /** Moves the highlight along the menu, round the end. */
  move(step: number): void {
    if (!this.history.open) this.menu.move(step);
  }

  /** Does what is highlighted. */
  confirm(): void {
    if (this.history.open) this.history.close();
    else this.menu.confirm();
  }

  /** Whether the tours gone by are over the title. */
  get covered(): boolean {
    return this.history.open;
  }

  /** Closes the history or the list of Music Videos. Returns whether either was open. */
  back(): boolean {
    const { open } = this.history;
    this.history.close();
    if (open || !this.showing) return open;
    this.fill(false);
    return true;
  }

  private act(action: TitleChoice): void {
    const { game } = this;
    if (action === 'history') this.history.show(game.tourHistory, game.roster.filter((d) => game.isDriverUnlocked(d.id)));
    else if (action === 'videos') this.fill(true);
    else this.actions[action]();
  }

  /** What is highlighted, for whoever cannot see it. */
  get picked(): string {
    return this.menu.picked?.textContent ?? '';
  }

  private fill(showing: boolean): void {
    this.showing = showing;
    const main = titleMenu(this.onTour ?? false, Object.keys(this.videos).length > 0, this.toured).map(({ action, label }) => ({ label, act: () => this.act(action) }));
    const videos = videoMenu(this.videos).map(({ stage, label }) => ({ label, act: () => this.actions.video(stage) }));
    this.list.replaceChildren();
    this.menu.set(
      (showing ? [...videos, { label: 'BACK', act: () => this.fill(false) }] : main).map(({ label, act }) => {
        const node = button('rr-menu-item', this.list, act);
        node.append(label);
        return node;
      }),
    );
  }

  /** The records are those of the venue last picked, and the last line is about all of them. */
  update({ records, roster, venues, venue, variant, venueLog, tour, tourHistory, videos }: GameView): void {
    // One that is over still has its closing screen to come.
    const onTour = tour !== null;
    const toured = tourHistory.length > 0;
    this.lights.hidden = this.options.reducedFlashing || !isNew({ venueLog, tour, tourHistory });
    if (onTour !== this.onTour || toured !== this.toured || videos !== this.videos) {
      [this.onTour, this.toured, this.videos] = [onTour, toured, videos];
      this.fill(this.showing);
    }
    this.place.set(placeName(venue, variant));
    if (venueLog !== this.log) {
      this.log = venueLog;
      const { finished, won, of } = tally(venues, venueLog);
      this.progress.set(`VENUES: ${finished}/${of} PLAYED · ${won} WON`);
    }
    this.bestLap.set(formatTime(records.bestLap));
    this.lapDriver.set(holder(roster, records.bestLapDriver, records.bestLapManual, records.bestLapHelped));
    this.bestTotal.set(formatTime(records.bestTotal));
    this.totalDriver.set(holder(roster, records.bestTotalDriver, records.bestTotalManual, records.bestTotalHelped));
  }
}
