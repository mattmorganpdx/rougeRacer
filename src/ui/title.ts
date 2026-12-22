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
  private best: Readout;

  constructor(root: HTMLElement, trackName: string, onStart: () => void) {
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
    el('rr-label', card, trackName.toUpperCase());
    const row = el('rr-row', card);
    el('rr-label', row, 'BEST LAP');
    this.best = new Readout('rr-time', row);
  }

  update(game: GameView): void {
    this.best.set(formatTime(game.records.bestLap));
  }
}
