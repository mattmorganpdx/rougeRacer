import * as THREE from 'three';
import type { TrackField } from '../../field';
import { add, type Bake, GeoBuilder, mul, norm, scaleHex, type SectorBuilder, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, onRoad, rightOf } from '../../road';
import { BILLBOARD, type SignBuilder } from '../../signs';
import { LOT } from './palette';
import { facingTraffic, placeAt, placeIn, type Plot, toward } from './place';
import { acrossOf, ball, disc, frame, panel, ring, spot, truss } from './props';
import { overDoor } from './stages';

/** Returns the ground they take up. */
export function buildLandmarks(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): Plot[] {
  gantry(field, sectors, signs);
  cameraCrane(field, sectors);
  doorSigns(field, sectors, signs);
  return [waterTower(field, sectors, signs), poster(field, sectors, signs), frontGate(field, sectors, signs), tank(field, sectors)].filter((plot) => plot !== null);
}

const plot = ([x, , z]: V3, r: number): Plot => ({ x, z, r });

/** Over the start line: a lighting truss, the banner and a slate the size of a bus. */
function gantry(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const c = field.track.sampleAt(0);
  const g = sectors.at(0);
  const [f, r] = [forwardOf(c), rightOf(c)];
  const half = c.width / 2;
  const top = 11.5;
  for (const side of [-1, 1]) {
    const foot = onRoad(c, side * (half + 1.7), -0.3);
    for (const z of [-0.8, 0.8]) truss(g, add(foot, mul(f, z)), add(foot, add(mul(f, z), [0, top + 0.6, 0])), 1.5, 9, r, LOT.steel);
    g.box(foot, [2.6, 0.9, 3], LOT.ink, { forward: f });
  }
  for (const z of [-0.8, 0.8]) truss(g, add(onRoad(c, -(half + 2.6), top), mul(f, z)), add(onRoad(c, half + 2.6, top), mul(f, z)), 1.4, 18, UP, LOT.steel);
  for (const s of [-1, 1]) {
    for (const k of [-4, -3, 3, 4]) spot(g, add(onRoad(c, k * half * 0.235, top - 0.7), mul(f, s * 0.9)), mul(f, s), k % 2 ? 0xfff4c0 : LOT.orange, 1.7);
  }
  const banner = onRoad(c, 0, top - 1.2);
  g.box(add(banner, [0, -1.75, 0]), [12.6, 3.5, 2], LOT.orange, { forward: f, unlit: true });
  signs.add('GLAMOUR PRIX', add(banner, mul(f, -1.1)), mul(f, -1), 12, 3);
  signs.add('GLAMOUR PRIX', add(banner, mul(f, 1.1)), f, 12, 3);

  // The slate, with its stick up.
  const slate = onRoad(c, 0, top + 0.7);
  g.box(slate, [10, 5.4, 0.7], LOT.ink, { forward: f });
  for (const s of [-1, 1] as const) {
    const face = mul(f, s);
    const p = frame(add(slate, mul(face, 0.42)), face);
    for (const y of [1.7, 3.3]) panel(g, p(0, y, 0), face, 9.2, 0.16, LOT.cream, true);
    panel(g, p(0, 0.95, 0), face, 0.16, 1.4, LOT.cream, true);
    g.star(p(0, 4.4, 0), acrossOf(face), UP, 0.85, 0.12, LOT.gold);
    // Stripes on the frame and on the stick, which leans up from its left end as seen from in front.
    for (let k = 0; k < 8; k++) {
      const tone = k % 2 ? LOT.cream : LOT.ink;
      const x = (u: number) => -5 + u * 1.25;
      const lift = (u: number) => 5.6 + u * 1.25 * 0.36 * (s > 0 ? 1 : -1) + (s > 0 ? 0 : 3.6);
      g.quad(p(x(k), 5.4, 0), p(x(k + 1), 5.4, 0), p(x(k + 1), 6.2, 0), p(x(k), 6.2, 0), k % 2 ? LOT.ink : LOT.cream, face, true);
      g.quad(p(x(k), lift(k) + 0.6, 0), p(x(k + 1), lift(k + 1) + 0.6, 0), p(x(k + 1), lift(k + 1) + 1.8, 0), p(x(k), lift(k) + 1.8, 0), tone, face, true);
    }
  }
}

