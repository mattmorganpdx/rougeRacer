import type { GameView } from '../core/game';
import type { Track } from '../track/types';
import { cssColor } from './field';
import { lost } from './jam';

/** Side of the square the map is drawn in, and the margin left round it for the dots, in SVG units. */
const SIZE = 100;
const MARGIN = 7;
/** Track samples per point of the outline. */
const STRIDE = 4;
/** From the start line to the arrow, in SVG units. */
const ARROW_AT = 9;

export interface MapPoint {
  x: number;
  y: number;
}

export interface MapFit {
  /** What the map takes up. The longer of the two is `size`. */
  width: number;
  height: number;
  /** World to map. */
  project(x: number, z: number): MapPoint;
}

/**
 * The largest map of `points` that fits a square of `size`, with no more round it than the margin: north (+z) up and
 * undistorted, which puts +x on the left.
 */
export function fitMap(points: readonly { x: number; z: number }[], size: number, margin: number): MapFit {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const scale = (size - 2 * margin) / Math.max(maxX - minX, maxZ - minZ);
  return {
    width: (maxX - minX) * scale + 2 * margin,
    height: (maxZ - minZ) * scale + 2 * margin,
    project: (x, z) => ({ x: margin + (maxX - x) * scale, y: margin + (maxZ - z) * scale }),
  };
}

/** Where to draw an arrow for the way the race goes, a little past the start line, and its turn in degrees clockwise from up. */
export function startArrow({ samples, sampleSpacing }: Pick<Track, 'samples' | 'sampleSpacing'>, { project }: Pick<MapFit, 'project'>): MapPoint & { turn: number } {
  const [from, along] = [samples[0].pos, samples[1].pos].map(({ x, z }) => project(x, z));
  const perMetre = Math.hypot(along.x - from.x, along.y - from.y) / sampleSpacing;
  const { pos, tangent } = samples[Math.round(ARROW_AT / perMetre / sampleSpacing) % samples.length];
  return { ...project(pos.x, pos.z), turn: (Math.atan2(-tangent.x, tangent.z) * 180) / Math.PI };
}

export function svg(tag: string, className: string, parent: Element, attributes: Record<string, string | number> = {}): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  node.setAttribute('class', className);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  parent.appendChild(node);
  return node;
}

/** The outline of a track with its start line and, if asked for, which way round it goes. Its shape is that of the track. */
export class TrackMap {
  protected fit!: MapFit;
  protected root: SVGElement;
  private road: SVGElement;

  constructor(parent: HTMLElement, track: Track, private directed = false) {
    this.root = svg('svg', 'rr-map', parent, { 'aria-hidden': 'true' });
    this.road = svg('g', '', this.root);
    this.setTrack(track);
  }

  setTrack(track: Track): void {
    const centre = track.samples.map((s) => s.pos);
    const fit = (this.fit = fitMap(centre, SIZE, MARGIN));
    this.root.setAttribute('viewBox', `0 0 ${fit.width.toFixed(1)} ${fit.height.toFixed(1)}`);
    this.root.style.setProperty('--wide', (fit.width / SIZE).toFixed(3));
    this.root.style.setProperty('--high', (fit.height / SIZE).toFixed(3));
    this.road.replaceChildren();
    const points = centre
      .filter((_, i) => i % STRIDE === 0)
      .map(({ x, z }) => fit.project(x, z))
      .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    svg('polygon', 'rr-map-edge', this.road, { points });
    svg('polygon', 'rr-map-road', this.road, { points });
    // Its dashes run in the order of the points, which is the way the race goes.
    if (this.directed) svg('polygon', 'rr-map-flow', this.road, { points });

    const { pos, right } = track.samples[0];
    const { x, y } = fit.project(pos.x, pos.z);
    const [dx, dy] = [-right.x * 4, -right.z * 4];
    svg('line', 'rr-map-start', this.road, { x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy });
    if (!this.directed) return;
    const { turn, ...at } = startArrow(track, fit);
    svg('path', 'rr-map-arrow', this.road, { d: 'M0 -6 L5 4 L0 1.6 L-5 4 Z', transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${turn.toFixed(0)})` });
  }
}

/** The shape of each band, for whoever goes by shapes: a star, a triangle and a square on its corner. The circle is for everybody else. */
const SHAPES: Readonly<Record<string, string>> = {
  lumigrams: 'M0 -1.5 L0.42 -0.5 L1.45 -0.45 L0.65 0.22 L0.9 1.25 L0 0.68 L-0.9 1.25 L-0.65 0.22 L-1.45 -0.45 L-0.42 -0.5 Z',
  misfires: 'M0 -1.35 L1.3 1 L-1.3 1 Z',
  zingers: 'M0 -1.35 L1.35 0 L0 1.35 L-1.35 0 Z',
};

/** Somebody on a map. CSS shows either the circle or the shape. */
export function mapDot(map: SVGElement, band: string, isPlayer: boolean, fill: string, stroke: string): SVGElement {
  const node = svg('g', isPlayer ? 'rr-dot rr-dot-me' : 'rr-dot', map, { fill, stroke: isPlayer ? '#fff' : stroke });
  const r = isPlayer ? 5 : 3;
  svg('circle', '', node, { r });
  svg('path', '', node, { d: SHAPES[band], transform: `scale(${r * 1.15})`, 'vector-effect': 'non-scaling-stroke' });
  return node;
}

/** The map of the race HUD: everybody's place on the track. */
export class MiniMap extends TrackMap {
  private dots = new Map<string, { node: SVGElement; at: string }>();
  /** The field the dots were last drawn for. */
  private field: GameView['racers'] | null = null;

  private drawDots(racers: GameView['racers']): void {
    for (const { node } of this.dots.values()) node.remove();
    this.dots.clear();
    // The player is first in the field and has to be drawn last to end up on top.
    for (const { id, driver, isPlayer } of [...racers].reverse()) {
      const node = mapDot(this.root, driver.band, isPlayer, cssColor(driver.colors.body), cssColor(driver.colors.accent));
      this.dots.set(id, { node, at: '' });
    }
  }

  /** Everybody somewhere they are not, until the next `update`. */
  scramble(tick: number): void {
    [...this.dots.values()].forEach((dot, i) => {
      const { x, y } = lost(i, tick);
      dot.at = '';
      dot.node.setAttribute('transform', `translate(${(x * this.fit.width).toFixed(1)} ${(y * this.fit.height).toFixed(1)})`);
    });
  }

  /** The ghost's is a ring. */
  private ghost: SVGElement | null = null;

  update(racers: GameView['racers'], ghost: GameView['ghost'] = null): void {
    if (ghost) {
      this.ghost ??= svg('circle', 'rr-dot-ghost', this.root, { r: 3.6 });
      const { x, y } = this.fit.project(ghost.car.x, ghost.car.z);
      this.ghost.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    } else {
      this.ghost?.remove();
      this.ghost = null;
    }
    if (racers !== this.field) {
      this.field = racers;
      this.drawDots(racers);
    }
    for (const { id, car } of racers) {
      const dot = this.dots.get(id);
      if (!dot) continue;
      const { x, y } = this.fit.project(car.x, car.z);
      const at = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
      if (at === dot.at) continue;
      dot.at = at;
      dot.node.setAttribute('transform', at);
    }
  }
}
