import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';

/** How often what is on the HUD changes to something else as wrong, times a second. */
const RATE = 5;
const NOISE = '#%?!*&$@';

const noise = (seed: number): number => {
  const h = Math.imul(seed ^ (seed >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
};

/** As long as `text`, with nothing left of it. The same for the same `tick`. */
export const garble = (text: string, tick: number): string => [...text].map((c, i) => (c === ' ' ? c : NOISE[Math.floor(noise(tick * 31 + i * 7 + 1) * NOISE.length)])).join('');

/** A place on the map for somebody who is not there, 0..1 each way. */
export const lost = (id: number, tick: number): { x: number; y: number } => ({ x: noise(tick * 17 + id * 5 + 3), y: noise(tick * 13 + id * 11 + 2) });

/** Whether Cortina's jammer has got to the player's HUD: from when it catches them until it is switched off. */
export class Jam {
  private caught = false;

  constructor(bus: EventBus, game: GameView) {
    bus.on('gridReset', () => (this.caught = false));
    bus.on('trickResult', ({ id, who, result }) => {
      if (id === 'feedback' && who === game.player.id && result === 'hit') this.caught = true;
    });
    bus.on('trick', ({ id, phase }) => {
      if (id === 'feedback' && phase === 'end') this.caught = false;
    });
  }

  /** Null when all is well, otherwise a number that changes whenever the noise should. It never does if it may not flicker. */
  tick({ hazards, race }: GameView, calm: boolean): number | null {
    if (!this.caught || !hazards.some((h) => h.kind === 'feedback' && !h.decoyed)) return null;
    return calm ? 1 : 1 + Math.floor(race.elapsed * RATE);
  }
}