/** A camera on a long arm, reaching over the avenue. */
function cameraCrane(field: TrackField, sectors: SectorBuilder): void {
  // Fractions of the avenue count from the start line, since it runs over the end of the lap.
  const place = placeIn(field, 'avenue', 0.21, -1);
  if (!place) return;
  const g = sectors.at(place.c.s);
  const { inward, ahead } = place;
  const base = place.at(1.9, -0.1);
  g.box(base, [2.4, 1.3, 4.2], LOT.gold, { forward: ahead });
  g.tube(add(base, [0, 1.3, 0]), add(base, [0, 7.3, 0]), 0.55, 0.4, 6, LOT.ink);
  const pivot = add(base, [0, 7.3, 0]);
  const arm = (d: number): V3 => add(pivot, add(mul(inward, d), [0, d * 0.42, 0]));
  truss(g, arm(-4.5), arm(12), 1, 14, UP, PAL.red);
  g.box(add(arm(-4.5), [0, -1.4, 0]), [1.8, 1.6, 1.4], LOT.ink, { forward: inward });
  // The camera looks back down the avenue at whoever is coming.
  const back = mul(forwardOf(place.c), -1);
  const head = add(arm(12), [0, -1.5, 0]);
  const p = frame(head, back);
  g.box(p(0, 0, 0), [1.3, 1.2, 2.1], LOT.ink, { forward: back });
  g.tube(p(0, 0.6, 1), p(0, 0.6, 1.9), 0.35, 0.5, 7, LOT.steel);
  for (const z of [-0.65, 0.65]) g.tube(p(-0.2, 1.75, z), p(0.2, 1.75, z), 0.68, 0.68, 9, LOT.ink);
  g.box(p(0.5, 1, 1.06), [0.25, 0.25, 0.06], PAL.red, { forward: back, unlit: true });
}

/** On top of the hill, with the studio's name on it. */
function waterTower(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): Plot | null {
  const place = placeIn(field, 'yard', 0.3, 1);
  if (!place) return null;
  const g = sectors.at(place.c.s);
  const base = place.at(23);
  const y = (h: number): V3 => add(base, [0, h, 0]);
  const [legs, R] = [20, 7.4];
  for (let k = 0; k < 6; k++) {
    const leg = (j: number, t: number): V3 => {
      const a = ((j % 6) / 6) * Math.PI * 2;
      const r = 7.6 - t * 2;
      return add(base, [Math.cos(a) * r, -6 + t * (legs + 6), Math.sin(a) * r]);
    };
    g.tube(leg(k, 0), leg(k, 1), 0.45, 0.4, 5, LOT.coral);
    for (const t of [0.35, 0.62, 0.86]) g.tube(leg(k, t), leg(k + 1, t), 0.16, 0.16, 3, LOT.steel);
    g.tube(leg(k, 0.35), leg(k + 1, 0.62), 0.12, 0.12, 3, LOT.steel);
  }
  g.tube(y(-4), y(legs), 0.9, 0.9, 7, LOT.steel);
  g.tube(y(legs - 1.8), y(legs + 0.6), 2, R, 14, scaleHex(LOT.cream, 0.85));
  g.tube(y(legs + 0.6), y(legs + 9), R, R, 14, LOT.cream);
  g.tube(y(legs + 0.4), y(legs + 1.5), R + 0.25, R + 0.25, 14, LOT.coral);
  g.tube(y(legs + 8), y(legs + 9), R + 0.25, R + 0.25, 14, LOT.coral);
  g.tube(y(legs + 9), y(legs + 13.4), R + 0.8, 0.4, 14, LOT.coral);
  ball(g, y(legs + 14), 0.8, () => PAL.red, true, 7, 5);
  g.star(y(legs + 17), acrossOf(forwardOf(place.c)), UP, 2.4, 0.5, LOT.gold);
  const facing = facingTraffic(field, base, place.c.s, 150);
  for (const s of [-1, 1]) signs.add('STUDIO 8X', add(y(legs + 4.8), mul(facing, s * (R + 0.7))), mul(facing, s), 12.4, 3.1);
  return plot(base, 13);
}

/** What is on tonight, on the outside of the long bend at the end of the lot. */
function poster(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): Plot | null {
  const yard = field.landmark('yard', 0);
  if (yard === null) return null;
  const n = field.track.samples.length;
  const back = Math.round(70 / field.track.sampleSpacing) * (field.track.def.reversed ? 1 : -1);
  const { c, at } = placeAt(field, (yard + back + n) % n, 1);
  let base: V3 | null = null;
  for (let out = 10; out < 40 && !base; out += 2) if (field.clearance(at(out)[0], at(out)[2]) > 9) base = at(out);
  if (!base) return null;
  const g = sectors.at(c.s);
  const facing = facingTraffic(field, base, c.s, 130);
  const p = frame(base, facing);
  const [w, h] = [22, 8.25];
  for (const x of [-0.34, 0, 0.34]) g.tube(p(x * w, -10, -0.6), p(x * w, 7, -0.6), 0.4, 0.35, 5, LOT.steel);
  g.box(p(0, 11 - h / 2 - 0.4, -0.35), [w + 0.9, h + 0.8, 0.5], LOT.gold, { forward: facing, unlit: true });
  signs.add(BILLBOARD, p(0, 11, 0), facing, w, h);
  for (const x of [-0.36, -0.12, 0.12, 0.36]) spot(g, p(x * w, 6.6, 1.6), mul(facing, -1), 0xfff4c0, 1.1);
  return plot(base, 12);
}

