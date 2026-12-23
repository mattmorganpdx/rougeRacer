import type { Game } from '../core/game';
import { CAPS, el, mark, prompt, Readout } from './dom';
import { formatTime, placeName } from './format';

/** What is over the picture while a race is watched again. */
export class ReplayPanel {
  private who: Readout;
  private lap: Readout;
  private time: Readout;
  private bar: HTMLElement;
  private at = -1;

  constructor(parent: HTMLElement, private game: Game, camera: () => void) {
    const root = mark(el('rr-replay', parent), 'region', 'Replay');
    const tag = el('rr-replay-tag', root);
    el('rr-live', tag, 'REPLAY');
    this.who = new Readout('rr-replay-who', tag);
    const plate = el('rr-plate rr-replay-time', root);
    this.lap = new Readout('rr-label', plate);
    this.time = new Readout('rr-time', plate);
    const foot = el('rr-replay-foot', root);
    this.bar = el('rr-replay-done', el('rr-replay-bar', foot));
    const prompts = el('rr-prompts', foot);
    prompt(prompts, CAPS.camera, 'CAMERA', camera);
    prompt(prompts, CAPS.steer.slice(1), '10 SECONDS ON', () => game.skipReplay(10));
    prompt(prompts, CAPS.confirm, 'RESULTS', () => game.endReplay());
  }

  update(): void {
    const { replayed, race, driver, venue, variant } = this.game;
    if (replayed === null) return;
    this.who.set(`${driver.name.toUpperCase()} · ${placeName(venue, variant)}`);
    this.lap.set(`LAP ${race.lap}/${race.laps}`);
    this.time.set(formatTime(race.elapsed));
    const at = Math.round(replayed * 500) / 500;
    if (at === this.at) return;
    this.at = at;
    this.bar.style.width = `${at * 100}%`;
  }
}
