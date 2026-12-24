import type { EventBus } from '../core/events';
import type { Input } from '../core/input';
import { CHOICES, MOST_TIMING, type Options } from '../core/options';
import { button, CAPS, el, mark, prompt, Readout } from './dom';
import { type OptionRow, PAGES } from './option-rows';
import { TIMING_STEP, timingText } from './pause';
import { Preview } from './preview';
import type { CreditBlock } from './credits';
import { type Leaflet, LEAFLETS, Reader } from './reader';
import { RemapPage } from './remap';
import type { SoundControl } from './ui';
import './options.css';

const CONTROLS = 'CONTROLS';
const TITLES = [...PAGES.slice(0, 4).map((p) => p.title), CONTROLS, ...PAGES.slice(4).map((p) => p.title)];
/** Milliseconds in which forgetting everything has to be confirmed. */
const SURE = 3000;

export interface OptionsParts {
  input: Pick<Input, 'ask'>;
  sound: Pick<SoundControl, 'cue'>;
  forgetRecords(): void;
  credits(): readonly CreditBlock[];
}

interface Drawn {
  row: OptionRow;
  root: HTMLElement;
  value: Readout;
  /** Filled in for a level. */
  bar: HTMLElement | null;
}

const canFill = () => document.fullscreenEnabled === true;

/** Asks for the whole screen or gives it back; on a phone also for it to stay the way that is best to drive. Either can be refused. */
async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?(way: string): Promise<void> }).lock?.('landscape');
  } catch {
    // Then it stays as it is.
  }
}

/**
 * Over the title or the pause screen. What is highlighted is what has the focus, so that it is the same for keys, a pad, a finger
 * and a screen reader. Up and down go from row to row, left and right change the one that is highlighted.
 */
export class OptionsScreen {
  private root: HTMLElement;
  private tabs: HTMLElement[];
  private pages: HTMLElement[];
  private drawn: Drawn[] = [];
  private remap: RemapPage;
  private preview: Preview;
  private reader: Reader;
  private title: Readout;
  private help: Readout;
  private at = 0;
  /** The leaflet last opened. */
  private reading: Leaflet = 'how';
  private armed: ReturnType<typeof setTimeout> | null = null;
  /** What had the focus before. */
  private before: Element | null = null;

  constructor(bus: EventBus, parent: HTMLElement, private options: Options, private parts: OptionsParts) {
    const root = (this.root = mark(el('rr-settings', parent), 'dialog', 'Options'));
    root.hidden = true;
    const head = el('rr-settings-head', root);
    this.title = new Readout('rr-headline', head, 'OPTIONS');
    mark(this.title.el, 'heading');
    const tabs = mark(el('rr-settings-tabs', head), 'tablist');
    this.tabs = TITLES.map((title, i) => {
      const tab = mark(button('rr-settings-tab', tabs, () => this.show(i, true)), 'tab');
      tab.append(title);
      return tab;
    });

    const body = el('rr-settings-body', root);
    const list = el('rr-settings-pages', body);
    this.pages = TITLES.map((title) => {
      const page = mark(el('rr-settings-page', list), 'tabpanel', title.toLowerCase());
      for (const row of PAGES.find((p) => p.title === title)?.rows ?? []) this.draw(page, row);
      return page;
    });
    this.remap = new RemapPage(this.pages[TITLES.indexOf(CONTROLS)], options, parts.input, (text) => this.help.set(text));
    this.preview = new Preview(body);

    this.reader = new Reader(root, parts.credits);
    const foot = el('rr-settings-foot', root);
    this.help = new Readout('rr-settings-help', foot);
    mark(this.help.el, 'status');
    prompt(foot, CAPS.back, 'DONE', () => this.close());

    bus.on('optionsChanged', ({ changed }) => {
      if (!this.isOpen) return;
      this.fill();
      for (const { row } of this.drawn) if (row.kind === 'level' && row.cue && changed.includes(row.name)) parts.sound.cue(row.cue);
    });
    document.addEventListener('fullscreenchange', () => this.fill());
    this.show(0);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.before = document.activeElement;
    this.root.hidden = false;
    this.fill();
    this.show(this.at, true);
  }

