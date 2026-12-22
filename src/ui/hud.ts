import type { CarState } from '../car/types';
import type { RaceState } from '../race/race';

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}'${s.toFixed(2).padStart(5, '0')}"`;
}

/** Skeleton HUD: plain text readout. */
export class Hud {
  private el: HTMLDivElement;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.style.cssText = 'position:absolute;top:12px;left:16px;font:700 18px/1.4 monospace;text-shadow:2px 2px 0 #000;white-space:pre';
    root.appendChild(this.el);
  }

  update(car: CarState, race: RaceState): void {
    this.el.textContent = [
      `${Math.round(Math.abs(car.speed) * 3.6)} km/h`,
      `LAP ${Math.min(race.lap, race.laps)}/${race.laps}`,
      `TIME ${race.clock.toFixed(1)}`,
      `LAP TIME ${formatTime(race.lapTime)}`,
      race.bestLap === null ? '' : `BEST ${formatTime(race.bestLap)}`,
      race.finished ? 'FINISH!' : '',
    ].join('\n');
  }
}
