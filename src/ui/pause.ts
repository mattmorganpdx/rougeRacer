import { CAPS, el, prompt, type Readout } from './dom';

export interface PauseActions {
  resume(): void;
  restart(): void;
  quit(): void;
  toggleSound(): void;
}

export class PauseScreen {
  private sound: Readout;

  constructor(root: HTMLElement, { resume, restart, quit, toggleSound }: PauseActions) {
    const screen = el('rr-screen rr-pause', root);
    el('rr-headline', screen, 'PAUSED');
    el('rr-tagline', screen, "WE'LL BE RIGHT BACK");
    const prompts = el('rr-prompts', screen);
    prompt(prompts, CAPS.pause, 'RESUME', resume);
    prompt(prompts, CAPS.retry, 'RESTART', restart);
    prompt(prompts, CAPS.back, 'QUIT', quit);
    this.sound = prompt(el('rr-prompts', screen), CAPS.mute, '', toggleSound);
  }

  update(muted: boolean): void {
    this.sound.set(muted ? 'SOUND: OFF' : 'SOUND: ON');
  }
}