/** The middle of the loop in the gate zone, and how far it is to the road. Null if the road there does not go round. */
export function fountainSpot(field: TrackField): { centre: V3; room: number } | null {
  const round = field.track.samples.flatMap((c, i) => {
    const bend = field.curvature[i];
    return field.zones[i] === 'gate' && Math.abs(bend) > 1 / 48 && bend * (field.track.def.reversed ? -1 : 1) < 0 ? [{ c, r: 1 / bend }] : [];
  });
  if (!round.length) return null;
  const sum = round.reduce<V3>((a, { c, r }) => add(a, add([c.pos.x, c.pos.y, c.pos.z], mul(rightOf(c), r))), [0, 0, 0]);
  const centre = mul(sum, 1 / round.length);
  return { centre, room: field.clearance(centre[0], centre[2]) };
}

/** Where the public would come in, if it were not five in the morning: across the loop from the avenue. */
function frontGate(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): Plot | null {
  const fountain = fountainSpot(field);
  const place = placeIn(field, 'gate', 0.56, 1);
  if (!fountain || !place) return null;
  const g = sectors.at(place.c.s);
  const base = place.at(13);
  const facing = toward(base, { x: fountain.centre[0], z: fountain.centre[2] });
  const p = frame(base, facing);
  const box = (x: number, y: number, z: number, size: V3, color: number, unlit = false) => g.box(p(x, y, z), size, color, { forward: facing, unlit });
  for (const s of [-1, 1]) {
    box(s * 11, -6, 0, [5, 18, 5], LOT.cream);
    box(s * 11, 12, 0, [3.6, 3, 3.6], LOT.coral);
    box(s * 11, 15, 0, [2.2, 2.4, 2.2], LOT.cream);
    for (const x of [-1.2, 0, 1.2]) box(s * 11 + x, 1, 2.6, [0.4, 10, 0.3], LOT.teal);
    g.star(p(s * 11, 19.6, 0), acrossOf(facing), UP, 2.2, 0.5, LOT.gold);
    // The lot wall, away to either side.
    box(s * 26, -6, 0, [26, 10, 1.4], 0xffb890);
    box(s * 26, 4, 0, [26, 0.6, 2], LOT.cream);
    for (let k = 0; k < 6; k++) g.tube(p(s * (1 + k * 1.4), 0, 0), p(s * (1 + k * 1.4), 6 + k * 0.4, 0), 0.12, 0.12, 4, LOT.ink);
  }
  for (const y of [1, 5.6]) g.tube(p(-8.5, y, 0), p(8.5, y, 0), 0.14, 0.14, 4, LOT.ink);
  box(0, 9.2, 0, [17.4, 4.6, 1.6], LOT.teal);
  for (let k = 0; k < 13; k++) box(-8.1 + k * 1.35, 13.9, 0.4, [0.6, 0.6, 0.6], k % 2 ? LOT.gold : 0xffffff, true);
  signs.add('STUDIO 8X', p(0, 11.5, 0.9), facing, 15.6, 3.9);
  return plot(p(0, 0, -14), 26);
}

/** The red lamp over every elephant door. */
function doorSigns(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const S = field.track.samples;
  S.forEach((c, i) => {
    if (!field.indoors[i] || field.indoors[(i - 1 + S.length) % S.length]) return;
    const face = mul(forwardOf(c), -1);
    sectors.at(c.s).box(overDoor(c, 0, 9.7, face), [9.6, 2.7, 0.3], PAL.red, { forward: face, unlit: true });
    signs.add('ON AIR', add(overDoor(c, 0, 11.05, face), mul(face, 0.2)), face, 9.2, 2.3);
  });
}

/** Jets of water round a star. */
export class Fountain {
  readonly group = new THREE.Group();
  private jets: THREE.Mesh;

  static create(field: TrackField, light: Bake, material: THREE.Material): Fountain | null {
    const spot = fountainSpot(field);
    return spot && spot.room > 14 ? new Fountain(spot.centre, Math.min(13, spot.room - 7), light, material) : null;
  }

