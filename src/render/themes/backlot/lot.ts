import type { TrackField } from '../../field';
import { add, type GeoBuilder, mul, norm, rng, scaleHex, type SectorBuilder, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import type { SignBuilder } from '../../signs';
import type { Steps } from '../../steps';
import { LOT } from './palette';
import { lengthOf, type Place, placeAt, placeIn, type Plot } from './place';
import { ball, cart, crate, cypress, flats, frame, hedge, lorry, rail, ring, shed, spot, table, topiary } from './props';
import { WINGS } from './stages';

const SHEDS: readonly (readonly [body: number, trim: number])[] = [
  [LOT.cream, LOT.coral],
  [0x6fc0b8, LOT.cream],
  [0xffb890, LOT.tealDark],
  [0xf4d890, LOT.teal],
  [0x8fb8d0, LOT.cream],
];

/** Everything outdoors but the landmarks, whose plots are `taken`. */
export function buildLot(field: TrackField, sectors: SectorBuilder, signs: SignBuilder, taken: readonly Plot[]): Steps<void> {
  return new Lot(field, sectors, signs, [...taken]).build();
}

class Lot {
  private rand = rng(808);
  private night: boolean;

  constructor(
    private field: TrackField,
    private sectors: SectorBuilder,
    private signs: SignBuilder,
    private taken: Plot[],
  ) {
    this.night = field.track.def.night ?? false;
  }

  *build(): Steps<void> {
    for (const part of [this.food, this.avenue, this.yard, this.trucks, this.gate, this.alleys, this.farSheds, this.lamps]) {
      part.call(this);
      yield;
    }
  }

  /** Whether a round footprint is free and `gap` clear of every road, counting a stage's walls as road. If so it is taken. */
  private claim(p: V3, r: number, gap: number): boolean {
    if (this.taken.some((o) => (o.x - p[0]) ** 2 + (o.z - p[2]) ** 2 < (o.r + r) ** 2)) return false;
    const { samples } = this.field.track;
    for (let i = 0; i < samples.length; i += 2) {
      const c = samples[i];
      const edge = c.width / 2 + (this.field.indoors[i] ? WINGS + 2 : 0);
      if ((c.pos.x - p[0]) ** 2 + (c.pos.z - p[2]) ** 2 < (edge + r + gap) ** 2) return false;
    }
    this.taken.push({ x: p[0], z: p[2], r });
    return true;
  }

  private along(kind: string, metres: number, put: (place: Place, k: number, side: 1 | -1) => void): void {
    const count = Math.floor(lengthOf(this.field, kind) / metres);
    for (let k = 0; k < count; k++) {
      for (const side of [-1, 1] as const) {
        const place = placeIn(this.field, kind, (k + 0.5) / count, side);
        if (place) put(place, k, side);
      }
    }
  }

  private onGround(p: V3, lift = 0): V3 {
    return [p[0], this.field.ground(p[0], p[2]).y + lift, p[2]];
  }

  /** Numbered stages down both sides, behind the crowd. */
  private avenue(): void {
    this.along('avenue', 42, ({ c, inward, at }, k, side) => {
      const [w, h, d] = [37, 15 + this.rand() * 4, 34];
      const base = at(13 + d / 2);
      if (!this.claim(base, 19, 10)) return;
      const [body, trim] = SHEDS[(k + (side > 0 ? 2 : 0)) % SHEDS.length];
      shed(this.sectors.at(c.s), base, inward, [w, h, d], body, trim, 11 + k * 2 + (side > 0 ? 1 : 0), this.night);
      this.signs.add(k % 2 ? 'QUIET PLEASE' : 'ON AIR', add(at(13 - 0.35), [0, 11.4, 0]), inward, 9, 2.25);
    });
    this.along('avenue', 34, ({ c, inward, ahead, at }, k, side) => {
      const g = this.sectors.at(c.s);
      if ((k + (side > 0 ? 1 : 0)) % 2) return;
      // A lamp on a stand, at the foot of the seats.
      const foot = at(1.4);
      const p = frame(foot, inward);
      for (const [x, z] of [[0.8, 0], [-0.4, 0.7], [-0.4, -0.7]]) g.tube(p(x, 0, z), p(0, 1.6, 0), 0.07, 0.07, 3, LOT.ink);
      g.tube(p(0, 1.6, 0), p(0, 4.8, 0), 0.08, 0.08, 4, LOT.ink);
      spot(g, add(foot, [0, 5.7, 0]), k % 4 ? inward : mul(ahead, -1), 0xfff4c0, 1.5);
    });
  }

  /** Far too large, and none of it edible. */
  private food(): void {
    const dishes = [doughnut, burger, icecream, hotdog, sundae];
    dishes.forEach((dish, k) => {
      const place = placeIn(this.field, 'yard', 0.44 + k * 0.12, k % 2 ? -1 : 1);
      if (!place) return;
      const base = place.at(9.5);
      if (this.claim(base, 6.5, 0.5)) dish(this.sectors.at(place.c.s), add(base, [0, -0.4, 0]), place.inward, place.ahead);
    });
  }

  private yard(): void {
    this.along('yard', 15, ({ c, inward, ahead, at }, k, side) => {
      const g = this.sectors.at(c.s);
      const base = at(8 + this.rand() * 2, -0.3);
      const roll = (k * 3 + (side > 0 ? 1 : 0)) % 5;
      if (roll > 3 || !this.claim(base, 3, 2)) return;
      // Turned to meet the traffic.
      if (roll < 2) flats(g, base, norm(add(inward, mul(ahead, this.field.track.def.reversed ? 0.9 : -0.9))), k * 2 + side);
      else for (const [x, y, z] of [[0, 0, 0], [1.9, 0, 0.3], [0.8, 1.8, 0.1]]) crate(g, frame(base, inward)(x, y, z), inward, 1.8, y ? LOT.card : LOT.cardDark);
    });
    this.along('yard', 26, ({ c, at }) => {
      const base = this.onGround(at(26 + this.rand() * 30));
      if (this.claim(base, 2, 12)) cypress(this.sectors.at(c.s), base, 9 + this.rand() * 6);
    });
  }

  private trucks(): void {
    const paint: [number, number][] = [[LOT.cream, LOT.coral], [0xffffff, LOT.teal], [LOT.gold, PAL.red], [0xb8e0e8, PAL.pink]];
    this.along('trucks', 14.5, ({ c, inward, ahead, at }, k, side) => {
      const g = this.sectors.at(c.s);
      const base = at(4.3, -0.15);
      if (!this.claim(base, 4.4, -1.6)) return;
      const n = k + (side > 0 ? 2 : 0);
      const [body, stripe] = paint[n % paint.length];
      const nose = k % 2 ? ahead : mul(ahead, -1);
      lorry(g, base, nose, body, stripe);
      const middle = add(base, add(mul(nose, -1.2), add(mul(inward, 1.42), [0, 3.15, 0])));
      this.signs.add(n % 2 ? 'COSTUMES' : 'CATERING', middle, inward, 5.6, 1.4);
      for (const s of [-1, 1]) {
        const p = add(at(10.5, -0.3), mul(ahead, s * 3.4));
        if (!this.claim(p, 1.6, 7)) continue;
        if (n % 2) rail(g, p, inward, k + s);
        else table(g, p, stripe);
      }
    });
  }

  private gate(): void {
    this.along('gate', 9, ({ c, side: here, ahead, at, i }, k) => {
      const g = this.sectors.at(c.s);
      const bend = Math.abs(this.field.curvature[i]);
      // None on the inside of the loop, which would hide the fountain.
      const inside = bend > 1 / 60 && this.field.curvature[i] * here > 0;
      if (!inside && this.claim(at(3.4), 1.1, 1.8)) topiary(g, at(3.4, -0.2));
      if (bend < 1 / 200 && k % 2) hedge(g, at(5.4, -0.2), ahead, 7);
    });
  }

  /** The gaps between the zones: carts, crates and a corner of somebody else's set. */
  private alleys(): void {
    const { zones, track } = this.field;
    const step = Math.round(12 / track.sampleSpacing);
    for (let i = 0; i < zones.length; i += step) {
      if (zones[i] !== null) continue;
      for (const side of [-1, 1] as const) {
        const { c, inward, ahead, at } = placeAt(this.field, i, side);
        const g = this.sectors.at(c.s);
        const base = at(5 + this.rand() * 2, -0.15);
        if (!this.claim(base, 2.4, 1.5)) continue;
        const roll = this.rand();
        if (roll < 0.3) cart(g, base, ahead, [PAL.pink, LOT.teal, LOT.gold][i % 3]);
        else if (roll < 0.6) crate(g, base, inward, 2, LOT.card);
        else if (roll < 0.85) flats(g, base, inward, i);
      }
    }
  }

  /** The rest of the studio, out to where the haze takes it. */
  private farSheds(): void {
    const { samples } = this.field.track;
    const step = Math.round(30 / this.field.track.sampleSpacing);
    let number = 31;
    for (const out of [44, 95, 160]) {
      for (let i = 0; i < samples.length; i += step) {
        if (this.field.zones[i] === 'yard' && out < 90) continue;
        for (const side of [-1, 1] as const) {
          const { c, inward, at } = placeAt(this.field, i, side);
          const [w, h, d] = [30 + this.rand() * 14, 12 + this.rand() * 8, 28 + this.rand() * 12];
          const base = this.onGround(at(out + this.rand() * 14));
          if (this.rand() < 0.25 || !this.claim(base, Math.hypot(w, d) * 0.5, 13)) continue;
          const [body, trim] = SHEDS[Math.floor(this.rand() * SHEDS.length)];
          shed(this.sectors.at(c.s), base, inward, [w, h, d], body, trim, number++ % 100, this.night);
        }
      }
    }
  }

  /** Yard lamps, which matter most after dark. */
  private lamps(): void {
    const { zones, track } = this.field;
    const step = Math.round(38 / track.sampleSpacing);
    // One in front of a stage would hide its number.
    const nearStage = (i: number) => [-20, -10, 0, 10, 20].some((d) => this.field.indoors[(i + d + zones.length) % zones.length]);
    for (let i = 0; i < zones.length; i += step) {
      if (zones[i] === 'avenue') continue;
      for (const side of [-1, 1] as const) {
        const j = (i + (side > 0 ? step >> 1 : 0)) % zones.length;
        if (nearStage(j)) continue;
        const { c, inward, ahead, at } = placeAt(this.field, j, side);
        if (this.field.clearance(at(1.3)[0], at(1.3)[2]) < 1) continue;
        const g = this.sectors.at(c.s);
        const top = at(1.3, 8);
        g.tube(at(1.3, -0.3), top, 0.15, 0.1, 5, LOT.steel);
        g.tube(add(top, mul(ahead, -1.1)), add(top, mul(ahead, 1.1)), 0.09, 0.09, 4, LOT.steel);
        for (const s of [-0.8, 0.8]) g.box(add(top, add(mul(ahead, s), mul(inward, 0.25))), [0.9, 0.6, 0.35], this.night ? 0xfff4c0 : LOT.cream, { forward: inward, unlit: true });
      }
    }
  }
}

function doughnut(g: GeoBuilder, base: V3, inward: V3, ahead: V3): void {
  const centre = add(base, [0, 5.4, 0]);
  // Turned a little to meet the traffic.
  const u = mul(add(ahead, mul(inward, 0.7)), 0.82);
  const up: V3 = [0, 1, 0];
  ring(g, centre, u, up, 3.5, 1.75, () => 0xd8964a, false, 16, 8);
  for (const s of [-1, 1]) {
    const icing = add(centre, mul(inward, s * 0.42));
    ring(g, icing, u, up, 3.5, 1.5, (k) => (k % 2 ? PAL.pink : scaleHex(PAL.pink, 1.12)), false, 16, 8);
  }
  const sprinkles = [PAL.yellow, PAL.cyan, PAL.white, PAL.mint];
  for (let k = 0; k < 30; k++) {
    const [a, r] = [k * 2.4, 3.5 + Math.sin(k * 7.1) * 0.8];
    for (const s of [-1, 1]) {
      const p = add(centre, add(add(mul(u, Math.cos(a) * r), [0, Math.sin(a) * r, 0]), mul(inward, s * 1.8)));
      g.box(p, [0.5, 0.2, 0.3], sprinkles[k % 4], { forward: inward, unlit: true });
    }
  }
  g.box(base, [4.5, 0.9, 3], LOT.wood, { forward: inward });
}

function burger(g: GeoBuilder, base: V3): void {
  const layer = (y0: number, y1: number, r0: number, r1: number, color: number, sides = 12) => g.tube(add(base, [0, y0, 0]), add(base, [0, y1, 0]), r0, r1, sides, color);
  layer(0, 1.6, 3.8, 4.2, 0xe0a050);
  layer(1.6, 2, 4.7, 4.7, 0x6fcf4a, 9);
  layer(2, 3.2, 4.3, 4.3, 0x7a3f28);
  layer(3.2, 3.5, 4.5, 4.4, LOT.gold, 4);
  layer(3.5, 4, 4.2, 4.2, 0xe8443a);
  layer(4, 5.2, 4.3, 3.7, 0xe8aa58);
  layer(5.2, 6.3, 3.7, 2.2, 0xf0b868);
  layer(6.3, 6.7, 2.2, 0.6, 0xf4c47c);
  for (let k = 0; k < 12; k++) {
    const [a, r] = [k * 2.4, 1.4 + (k % 3)];
    g.box(add(base, [Math.cos(a) * r, 6.5 - r * 0.38, Math.sin(a) * r]), [0.4, 0.2, 0.25], 0xfff4d0, { unlit: true });
  }
}

function icecream(g: GeoBuilder, base: V3): void {
  g.box(base, [3.6, 1, 3.6], LOT.teal);
  g.tube(add(base, [0, 0.8, 0]), add(base, [0, 6, 0]), 0.35, 2.3, 9, 0xe0a050);
  ball(g, add(base, [0, 7, 0]), 2.5, () => 0xffc0d8, false, 10, 6);
  ball(g, add(base, [0, 9.6, 0]), 2, () => 0xa0f0d0, false, 10, 6);
  ball(g, add(base, [0, 11.7, 0]), 0.7, () => PAL.red, false, 7, 5);
}

function hotdog(g: GeoBuilder, base: V3, inward: V3, ahead: V3): void {
  const at = (x: number, y: number, z: number) => add(base, add(mul(ahead, x), add(mul(inward, z), [0, y, 0])));
  for (const z of [-1.1, 1.1]) g.tube(at(-4.2, 2.4, z), at(4.2, 2.4, z), 1.5, 1.5, 8, 0xe8b060);
  g.tube(at(-5.2, 3.6, 0), at(5.2, 3.6, 0), 1.15, 1.15, 8, 0xd8503a);
  for (let k = 0; k < 9; k++) g.tube(at(-4.4 + k, 4.8, k % 2 ? 0.55 : -0.55), at(-3.4 + k, 4.8, k % 2 ? -0.55 : 0.55), 0.24, 0.24, 4, PAL.yellow, true);
  for (const x of [-3, 3]) g.box(at(x, 0, 0), [3.4, 1.3, 0.6], LOT.wood, { forward: ahead });
}

function sundae(g: GeoBuilder, base: V3): void {
  const y = (h: number): V3 => add(base, [0, h, 0]);
  g.tube(base, y(0.6), 2, 1.6, 9, 0xb8e8f0);
  g.tube(y(0.6), y(1.8), 0.5, 0.5, 7, 0xb8e8f0);
  g.tube(y(1.8), y(6), 1.1, 2.6, 10, 0xc8f0f8);
  for (const [h, r, c] of [[2.6, 1.55, PAL.pink], [3.9, 2.05, 0xfff0c0], [5, 2.45, 0x8a4a30]] as const) g.tube(y(h), y(h + 0.8), r, r + 0.35, 10, c);
  ball(g, y(6.8), 2.3, () => 0xfffaf0, false, 10, 6);
  ball(g, y(8.8), 1.3, () => 0xffffff, false, 8, 5);
  ball(g, y(10.3), 0.65, () => PAL.red, false, 7, 5);
  g.tube(add(base, [1.2, 6, 0]), add(base, [2.7, 11, 0.6]), 0.24, 0.24, 5, PAL.pink);
}
