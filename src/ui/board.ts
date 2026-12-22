import type { GameView } from '../core/game';
import type { Standing } from '../race/racers';
import { el, Readout } from './dom';
import { BANDS, classification, type ClassificationTimes } from './field';
import type { RaceTiming } from './timing';

/** Times for a classification from the HUD's own timing, except the player's best lap, which the race keeps. */
export function classificationTimes({ racers, player, race, track }: GameView, leader: string, timing: RaceTiming): ClassificationTimes {
  const byId = new Map(racers.map((r) => [r.id, r]));
  return {
    gap: (id) => {
      const [ahead, behind] = [byId.get(leader), byId.get(id)];
      return ahead && behind ? timing.gap(ahead, behind) : null;
    },
    bestLap: (id) => (id === player.id ? race.bestLap : timing.bestLap(id, track.length, race.laps)),
  };
}

/** The whole field as a table, for the results and the pause screen. */
export class FieldBoard {
  private rows: { root: HTMLElement; cells: Readout[] }[];

  constructor(parent: HTMLElement, total: number, timeHeading: string) {
    const columns = ['POS', 'DRIVER', 'BAND', timeHeading, 'BEST LAP'];
    const board = el('rr-plate rr-field', parent);
    board.hidden = total < 2;
    const head = el('rr-field-row rr-field-head', board);
    for (const name of columns) el('', head, name);
    this.rows = Array.from({ length: total }, () => {
      const root = el('rr-field-row', board);
      return { root, cells: columns.map(() => new Readout('', root)) };
    });
  }

  fill(game: GameView, standings: readonly Standing[], timing: RaceTiming): void {
    // The phase changed on a step after the last frame.
    timing.record(game.racers, game.race.elapsed);
    const lines = classification(standings, game.racers, classificationTimes(game, standings[0].id, timing));
    this.rows.forEach(({ root, cells }, i) => {
      const line = lines[i];
      root.hidden = !line;
      if (!line) return;
      root.dataset.band = line.band;
      root.classList.toggle('rr-me', line.isPlayer);
      root.classList.toggle('rr-fastest-lap', line.fastest);
      const values = [String(line.position), line.name, BANDS[line.band], line.time, line.bestLap];
      values.forEach((value, c) => cells[c].set(value));
    });
  }
}