  private constructor(centre: V3, R: number, light: Bake, material: THREE.Material) {
    const g = new GeoBuilder(light);
    const flat = (r: number, y: number, color: number, unlit = false) => {
      const at = (k: number): V3 => [Math.cos((k / 20) * Math.PI * 2) * r, y, Math.sin((k / 20) * Math.PI * 2) * r];
      for (let k = 0; k < 20; k++) g.tri([0, y, 0], at(k + 1), at(k), color, unlit);
    };
    g.tube([0, -3, 0], [0, 1.3, 0], R, R, 20, LOT.cream);
    flat(R + 0.02, 1.32, LOT.coral);
    flat(R - 1, 1.36, LOT.water, true);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      g.box([Math.cos(a) * R * 0.62, 1.38, Math.sin(a) * R * 0.62], [1.6, 0.03, 0.4], 0xc8f8ff, { unlit: true });
    }
    g.tube([0, 1, 0], [0, 4, 0], 1.6, 1.1, 8, LOT.cream);
    g.tube([0, 4, 0], [0, 5, 0], 1.4, 4.4, 14, LOT.teal);
    g.tube([0, 5, 0], [0, 5.1, 0], 4.1, 4.1, 14, LOT.water, true);
    g.tube([0, 5, 0], [0, 8, 0], 0.8, 0.6, 7, LOT.cream);
    // A golden camera for a statue would have been too much, so there is a star.
    for (const across of [[1, 0, 0], [0, 0, 1]] as const) g.star([0, 11.4, 0], across, UP, 3.6, 0.8, LOT.gold);

    const w = new GeoBuilder();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const out = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
      const arc: [number, number][] = [[R - 1.6, 0], [R - 2.6, 3.4], [R - 4, 5], [R - 5.6, 4.6], [R - 7, 2.4]];
      arc.slice(1).forEach(([r, y], j) => w.tube(out(...arc[j]), out(r, y), 0.24 + j * 0.05, 0.29 + j * 0.05, 4, j % 2 ? 0xe8fcff : 0xa8ecf8));
      w.tube(out(4, 3.6), out(4.6, 0), 0.2, 0.42, 4, 0xc8f4fc);
    }
    this.jets = new THREE.Mesh(w.build(), material);
    this.jets.position.y = 1.36;
    this.group.add(new THREE.Mesh(g.build(), material), this.jets);
    this.group.position.set(centre[0], centre[1] - 0.6, centre[2]);
  }

  update(time: number): void {
    this.jets.scale.y = 1 + 0.12 * Math.sin(time * 3.1) + 0.05 * Math.sin(time * 7.7);
    this.jets.rotation.y = Math.floor(time * 10) * 0.012;
  }
}

