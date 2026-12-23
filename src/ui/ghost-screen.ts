import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import type { GhostChoice, GhostDesk, Imported, ImportProblem } from '../core/ghosts';
import { button, CAPS, el, mark, prompt, Readout } from './dom';
import { formatTime, marksOf, placeName } from './format';
import { ghostName } from './ghost-text';
import { portrait } from './portraits';
import { ReplayPanel } from './replay';
import './ghosts.css';
import type { OverScreen } from './ui';

const PROBLEMS: Readonly<Record<ImportProblem, string>> = {
  corrupt: 'That is not a whole ghost. Copy all of it, from RR1 to the last letter.',
  track: 'That ghost is from a venue that is not on the tour.',
  layout: 'The road has changed since that ghost was made.',
  driver: 'Nobody knows the driver of that ghost.',
  false: 'That ghost does not get round in the time it says it does.',
  full: 'There is no room left for another ghost.',
};

/** What taking in a code came to, for whoever pasted it. */
export function importText(imported: Imported): string {
  if ('problem' in imported) return PROBLEMS[imported.problem];
  const { venue, variant, driver, steps, exact } = imported;
  const what = `${driver.name}'s ghost, ${placeName(venue, variant)}${steps === null ? '' : `, ${formatTime(steps / 60)}`}`;
  return exact ? `${what}. Checked, and out to be beaten.` : `${what}. Not driven in quite this version of the game, so it goes by where it was seen.`;
}

interface Row {
  key: string;
  root: HTMLElement;
}

/**
 * Over the venue screen of Time Attack: the ghosts there are for this driver here, one of which is to be raced against, and their codes. What is
 * highlighted is what has the focus, as in the options.
 */
export class GhostScreen implements OverScreen {
  private root: HTMLElement;
  private title: Readout;
  private list: HTMLElement;
  private rows: Row[] = [];
  private shown: readonly GhostChoice[] | null = null;
  private code: HTMLTextAreaElement;
  private said: Readout;
  private forgetButton: HTMLButtonElement;
  private copyButton: HTMLButtonElement;
  private before: Element | null = null;
  private replay: ReplayPanel;

  constructor(bus: EventBus, parent: HTMLElement, private game: Game, private desk: GhostDesk, camera: () => void) {
    this.replay = new ReplayPanel(parent, game, camera);
    const root = (this.root = mark(el('rr-ghosts', parent), 'dialog', 'Ghosts'));
    root.hidden = true;
    const head = el('rr-ghosts-head', root);
    mark(el('rr-headline', head, 'GHOSTS'), 'heading');
    this.title = new Readout('rr-tour-year', head);
    const body = el('rr-ghosts-body', root);
    this.list = mark(el('rr-ghosts-list', body), 'group', 'Who to race against');

    const share = el('rr-ghosts-share', body);
    el('rr-ghosts-note', share, 'A code is a whole race, in letters. Send one to a friend, or paste one here.');
    this.code = document.createElement('textarea');
    this.code.className = 'rr-ghosts-code';
    this.code.spellcheck = false;
    this.code.rows = 4;
    this.code.placeholder = 'RR1-...';
    this.code.setAttribute('aria-label', 'Code of a ghost');
    share.appendChild(this.code);
    const buttons = el('rr-ghosts-buttons', share);
    const add = (label: string, act: () => void) => {
      const node = button('rr-ghosts-button', buttons, act);
      node.append(label);
      return node;
    };
    this.copyButton = add('COPY CODE', () => void this.copy());
    add('TAKE IN', () => void this.take());
    this.forgetButton = add('THROW OUT', () => this.forget());
    this.said = new Readout('rr-ghosts-said', share);
    mark(this.said.el, 'status');

    const foot = el('rr-ghosts-foot', root);
    prompt(foot, CAPS.back, 'DONE', () => this.close());
    bus.on('venueSelected', () => (this.shown = null));
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.before = document.activeElement;
    this.root.hidden = false;
    this.shown = null;
    this.said.set('');
    this.code.value = '';
    this.update();
    (this.rows.find((r) => r.key === (this.game.ghostPick?.key ?? 'none')) ?? this.rows[0]).root.focus();
  }