  /** What there is to read, if it is up, and otherwise the whole of it. */
  close(): void {
    if (!this.isOpen) return;
    if (this.reader.isOpen) return this.read(null);
    this.remap.leave();
    this.disarm();
    this.root.hidden = true;
    if (this.before instanceof HTMLElement) this.before.focus();
    // Without this a key would still go to a row that nobody can see.
    if (document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement)) document.activeElement.blur();
  }

  /** On to the next page. */
  turn(): void {
    if (this.reader.isOpen) return;
    this.show((this.at + 1) % TITLES.length, true);
  }

  /** Confirm by way of the game: a key on a button is the browser's own business. */
  confirm(): void {
    if (this.reader.isOpen) this.read(null);
    else if (this.focused) this.focused.click();
    else this.focusFirst();
  }

  move(across: number, along: number): void {
    if (this.remap.asking) return;
    if (this.reader.isOpen) return this.reader.scroll(along || across);
    const { focused } = this;
    if (!focused) return this.focusFirst();
    const tab = this.tabs.indexOf(focused);
    if (tab >= 0 && across !== 0) return this.show((tab + across + TITLES.length) % TITLES.length, false, true);
    const row = this.drawn.find((d) => d.root === focused);
    if (row && across !== 0) return this.change(row.row, across);
    (tab >= 0 && along > 0 ? this.first : this.nearest(focused, across, along))?.focus();
  }

  private get focused(): HTMLElement | null {
    const node = document.activeElement;
    return node instanceof HTMLElement && this.root.contains(node) ? node : null;
  }

  /** What can have the focus, in the order it is in. */
  private get stops(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('[tabindex="0"], button:not([tabindex="-1"])')].filter((n) => n.getClientRects().length > 0);
  }

  private get first(): HTMLElement | undefined {
    return this.stops.find((n) => this.pages[this.at].contains(n));
  }

  private focusFirst(): void {
    this.first?.focus();
  }

  /** The next one that way: straight on counts for more than near. */
  private nearest(from: HTMLElement, across: number, along: number): HTMLElement | undefined {
    const middle = (n: HTMLElement) => {
      const { x, y, width, height } = n.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    };
    // Up from the page is to the tab that it is of, wherever that is.
    if (along < 0 && from === this.first) return this.tabs[this.at];
    const [fx, fy] = middle(from);
    const ahead = this.stops
      .filter((n) => n !== from && !(this.tabs.includes(n) && !this.tabs.includes(from)))
      .map((n) => {
        const [x, y] = middle(n);
        const [on, off] = across !== 0 ? [(x - fx) * across, Math.abs(y - fy)] : [(y - fy) * along, Math.abs(x - fx)];
        return { n, on, off };
      })
      .filter(({ on }) => on > 4);
    if (across !== 0) return ahead.filter(({ off }) => off < 8).sort((a, b) => a.on - b.on)[0]?.n;
    return ahead.sort((a, b) => a.on + a.off * 0.3 - (b.on + b.off * 0.3))[0]?.n;
  }

  private show(at: number, focus = false, focusTab = false): void {
    this.remap.leave();
    this.at = at;
    this.tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === at));
      // The arrows go along them; Tab goes past them to the page.
      tab.tabIndex = i === at ? 0 : -1;
      this.pages[i].hidden = i !== at;
    });
    this.root.dataset.page = TITLES[at].toLowerCase();
    this.help.set('');
    if (focusTab) this.tabs[at].focus();
    if (focus) this.focusFirst();
  }

  private draw(page: HTMLElement, row: OptionRow): void {
    const root = el('rr-set', page);
    root.tabIndex = 0;
    root.hidden = row.kind === 'fullscreen' && !canFill();
    mark(root, row.kind === 'switch' || row.kind === 'fullscreen' ? 'switch' : row.kind === 'forget' || row.kind === 'read' ? 'button' : row.kind === 'level' ? 'slider' : 'spinbutton', row.label.toLowerCase());
    el('rr-set-label', root, row.label);
    const control = el('rr-set-control', root);
    const steps = row.kind !== 'switch' && row.kind !== 'fullscreen' && row.kind !== 'forget' && row.kind !== 'read';
    const arrow = (step: number) => {
      const node = button('rr-set-arrow', control, () => this.change(row, step));
      node.append(step < 0 ? '◄' : '►');
      node.tabIndex = -1;
      node.setAttribute('aria-hidden', 'true');
    };
    if (steps) arrow(-1);
    const bar = row.kind === 'level' ? el('rr-set-bar', control) : null;
    for (let i = 0; bar && i < 10; i++) el('rr-set-pip', bar);
    const value = new Readout('rr-set-value', control);
    if (steps) arrow(1);
    root.addEventListener('mousedown', (e) => e.preventDefault());
    root.addEventListener('focus', () => this.help.set(row.help));
    root.addEventListener('click', (e) => {
      root.focus();
      const at = bar && e.target instanceof Node && bar.contains(e.target) ? [...bar.children].findIndex((pip) => pip.contains(e.target as Node)) : -1;
      if (at >= 0 && row.kind === 'level') this.options.set({ [row.name]: (at + 1) / 10 });
      // An arrow has done it already.
      else if (!(e.target as Element).closest?.('.rr-set-arrow')) this.press(row);
    });
    this.drawn.push({ row, root, value, bar });
  }

  /** Confirm on a row: the other of two, or the next of several. A level takes left and right. */
  private press(row: OptionRow): void {
    if (row.kind === 'forget') this.forget();
    else if (row.kind === 'read') this.read(row.leaflet);
    else if (row.kind !== 'level' && row.kind !== 'timing') this.change(row, 1);
  }

  /** Opens one of the leaflets, or goes back to the row of the one that was open. */
  private read(leaflet: Leaflet | null): void {
    this.reader.show(leaflet);
    this.title.set(leaflet ? LEAFLETS[leaflet] : 'OPTIONS');
    this.help.set('');
    if (leaflet) this.reading = leaflet;
    else this.drawn.find(({ row }) => row.kind === 'read' && row.leaflet === this.reading)?.root.focus();
  }

  private change(row: OptionRow, step: number): void {
    const { options } = this;
    if (row.kind === 'switch') options.toggle(row.name);
    if (row.kind === 'choice') options.cycle(row.name, step);
    if (row.kind === 'level') options.adjust(row.name, step);
    if (row.kind === 'timing') options.adjustTiming(step * TIMING_STEP);
    if (row.kind === 'fullscreen') void toggleFullscreen();
  }

  private forget(): void {
    if (this.armed === null) {
      this.armed = setTimeout(() => this.disarm(), SURE);
      this.fill();
      return;
    }
    this.disarm();
    this.parts.forgetRecords();
    this.help.set('Forgotten. They are all up for grabs.');
  }

  private disarm(): void {
    if (this.armed !== null) clearTimeout(this.armed);
    this.armed = null;
    this.fill();
  }

  private fill(): void {
    const { options } = this;
    const range = (node: HTMLElement, now: number, least: number, most: number, text: string) => {
      for (const [name, value] of [['valuemin', least], ['valuemax', most], ['valuenow', now], ['valuetext', text]] as const) node.setAttribute(`aria-${name}`, String(value));
    };
    for (const { row, root, value, bar } of this.drawn) {
      if (row.kind === 'switch' || row.kind === 'fullscreen') {
        const on = row.kind === 'switch' ? options[row.name] : document.fullscreenElement !== null;
        root.setAttribute('aria-checked', String(on));
        value.set(on ? 'ON' : 'OFF');
      } else if (row.kind === 'choice') {
        const at = (CHOICES[row.name] as readonly unknown[]).indexOf(options[row.name]);
        value.set(row.words[at]);
        range(root, at, 0, row.words.length - 1, row.words[at].toLowerCase());
      } else if (row.kind === 'level') {
        const level = Math.round(options[row.name] * 10);
        value.set(String(level));
        [...bar!.children].forEach((pip, i) => pip.classList.toggle('rr-lit', i < level));
        range(root, level, 0, 10, String(level));
      } else if (row.kind === 'timing') {
        const text = timingText(options.timing);
        value.set(text);
        range(root, options.timing, -MOST_TIMING, MOST_TIMING, text);
      } else if (row.kind === 'read') value.set('►');
      else value.set(this.armed === null ? '' : 'SURE?');
    }
    this.remap.fill();
    this.preview.fill(options);
  }
}
