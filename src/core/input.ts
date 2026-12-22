import type { CarInput } from '../car/types';

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  throttle: ['ArrowUp', 'KeyW'],
  brake: ['ArrowDown', 'KeyS'],
  showtime: ['Space'],
} as const;

export class Input {
  private down = new Set<string>();

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      this.down.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  private held(action: keyof typeof KEYS): boolean {
    return KEYS[action].some((code) => this.down.has(code));
  }

  read(): CarInput {
    return {
      steer: (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0),
      throttle: this.held('throttle') ? 1 : 0,
      brake: this.held('brake') ? 1 : 0,
      showtime: this.held('showtime'),
    };
  }
}
