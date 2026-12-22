import type { GameView } from '../core/game';
import { formatTime } from './hud';

/** Placeholder text for each phase until the real screens land. */
export class PhaseBanner {
  private el = document.createElement('div');

  constructor(root: HTMLElement) {
    this.el.style.cssText = 'position:absolute;inset:0;display:grid;place-content:center;text-align:center;font:700 32px/1.4 monospace;text-shadow:3px 3px 0 #000;white-space:pre';
    root.appendChild(this.el);
  }

  update(game: GameView): void {
    const text = this.text(game);
    if (this.el.textContent !== text) this.el.textContent = text;
  }

  private text({ phase, countdown, lastResult, records }: GameView): string {
    if (phase === 'paused') return 'PAUSED';
    if (phase === 'title') {
      const best = records.bestLap === null ? '' : `\nBEST LAP ${formatTime(records.bestLap)}`;
      return `ROUGE RACER\nPRESS ENTER${best}`;
    }
    if (phase === 'results' && lastResult) {
      const { outcome, totalTime, bestLap, lapRecord, totalRecord } = lastResult;
      return [
        outcome === 'finish' ? `FINISH ${formatTime(totalTime)}` : "THAT'S A WRAP!",
        bestLap === null ? '' : `BEST LAP ${formatTime(bestLap)}`,
        lapRecord || totalRecord ? 'NEW RECORD!' : '',
        'PRESS ENTER',
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (countdown === null) return '';
    return countdown === 0 ? 'SHOWTIME!' : String(countdown);
  }
}
