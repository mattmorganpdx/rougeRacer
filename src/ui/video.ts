import type { BonusStage, Judgement } from '../bonus';
import { LAYERS, STAGES } from '../bonus';
import type { EventBus, GameEvents } from '../core/events';
import type { GameView } from '../core/game';
import { CAPS, el, keyCaps, mark, prompt, Readout, replay } from './dom';
import './video.css';

const VERDICT: Readonly<Record<Judgement, string>> = { perfect: 'PERFECT!', good: 'GOOD', miss: 'MISS' };
/** What each layer adds, after the drums that are always there. */
const BAND: readonly string[] = ['BASS', 'BEAT', 'PADS', 'ARP', 'TUNE'];
/** Beats before a bend that it is announced. */
const BEND_NOTICE = 3;
/** Combos shorter than this are not worth showing. */
const COMBO_FROM = 3;
/** Seconds into the song at which the title card goes. */
const CARD_UNTIL = 1.6;

export const videoTitle = (stage: string): string => STAGES[stage].title.toUpperCase();

/** +3 TOUR POINTS · +1 ENCORE, or nothing for nothing. */
export function rewardText({ points, encores }: Pick<GameEvents['bonusGraded'], 'points' | 'encores'>): string {
  const parts = [points > 0 && `+${points} TOUR POINT${points === 1 ? '' : 'S'}`, encores > 0 && `+${encores} ENCORE`];
  return parts.filter(Boolean).join(' · ');
}

export interface VideoActions {
  onward(): void;
  again(): void;
  title(): void;
}

/** What is over a bonus stage: the title card, the band, the combo and the beat; and at the end its grade. */
export class VideoScreen {
  private hud: HTMLElement;
  private title: Readout;
  private cardTitle: Readout;
  private progress: HTMLElement;
  private band: HTMLElement[];
  private combo: Readout;
  private charge: HTMLElement;
  private verdict: Readout;
  private bend: HTMLElement;
  private bendArrow: Readout;

  private grade: HTMLElement;
  private letter: Readout;
  private words: Readout;
  private accuracy: Readout;
  private counts: Record<Judgement, Readout>;
  private best: Readout;
  private reward: Readout;
  private again: HTMLElement;

  constructor(
    bus: EventBus,
    root: HTMLElement,
    game: GameView,
    { onward, again, title }: VideoActions,
  ) {
    const hud = (this.hud = el('rr-video', root));
    const plate = el('rr-plate rr-video-song', hud);
    el('rr-label', plate, 'MUSIC VIDEO');
    this.title = new Readout('rr-video-title', plate);
    this.progress = el('rr-video-progress-fill', el('rr-video-progress', plate));

    const band = el('rr-video-band', hud);
    this.band = ['DRUMS', ...BAND].map((name) => el('rr-video-layer', band, name)).reverse();
    band.append(...this.band);
    this.band.reverse();

    const middle = el('rr-video-combo', hud);
    this.combo = new Readout('rr-video-combo-count', middle);
    el('rr-label', middle, 'COMBO');
    this.charge = el('rr-video-charge-fill', el('rr-video-charge', middle));

    this.verdict = new Readout('rr-video-verdict', hud);
    this.bend = el('rr-video-bend', hud);
    this.bendArrow = new Readout('', this.bend);

    const beats = el('rr-video-beats', hud);
    for (let i = 0; i < 4; i++) el('rr-video-beat', beats);

    const card = el('rr-video-card', hud);
    el('rr-tagline', card, 'DIRECTED BY SYNTHIA');
    this.cardTitle = new Readout('rr-headline', card);
    const how = el('rr-video-how', card);
    for (const [caps, label] of [[CAPS.steer, 'CHANGE LANE ON THE BEAT'], [CAPS.steer, 'HOLD INTO A BEND TO DRIFT']] as const) {
      const item = el('rr-control', how);
      keyCaps(item, caps);
      el('', item, label);
    }

    const grade = (this.grade = mark(el('rr-screen rr-video-grade', root), 'region', 'The grade'));
    this.words = new Readout('rr-tagline', grade);
    const row = el('rr-video-result', grade);
    this.letter = new Readout('rr-video-letter', row);
    const board = el('rr-plate rr-video-board', row);
    const line = (label: string) => {
      const r = el('rr-row', board);
      el('rr-label', r, label);
      return new Readout('rr-time', r);
    };
    this.accuracy = line('IN TIME');
    this.counts = { perfect: line('PERFECT'), good: line('GOOD'), miss: line('MISSED') };
    this.best = line('BEST COMBO');
    this.reward = new Readout('rr-video-reward', grade);
    const prompts = el('rr-prompts', grade);
    this.again = prompt(prompts, CAPS.retry, 'AGAIN', again).el.parentElement!;
    prompt(prompts, CAPS.confirm, 'CONTINUE', onward);
    prompt(prompts, CAPS.back, 'TITLE', title);

    bus.on('bonusStart', ({ stage }) => this.begin(stage));
    bus.on('bonusGate', ({ result }) => this.judge(result));
    bus.on('bonusHold', ({ result }) => this.judge(result));
    bus.on('bonusGraded', (e) => this.fill(game, e));
    // It was under way before this was.
    if (game.bonus) this.begin(game.bonus.id);
  }

