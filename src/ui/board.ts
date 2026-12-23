import type { GameView } from '../core/game';
import type { Standing } from '../race/racers';
import { el, mark, Readout } from './dom';
import { BANDS, classification } from './field';
import type { RaceTiming } from './timing';

/** The whole field as a table, for the results and the pause screen. */
export class FieldBoard {
  private board: HTMLElement;
  private rows: { root: HTMLElement; cells: Readout[] }[];

  constructor(parent: HTMLElement, total: number, timeHeading: string) {
    const columns = ['POS', 'DRIVER', 'BAND', timeHeading, 'BEST LAP'];
    const board = (this.board = mark(el('rr-plate rr-field', parent), 'table', 'Classification'));
    const head = mark(el('rr-field-row rr-field-head', board), 'row');
    for (const name of columns) mark(el('', head, name), 'columnheader');
    this.rows = Array.from({ length: total }, () => {
      const root = mark(el('rr-field-row', board), 'row');
      const cells = columns.map(() => new Readout('', root));
      for (const cell of cells) mark(cell.el, 'cell');
      return { root, cells };
    });
  }

  /** One car alone is no classification: then it is not there. */
  fill(game: GameView, standings: readonly Standing[], timing: RaceTiming): void {
    this.board.hidden = standings.length < 2;
    // The phase changed on a step after the last frame.
    timing.record(game.racers, game.race.elapsed);
    const byId = new Map(game.racers.map((r) => [r.id, r]));
    const onRoad = (id: string) => {
      const [leader, racer] = [byId.get(standings[0].id), byId.get(id)];
      return leader && racer ? timing.gap(leader, racer) : null;
    };
    const lines = classification(standings, game.racers, onRoad);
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
