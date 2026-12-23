import type { GameView } from '../core/game';
import { button, CAPS, type Caps, el, keyCaps, Readout } from './dom';
import { holder } from './field';
import { formatTime, placeName } from './format';
import { logo } from './logo';
import { tally } from './tour';

const CONTROLS: [caps: Caps, label: string][] = [
  [CAPS.steer, 'STEER'],
  [CAPS.throttle, 'GAS'],
  [CAPS.brake, 'BRAKE'],
  [CAPS.showtime, 'SHOWTIME'],
  [CAPS.pause, 'PAUSE'],
];

export class TitleScreen {
  private place: Readout;
  private progress: Readout;
  /** What `progress` was last worked out from. */
  private tour: GameView['tour'] | null = null;
  private bestLap: Readout;
  private bestTotal: Readout;
  private lapDriver: Readout;
  private totalDriver: Readout;

  constructor(root: HTMLElement, onStart: () => void) {
    const screen = el('rr-screen rr-title', root);
    screen.appendChild(logo());
    el('rr-tagline', screen, 'BIG HAIR. BIGGER SLIDES.');
    const start = button('rr-start', screen, onStart);
    start.append('PRESS START');
    keyCaps(start, CAPS.confirm);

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

  /** The records are those of the venue last picked, and the last line is about the whole tour. */
  update({ records, roster, venues, venue, variant, tour }: GameView): void {
    this.place.set(placeName(venue, variant));
    if (tour !== this.tour) {
      this.tour = tour;
      const { finished, won, of } = tally(venues, tour);
      this.progress.set(`TOUR: ${finished}/${of} PLAYED · ${won} WON`);
    }
    this.bestLap.set(formatTime(records.bestLap));
    this.lapDriver.set(holder(roster, records.bestLapDriver, records.bestLapManual));
    this.bestTotal.set(formatTime(records.bestTotal));
    this.totalDriver.set(holder(roster, records.bestTotalDriver, records.bestTotalManual));
  }
}