/** The big tank on the long way round: a painted sea, a painted sky and half a ship. Only the extended route goes there. */
function tank(field: TrackField, sectors: SectorBuilder): Plot | null {
  const inside = field.track.samples.filter((_, i) => field.zones[i] === 'tank');
  if (!inside.length) return null;
  // The middle of what the road goes round.
  const [first, mid, last] = [inside[0], inside[inside.length >> 1], inside[inside.length - 1]].map((c) => c.pos);
  const [x, z] = [first.x * 0.3 + last.x * 0.25 + mid.x * 0.45, first.z * 0.3 + last.z * 0.25 + mid.z * 0.45];
  const R = Math.min(68, field.clearance(x, z) - 8);
  if (R < 20) return null;
  // Clear of the ground all the way across.
  const lie = Array.from({ length: 13 }, (_, k) => (k ? field.ground(x + Math.cos(k * 0.52) * R, z + Math.sin(k * 0.52) * R).y : field.ground(x, z).y));
  const centre: V3 = [x, Math.max(...lie) - 0.5, z];
  const g = sectors.at(field.track.project(mid.x, mid.z).s);
  const rim = (k: number, r: number, y: number): V3 => add(centre, [Math.cos((k / 28) * Math.PI * 2) * r, y, Math.sin((k / 28) * Math.PI * 2) * r]);
  for (let k = 0; k < 28; k++) {
    g.quad(rim(k, R, -9), rim(k + 1, R, -9), rim(k + 1, R, 0.8), rim(k, R, 0.8), k % 2 ? 0x2b7bc4 : LOT.cream, add(rim(k, R, 0), mul(centre, -1)));
    g.quad(rim(k, R, 0.8), rim(k + 1, R, 0.8), rim(k + 1, R - 1.2, 0.8), rim(k, R - 1.2, 0.8), LOT.cream, UP);
    for (let j = 0; j < 4; j++) {
      const [r0, r1] = [((R - 1.2) * j) / 4, ((R - 1.2) * (j + 1)) / 4];
      const tone = (k + j) % 2 ? LOT.water : 0x2fa8cc;
      if (j) g.quad(rim(k, r1, 0.5), rim(k + 1, r1, 0.5), rim(k + 1, r0, 0.5), rim(k, r0, 0.5), tone, UP, true);
      else g.tri(add(centre, [0, 0.5, 0]), rim(k + 1, r1, 0.5), rim(k, r1, 0.5), tone, true);
    }
  }
  // The sky, on a frame, facing whoever is arriving. The road goes on round behind it.
  const view = toward(centre, first);
  const p = frame(centre, view);
  const [w, back] = [R * 1.4, -R * 0.62];
  for (const [y0, y1, tone] of [[0.5, 6, 0xffd8a0], [6, 13, 0xffa890], [13, 24, 0x6fc8e0]] as const) {
    g.quad(p(-w / 2, y0, back), p(w / 2, y0, back), p(w / 2, y1, back), p(-w / 2, y1, back), tone, view, true);
  }
  g.box(p(0, 0, back - 0.6), [w, 24.4, 0.8], LOT.card, { forward: view });
  disc(g, p(w * 0.27, 12, back + 0.15), view, 5, 14, () => 0xfff4c0, true);
  for (const [x, y] of [[-0.32, 19], [-0.08, 16], [0.33, 21]]) g.box(p(x * w, y, back + 0.2), [13, 1.5, 0.2], 0xffffff, { forward: view, unlit: true });
  for (let k = -3; k <= 3; k++) g.tube(p((k / 7) * w, -6, back - 5), p((k / 7) * w, 20, back - 1), 0.25, 0.25, 4, LOT.wood);
  galleon(g, p(-R * 0.1, 0.2, R * 0.05), norm(add(mul(acrossOf(view), 0.75), mul(view, 0.66))));
  // Something circling.
  const fin = p(R * 0.42, 0.5, R * 0.5);
  for (const s of [0, 1]) {
    const [a, b, c]: [V3, V3, V3] = [add(fin, mul(acrossOf(view), -1.8)), add(fin, mul(acrossOf(view), 1.6)), add(fin, add(mul(acrossOf(view), -1.5), [0, 2.9, 0]))];
    if (s) g.tri(a, b, c, 0x5a7484);
    else g.tri(a, c, b, 0x486070);
  }
  ring(g, add(fin, [0, 0.06, 0]), [1, 0, 0], [0, 0, 1], 2.5, 0.12, () => 0xe8fcff, true, 10, 3);
  return plot(centre, R + 4);
}

function galleon(g: GeoBuilder, base: V3, bow: V3): void {
  const K = 1.45;
  const at = (x: number, y: number, z = 0): V3 => add(base, mul(add(mul(bow, x), add(mul(acrossOf(bow), z), [0, y, 0])), K));
  const hull = (x: number, w: number, y0: number, h: number, l: number, tone: number) => g.box(at(x, y0), [w * K, h * K, l * K], tone, { forward: bow, top: LOT.sand });
  hull(0, 7, 0, 4, 20, LOT.wood);
  hull(0, 7.3, 2.6, 0.7, 20.4, LOT.gold);
  hull(-8, 7, 4, 4, 5, LOT.woodDark);
  hull(9, 5, 4, 1.8, 4, LOT.woodDark);
  g.tube(at(10, 4), at(16.5, 7), 0.35, 0.18, 5, LOT.wood);
  for (const [x, h] of [[-4.5, 14], [3.5, 16.5]]) {
    g.tube(at(x, 3), at(x, h + 3), 0.4, 0.22, 5, LOT.woodDark);
    for (const [y, w] of [[h * 0.42, 9], [h * 0.78, 6.6]]) {
      for (const s of [-1, 1]) {
        const p = frame(at(x + 0.5, y + 2, s * 0.05), mul(bow, s));
        for (let k = 0; k < 4; k++) {
          const [x0, x1] = [(k / 4 - 0.5) * w * K, ((k + 1) / 4 - 0.5) * w * K];
          g.quad(p(x0, -2.6, 0), p(x1, -2.6, 0), p(x1, 2.6, 0), p(x0, 2.6, 0), k % 2 ? PAL.red : 0xfff4e0, mul(bow, s));
        }
      }
    }
    g.box(at(x, h + 2.6), [0.1, 1.2, 2.2], LOT.ink, { forward: bow });
  }
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) g.box(at(-5 + k * 3, 1.1, s * 3.55), [0.3, 0.9, 0.9], LOT.ink, { forward: bow });
}