  close(): void {
    if (!this.isOpen) return;
    // Before it is hidden, or a key would still go to the box that nobody can see.
    (document.activeElement as HTMLElement | null)?.blur();
    this.root.hidden = true;
    if (this.before instanceof HTMLElement) this.before.focus();
  }

  turn(): void {}

  confirm(): void {
    const { focused } = this;
    if (focused instanceof HTMLButtonElement) focused.click();
    else this.rows[0].root.focus();
  }

  move(across: number, along: number): void {
    const stops = [...this.root.querySelectorAll<HTMLElement>('button, textarea')].filter((n) => n.getClientRects().length > 0);
    const at = stops.indexOf(this.focused as HTMLElement);
    stops[(at + (across || along) + stops.length) % stops.length]?.focus();
  }

  private get focused(): Element | null {
    const node = document.activeElement;
    return node && this.root.contains(node) ? node : null;
  }

  /** Call once per rendered frame. */
  update(): void {
    this.replay.update();
    if (!this.isOpen) return;
    const { game } = this;
    const { ghosts, ghostPick } = game;
    this.title.set(placeName(game.venue, game.variant));
    if (ghosts !== this.shown) this.fill(ghosts);
    const picked = ghostPick?.key ?? 'none';
    for (const { key, root } of this.rows) root.ariaPressed = String(root.classList.toggle('rr-picked', key === picked));
    this.copyButton.disabled = ghostPick === null;
    this.forgetButton.hidden = ghostPick?.kind !== 'shared';
  }

  private fill(ghosts: readonly GhostChoice[]): void {
    const had = this.rows.find((r) => r.root === this.focused)?.key;
    this.shown = ghosts;
    this.list.replaceChildren();
    const row = (key: string) => {
      const root = button('rr-ghosts-row', this.list, () => this.desk.choose(key));
      this.rows.push({ key, root });
      return root;
    };
    this.rows = [];
    for (const g of ghosts) {
      const root = row(g.key);
      const driver = this.game.roster.find((d) => d.id === g.driver)!;
      el('rr-ghosts-face', root).innerHTML = portrait(g.driver, true);
      const words = el('rr-ghosts-words', root);
      el('rr-ghosts-name', words, ghostName(g.kind, g.driver, this.game.roster));
      el('rr-ghosts-who', words, `${driver.name.toUpperCase()}${marksOf(g)}${g.old ? ' · OLDER VERSION' : ''}`);
      el('rr-time', root, formatTime(g.steps === null ? null : g.steps / 60));
    }
    el('rr-ghosts-name', row('none'), 'NOBODY AT ALL');
    if (!this.desk.hasBeaten(this.game.track) && ghosts.some((g) => g.kind === 'staff')) el('rr-ghosts-hint', this.list, 'BEAT THE STAFF AND THEY SEND SOMEBODY QUICKER');
    if (had !== undefined) (this.rows.find((r) => r.key === had) ?? this.rows[0]).root.focus();
  }

  private async copy(): Promise<void> {
    const { ghostPick, track, roster } = this.game;
    const code = ghostPick && this.desk.codeOf(ghostPick, track);
    if (!code) return;
    const name = ghostName(ghostPick.kind, ghostPick.driver, roster);
    try {
      await navigator.clipboard.writeText(code);
      this.said.set(`${name}: ${code.length} letters copied. Paste them anywhere.`);
    } catch {
      // Not allowed, or not there: then by hand.
      this.code.value = code;
      this.code.focus();
      this.code.select();
      this.said.set(`${name}: copy it out of the box.`);
    }
  }

  private async take(): Promise<void> {
    const code = this.code.value.trim();
    if (!code) return this.said.set('Paste a code into the box first.');
    this.said.set('Driving it round to see...');
    const imported = await this.desk.take(code);
    this.said.set(importText(imported));
    if (!('problem' in imported)) this.code.value = '';
  }

  private forget(): void {
    const { ghostPick } = this.game;
    if (!ghostPick) return;
    this.desk.discard(ghostPick);
    this.said.set('Gone.');
    this.rows[0]?.root.focus();
  }
}
