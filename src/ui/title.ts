import type { GameView } from '../core/game';
import { button, el, Readout } from './dom';
import { formatTime } from './format';
import { logo } from './logo';

const CONTROLS: [keys: string[], label: string][] = [
  [['←', '→'], 'STEER'],
  [['↑'], 'GAS'],
  [['↓'], 'BRAKE'],
  [['SPACE'], 'SHOWTIME'],
  [['ESC'], 'PAUSE'],
];

export class TitleScreen {
  private best: Readout;

  constructor(root: HTMLElement, trackName: string, onStart: () => void) {
    const screen = el('rr-screen rr-title', root);
    screen.appendChild(logo());
    el('rr-tagline', screen, 'BIG HAIR. BIGGER SLIDES.');
    const start = button('rr-start', screen, onStart);
    start.append('PRESS START');
    el('rr-key', start, 'ENTER');

    const controls = el('rr-controls', screen);
    for (const [keys, label] of CONTROLS) {
      const item = el('rr-control', controls);
      for (const key of keys) el('rr-key', item, key);
      el('', item, label);
    }
    el('rr-tip', screen, 'TO DRIFT: LIFT OFF, STEER, FLOOR IT');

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