  private begin(stage: string): void {
    this.title.set(videoTitle(stage));
    this.cardTitle.set(videoTitle(stage));
    this.verdict.el.classList.remove('rr-pop');
    this.verdict.set('');
  }

  private judge(result: Judgement): void {
    this.verdict.set(VERDICT[result]);
    this.verdict.el.dataset.result = result;
    replay(this.verdict.el, 'rr-pop');
  }

  private fill({ bonus, mode, videos, canRetry }: GameView, graded: GameEvents['bonusGraded']): void {
    const { score } = bonus!;
    this.letter.set(graded.grade);
    this.letter.el.dataset.grade = graded.grade;
    replay(this.letter.el, 'rr-pop');
    this.words.set(graded.best ? `${videoTitle(graded.stage)}: NEW BEST TAKE!` : `${videoTitle(graded.stage)}: BEST TAKE SO FAR ${videos[graded.stage]}`);
    this.accuracy.set(`${Math.floor(score.accuracy * 100)}%`);
    for (const result of ['perfect', 'good', 'miss'] as const) this.counts[result].set(String(score[result]));
    this.best.set(String(score.bestCombo));
    const reward = mode === 'tour' ? rewardText(graded) : '';
    this.reward.set(reward);
    this.reward.el.hidden = reward === '';
    this.again.hidden = !canRetry;
  }

  update({ bonus }: GameView): void {
    if (!bonus) return;
    const { dataset } = this.hud;
    const over = bonus.result !== null;
    set(dataset, 'state', over ? 'over' : bonus.time < CARD_UNTIL ? 'card' : 'playing');
    set(this.grade.dataset, 'state', over ? 'over' : '');
    if (over) return;
    const { score, track, beat, layers } = bonus;
    const { chart } = track;
    // Counted before the song starts as well, and read by scripts/e2e.mjs.
    set(dataset, 'beat', String(Math.floor(beat)));
    set(dataset, 'count', String(((Math.floor(beat) % 4) + 4) % 4));
    this.band.forEach((node, i) => set(node.dataset, 'on', i <= Math.min(layers, LAYERS) ? 'yes' : 'no'));
    this.combo.set(String(score.combo));
    set(dataset, 'combo', score.combo >= COMBO_FROM ? 'yes' : 'no');
    const showtime = bonus.racer.car.showtime > 0;
    set(dataset, 'showtime', showtime ? 'yes' : 'no');
    this.charge.style.transform = `scaleX(${(showtime ? 1 : score.charge).toFixed(3)})`;
    this.progress.style.transform = `scaleX(${Math.max(0, beat / chart.beats).toFixed(3)})`;
    this.showBend(bonus);
  }

  private showBend({ track, beat, holds, holding }: BonusStage): void {
    const next = track.chart.holds[holds.indexOf(null)];
    const due = next !== undefined && beat >= next.from - BEND_NOTICE;
    set(this.bend.dataset, 'side', due ? (next.side > 0 ? 'right' : 'left') : '');
    set(this.bend.dataset, 'held', holding ? 'yes' : 'no');
    if (due) this.bendArrow.set(next.side > 0 ? 'HOLD ►' : '◄ HOLD');
  }
}

/** Writes only what has changed. */
function set(dataset: DOMStringMap, key: string, value: string): void {
  if (dataset[key] !== value) dataset[key] = value;
}
