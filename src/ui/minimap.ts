import type { GameView } from '../core/game';
import type { Track } from '../track/types';
import { cssColor } from './field';

/** Side of the square the map is drawn in, and the margin left round it for the dots, in SVG units. */
const SIZE = 100;
const MARGIN = 7;
/** Track samples per point of the outline. */
const STRIDE = 4;

export interface MapPoint {
  x: number;
  y: number;
}

/**
 * World to map, for a square map that just fits `points`: north (+z) up and undistorted, which puts +x on the left.
 */
export function mapProjection(points: readonly { x: number; z: number }[], size: number, margin: number): (x: number, z: number) => MapPoint {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const scale = (size - 2 * margin) / Math.max(maxX - minX, maxZ - minZ);
  const [midX, midZ] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  return (x, z) => ({ x: size / 2 - (x - midX) * scale, y: size / 2 - (z - midZ) * scale });
}

function svg(tag: string, className: string, parent: Element, attributes: Record<string, string | number> = {}): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  node.setAttribute('class', className);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  parent.appendChild(node);
  return node;
}

export class MiniMap {
  private project!: (x: number, z: number) => MapPoint;
  private root: SVGElement;
  private road: SVGElement;
  private dots = new Map<string, { node: SVGElement; at: string }>();
  /** The field the dots were last drawn for. */
  private field: GameView['racers'] | null = null;

  constructor(parent: HTMLElement, track: Track) {
    this.root = svg('svg', 'rr-map', parent, { viewBox: `0 0 ${SIZE} ${SIZE}` });
    this.road = svg('g', '', this.root);
    this.setTrack(track);
  }

  setTrack(track: Track): void {
    const centre = track.samples.map((s) => s.pos);
    this.project = mapProjection(centre, SIZE, MARGIN);
    this.road.replaceChildren();
    const outline = centre
      .filter((_, i) => i % STRIDE === 0)
      .map(({ x, z }) => this.project(x, z))
      .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    svg('polygon', 'rr-map-edge', this.road, { points: outline });
    svg('polygon', 'rr-map-road', this.road, { points: outline });

    const { pos, right } = track.samples[0];
    const { x, y } = this.project(pos.x, pos.z);
    const [dx, dy] = [-right.x * 4, -right.z * 4];
    svg('line', 'rr-map-start', this.road, { x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy });
  }

  private drawDots(racers: GameView['racers']): void {
    for (const { node } of this.dots.values()) node.remove();
    this.dots.clear();
    // The player is first in the field and has to be drawn last to end up on top.
    for (const { id, driver, isPlayer } of [...racers].reverse()) {
      const node = svg('circle', isPlayer ? 'rr-dot rr-dot-me' : 'rr-dot', this.root, {
        r: isPlayer ? 5 : 3,
        fill: cssColor(driver.colors.body),
        stroke: isPlayer ? '#fff' : cssColor(driver.colors.accent),
      });
      this.dots.set(id, { node, at: '' });
    }
  }

  update(racers: GameView['racers']): void {
    if (racers !== this.field) {
      this.field = racers;
      this.drawDots(racers);
    }
    for (const { id, car } of racers) {
      const dot = this.dots.get(id);
      if (!dot) continue;
      const { x, y } = this.project(car.x, car.z);
      const at = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
      if (at === dot.at) continue;
      dot.at = at;
      dot.node.setAttribute('transform', at);
    }
  }
}
