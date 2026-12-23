import { STAGES } from '../bonus';
import type { GameView } from '../core/game';
import type { EventBus } from '../core/events';
import { button, CAPS, type Caps, el, keyCaps, Readout } from './dom';
import { holder } from './field';
import { formatTime, placeName } from './format';
import { logo } from './logo';
import { tally } from './venue-marks';
import { videoTitle } from './video';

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
  newTour(): void;
  /** Play this Music Video again. */
  video(stage: string): void;
}

/** What there is to do, the usual thing first: with a tour under way that is to go on with it. */
export const titleMenu = (onTour: boolean, videos = false): { action: Exclude<keyof TitleActions, 'video'> | 'videos'; label: string }[] => [
  ...(onTour ? [{ action: 'resume' as const, label: 'CONTINUE TOUR' }] : []),
  { action: 'freeRace', label: 'FREE RACE' },
  { action: 'newTour', label: onTour ? 'NEW TOUR' : 'GO ON TOUR' },
  ...(videos ? [{ action: 'videos' as const, label: 'VIDEOS' }] : []),
];

/** The Music Videos that have been seen, with their best grades: SOFT FOCUS · A */
export const videoMenu = (videos: GameView['videos']): { stage: string; label: string }[] =>
  Object.keys(STAGES).filter((stage) => videos[stage]).map((stage) => ({ stage, label: `${videoTitle(stage)} · ${videos[stage]}` }));

export class TitleScreen {
  private menu: HTMLElement;
  private items: { act(): void; node: HTMLElement }[] = [];
  /** Index of the highlighted item. */
  private at = 0;
  /** What the menu was last drawn for. */
  private onTour: boolean | null = null;
  private videos: GameView['videos'] = {};
  /** It lists the Music Videos instead. */
  private showing = false;
  private place: Readout;
  private progress: Readout;
  /** What `progress` was last worked out from. */
  private log: GameView['venueLog'] | null = null;
  private bestLap: Readout;
  private bestTotal: Readout;
  private lapDriver: Readout;
  private totalDriver: Readout;

  constructor(bus: EventBus, root: HTMLElement, private actions: TitleActions) {
    const screen = el('rr-screen rr-title', root);
    screen.appendChild(logo());
    el('rr-tagline', screen, 'BIG HAIR. BIGGER SLIDES.');
    const start = el('rr-start', screen);
    this.menu = el('rr-menu', start);
    keyCaps(start, CAPS.confirm);
    bus.on('phase', ({ phase }) => phase === 'title' && this.list(false));

    const controls = el('rr-controls', screen);
    for (const [caps, label] of CONTROLS) {
      const item = el('rr-control', controls);
      keyCaps(item, caps);
      el('', item, label);
    }
    el('rr-tip', screen, 'TO DRIFT: LIFT OFF, STEER, FLOOR IT');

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
  }

  /** Moves the highlight along the menu, round the end. */
  move(step: number): void {
    this.highlight((this.at + step + this.items.length) % this.items.length);
  }

  /** Does what is highlighted. */
  confirm(): void {
    this.items[this.at].act();
  }

  private highlight(at: number): void {
    this.at = at;
    this.items.forEach(({ node }, i) => node.classList.toggle('rr-picked', i === at));
  }

  private list(showing: boolean): void {
    this.showing = showing;
    const main = titleMenu(this.onTour ?? false, Object.keys(this.videos).length > 0).map(({ action, label }) => ({ label, act: () => (action === 'videos' ? this.list(true) : this.actions[action]()) }));
    const videos = videoMenu(this.videos).map(({ stage, label }) => ({ label, act: () => this.actions.video(stage) }));
    this.menu.replaceChildren();
    this.items = (showing ? [...videos, { label: 'BACK', act: () => this.list(false) }] : main).map(({ label, act }) => {
      const node = button('rr-menu-item', this.menu, act);
      node.append(label);
      return { act, node };
    });
    this.highlight(0);
  }

  /** The records are those of the venue last picked, and the last line is about all of them. */
  update({ records, roster, venues, venue, variant, venueLog, tour, videos }: GameView): void {
    // One that is over still has its closing screen to come.
    const onTour = tour !== null;
    if (onTour !== this.onTour || videos !== this.videos) {
      [this.onTour, this.videos] = [onTour, videos];
      this.list(this.showing);
    }
    this.place.set(placeName(venue, variant));
    if (venueLog !== this.log) {
      this.log = venueLog;
      const { finished, won, of } = tally(venues, venueLog);
      this.progress.set(`VENUES: ${finished}/${of} PLAYED · ${won} WON`);
    }
    this.bestLap.set(formatTime(records.bestLap));
    this.lapDriver.set(holder(roster, records.bestLapDriver, records.bestLapManual));
    this.bestTotal.set(formatTime(records.bestTotal));
    this.totalDriver.set(holder(roster, records.bestTotalDriver, records.bestTotalManual));
  }
}
