import type { GameView } from '../core/game';
import type { EventBus } from '../core/events';
import { button, CAPS, type Caps, el, keyCaps, Readout } from './dom';
import { holder } from './field';
import { formatTime, placeName } from './format';
import { logo } from './logo';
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
  newTour(): void;
}

/** What there is to do, the usual thing first: with a tour under way that is to go on with it. */
export const titleMenu = (onTour: boolean): { action: keyof TitleActions; label: string }[] => [
  ...(onTour ? [{ action: 'resume' as const, label: 'CONTINUE TOUR' }] : []),
  { action: 'freeRace', label: 'FREE RACE' },
  { action: 'newTour', label: onTour ? 'NEW TOUR' : 'GO ON TOUR' },
];

export class TitleScreen {
  private menu: HTMLElement;
  private items: { action: keyof TitleActions; node: HTMLElement }[] = [];
  /** Index of the highlighted item. */
  private at = 0;
  /** What the menu was last drawn for. */
  private onTour: boolean | null = null;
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
    bus.on('phase', ({ phase }) => phase === 'title' && this.highlight(0));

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
    this.actions[this.items[this.at].action]();
  }

  private highlight(at: number): void {
    this.at = at;
    this.items.forEach(({ node }, i) => node.classList.toggle('rr-picked', i === at));
  }

  private list(onTour: boolean): void {
    if (onTour === this.onTour) return;
    this.onTour = onTour;
    this.menu.replaceChildren();
    this.items = titleMenu(onTour).map(({ action, label }) => {
      const node = button('rr-menu-item', this.menu, () => this.actions[action]());
      node.append(label);
      return { action, node };
    });
    this.highlight(0);
  }

  /** The records are those of the venue last picked, and the last line is about all of them. */
  update({ records, roster, venues, venue, variant, venueLog, tour }: GameView): void {
    // One that is over still has its closing screen to come.
    this.list(tour !== null);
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
