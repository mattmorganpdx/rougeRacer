import type { GameView } from '../core/game';
import { button, CAPS, type Caps, el, keyCaps, Readout } from './dom';
import { holder } from './field';
import { formatTime, placeName } from './format';
import { logo } from './logo';

const CONTROLS: [caps: Caps, label: string][] = [
  [CAPS.steer, 'STEER'],
  [CAPS.throttle, 'GAS'],
  [CAPS.brake, 'BRAKE'],
  [CAPS.showtime, 'SHOWTIME'],
  [CAPS.pause, 'PAUSE'],
];

export class TitleScreen {
  private place: Readout;
  private format: Readout;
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
    this.place = new Readout('rr-title-track', card);
    this.format = new Readout('rr-title-format', card);
    const lapRow = el('rr-row', card);
    el('rr-label', lapRow, 'BEST LAP');
    this.lapDriver = new Readout('rr-label rr-record-driver', lapRow);
    this.bestLap = new Readout('rr-time', lapRow);
    const totalRow = el('rr-row', card);
    el('rr-label', totalRow, 'BEST RACE');
    this.totalDriver = new Readout('rr-label rr-record-driver', totalRow);
    this.bestTotal = new Readout('rr-time', totalRow);
  }

  /** The records are those of the venue last picked. */
  update({ records, roster, venue, variant, track, racers }: GameView): void {
    this.place.set(placeName(venue, variant));
    this.format.set(`${racers.length > 1 ? `${racers.length} CARS · ` : ''}${track.def.laps} LAPS`);
    this.bestLap.set(formatTime(records.bestLap));
    this.lapDriver.set(holder(roster, records.bestLapDriver, records.bestLapManual));
    this.bestTotal.set(formatTime(records.bestTotal));
    this.totalDriver.set(holder(roster, records.bestTotalDriver, records.bestTotalManual));
  }
}
