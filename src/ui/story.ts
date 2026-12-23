import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { Options } from '../core/options';
import { storyFor, type StoryLine } from '../mc/story';
import { rexPortrait, synthiaPortrait } from '../mc/portraits';
import { CAPS, el, mark, prompt, Readout } from './dom';
import { portrait } from './portraits';
import { Reel } from './reel';
import { StorySeen } from './story-seen';
import { stopCount, stopName } from './tour-table';

/** The longest step the typing takes, so that a slow frame does not swallow a line. */
const MAX_STEP = 0.1;

interface Said {
  root: HTMLElement;
  text: string;
  typed: Text;
  rest: Text;
  shown: number | null;
}

/** What happens between two stops: Rex, SYNTHIA and whoever is the one to beat, over the hub, until it has been told or skipped. */
export class StoryScreen {
  private screen: HTMLElement;
  private where: Readout;
  private stage: HTMLElement;
  private pips: HTMLElement;
  private go: Readout;
  private live: HTMLElement;
  private reel: Reel | null = null;
  private said: Said[] = [];
  /** What `said` was filled for. */
  private drawn = -1;
  private lastFrame = 0;
  private seen = new StorySeen();

  constructor(bus: EventBus, root: HTMLElement, private game: GameView, private options: Options, private onOpen: () => void) {
    const screen = (this.screen = mark(el('rr-screen rr-story', root), 'region', 'Backstage'));
    screen.hidden = true;
    const head = el('rr-tour-head', screen);
    el('rr-headline', head, 'BACKSTAGE');
    this.where = new Readout('rr-tour-year', head);
    this.stage = el('rr-story-stage', screen);
    const foot = el('rr-story-foot', screen);
    this.pips = el('rr-story-pips', foot);
    const prompts = el('rr-prompts', foot);
    this.go = prompt(prompts, CAPS.confirm, '', () => this.next());
    prompt(prompts, CAPS.next, 'SKIP', () => this.skip());
    this.live = el('rr-live-text', screen);
    this.live.setAttribute('aria-live', 'polite');

    bus.on('phase', () => this.close());
    bus.on('stopAnnounced', () => this.open());
    // The player was at the hub before this was.
    if (game.phase === 'tour') this.open();
  }

  /** Whether it is up. The hub and the MC cards keep out of the way until it is not. */
  get telling(): boolean {
    return this.reel !== null;
  }

  next(): void {
    this.reel?.next();
    if (this.reel?.exchange === null) this.close();
  }

  skip(): void {
    this.close();
  }

  private open(): void {
    const { tour, roster, venues } = this.game;
    const { story } = this.options;
    if (tour?.next?.kind !== 'stop' || story === 'off' || this.seen.isAt(tour.state)) return;
    const exchanges = storyFor(tour, roster).filter((e) => story === 'all' || !this.seen.isTold(e));
    this.seen.moveTo(tour.state);
    if (exchanges.length === 0) return;
    this.reel = new Reel(exchanges);
    this.drawn = -1;
    this.lastFrame = performance.now();
    this.where.set(`BEFORE STOP ${tour.next.index + 1} OF ${stopCount(tour)} · ${stopName(tour.next.stop, venues)}`);
    this.pips.replaceChildren();
    for (const _ of exchanges) el('rr-story-pip', this.pips);
    this.onOpen();
  }

  private close(): void {
    this.reel = null;
    this.screen.hidden = true;
    this.live.textContent = '';
    this.stage.replaceChildren();
    this.said = [];
  }

  private draw(lines: readonly StoryLine[]): void {
    const { tour, roster } = this.game;
    const rival = roster.find((d) => d.id === tour?.rival);
    const names = { rex: 'Rex', synthia: 'Synthia', rival: rival?.name ?? '' };
    this.stage.replaceChildren();
    this.said = lines.map(({ who, text }) => {
      const root = el('rr-said', this.stage);
      root.dataset.who = who;
      root.setAttribute('aria-hidden', 'true');
      if (who === 'rival') {
        root.dataset.band = rival?.band;
        el('rr-said-face rr-holder-face', root).innerHTML = portrait(rival?.id ?? '', true);
      } else el('rr-said-face', root).append(who === 'rex' ? rexPortrait() : synthiaPortrait());
      const panel = el('rr-said-panel', root);
      el('rr-said-name', panel, names[who].toUpperCase());
      const words = el('rr-said-text', panel);
      const typed = words.appendChild(document.createTextNode(''));
      // Holds the room for what is still to come, so that no word jumps to the next line.
      const rest = words.appendChild(document.createElement('span')).appendChild(document.createTextNode(text));
      return { root, text, typed, rest, shown: null };
    });
    this.live.textContent = lines.map(({ who, text }) => `${names[who]}: ${text}`).join(' ');
  }

  /** Call once per rendered frame. */
  update(): void {
    const { reel } = this;
    this.screen.hidden = reel === null;
    if (!reel?.exchange) return;
    const now = performance.now();
    reel.update(Math.min(MAX_STEP, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (reel.at !== this.drawn) {
      this.drawn = reel.at;
      this.draw(reel.exchange.lines);
      this.seen.tell(reel.exchange);
      [...this.pips.children].forEach((pip, i) => pip.classList.toggle('rr-lit', i <= reel.at));
      this.go.set(reel.at === reel.exchanges.length - 1 ? 'TO THE STAGE' : 'NEXT');
    }
    reel.typed.forEach((shown, i) => {
      const said = this.said[i];
      if (shown === said.shown) return;
      said.shown = shown;
      said.root.classList.add('rr-on');
      said.root.classList.toggle('mc-talking', shown !== null && shown < said.text.length);
      said.typed.data = said.text.slice(0, shown ?? 0);
      said.rest.data = said.text.slice(shown ?? 0);
    });
  }
}
