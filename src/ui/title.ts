import type { GameView } from '../core/game';
import { button, CAPS, type Caps, el, keyCaps, Readout } from './dom';
import { formatTime } from './format';
import { logo } from './logo';

const CONTROLS: [caps: Caps, label: string][] = [
  [CAPS.steer, 'STEER'],
  [CAPS.throttle, 'GAS'],
  [CAPS.brake, 'BRAKE'],
  [CAPS.showtime, 'SHOWTIME'],
  [CAPS.pause, 'PAUSE'],
];

export class TitleScreen {
  private bestLap: Readout;
  private bestTotal: Readout;
  private lapDriver: Readout;
  private totalDriver: Readout;

  constructor(root: HTMLElement, { track, racers }: GameView, onStart: () => void) {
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
    const { name, laps } = track.def;
    el('rr-title-track', card, name.toUpperCase());
    el('rr-title-format', card, `${racers.length > 1 ? `${racers.length} CARS · ` : ''}${laps} LAPS`);
    const lapRow = el('rr-row', card);
    el('rr-label', lapRow, 'BEST LAP');
    this.lapDriver = new Readout('rr-label rr-record-driver', lapRow);
    this.bestLap = new Readout('rr-time', lapRow);
    const totalRow = el('rr-row', card);
    el('rr-label', totalRow, 'BEST RACE');
    this.totalDriver = new Readout('rr-label rr-record-driver', totalRow);
    this.bestTotal = new Readout('rr-time', totalRow);
  }

  update({ records, roster }: GameView): void {
    const nameOf = (id: string | null) => roster.find((d) => d.id === id)?.name.toUpperCase() ?? '';
    this.bestLap.set(formatTime(records.bestLap));
    this.lapDriver.set(nameOf(records.bestLapDriver));
    this.bestTotal.set(formatTime(records.bestTotal));
    this.totalDriver.set(nameOf(records.bestTotalDriver));
  }
}
