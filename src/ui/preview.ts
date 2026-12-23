import type { Options } from '../core/options';
import { rexPortrait } from '../mc/portraits';
import { el, Readout } from './dom';
import { SPEED, speedIn } from './format';
import { mapDot, svg } from './minimap';

const DOTS: readonly { band: string; x: number; y: number; me?: boolean }[] = [
  { band: 'lumigrams', x: 22, y: 14 },
  { band: 'misfires', x: 58, y: 12 },
  { band: 'zingers', x: 80, y: 30 },
  { band: 'lumigrams', x: 40, y: 44, me: true },
];

/**
 * A corner of a race, next to the options: made of the same parts as the real thing, so that whatever is set shows in it at once.
 * `data-` attributes on the root say what is set, and CSS does the rest.
 */
export class Preview {
  private speed: Readout;
  private units: Readout;

  constructor(parent: HTMLElement) {
    const root = el('rr-preview', parent);
    root.setAttribute('aria-hidden', 'true');
    el('rr-label', root, 'HOW IT LOOKS');
    const hud = el('rr-preview-hud', root);

    const clock = el('rr-clock rr-low', hud);
    const face = el('rr-clock-face', clock);
    el('rr-clock-whole', face, '7');
    el('rr-clock-tenth', face, '.4');

    const speed = el('rr-plate rr-speed', hud);
    this.speed = new Readout('rr-speed-value', speed);
    this.units = new Readout('rr-label', speed);

    const place = el('rr-place rr-gained', hud);
    el('rr-place-number', place, '4');
    el('rr-place-suffix', place, 'TH');
    el('rr-place-total', place, '/9');

    const map = svg('svg', 'rr-map', hud, { viewBox: '0 0 100 58' });
    for (const kind of ['edge', 'road']) svg('polygon', `rr-map-${kind}`, map, { points: '14,20 40,8 84,14 90,36 60,50 24,46' });
    for (const { band, x, y, me } of DOTS) mapDot(map, band, me === true, `var(--${band})`, '#1a0833').setAttribute('transform', `translate(${x} ${y})`);

    const glam = el('rr-glam', hud);
    glam.dataset.mode = 'ready';
    el('rr-glam-label', el('rr-glam-head', glam), 'SHOWTIME');
    el('rr-glam-fill', el('rr-glam-tube', glam));

    // Not a card of the MCs, which come and go.
    const card = el('rr-preview-card', root);
    card.append(rexPortrait());
    const panel = el('mc-panel', card);
    el('mc-name', panel, 'REX');
    el('mc-text', panel, "Sideways! She's SIDEWAYS! Is she supposed to be sideways?!");
  }

  fill({ units }: Options): void {
    this.speed.set(String(speedIn(units, { vx: 52, vz: 0 })));
    this.units.set(SPEED[units].label);
  }
}
