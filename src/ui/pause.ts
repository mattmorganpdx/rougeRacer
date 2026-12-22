import { el, prompt } from './dom';

export interface PauseActions {
  resume(): void;
  restart(): void;
  quit(): void;
}

export class PauseScreen {
  constructor(root: HTMLElement, { resume, restart, quit }: PauseActions) {
    const screen = el('rr-screen rr-pause', root);
    el('rr-headline', screen, 'PAUSED');
    el('rr-tagline', screen, "WE'LL BE RIGHT BACK");
    const prompts = el('rr-prompts', screen);
    prompt(prompts, 'ESC', 'RESUME', resume);
    prompt(prompts, null, 'RESTART', restart);
    prompt(prompts, null, 'TITLE', quit);
  }
}
