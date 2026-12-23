import * as THREE from 'three';
import type { CarState } from '../car/types';
import type { Track } from '../track/types';
import type { CarView } from './car-view';
import { slipAngle } from './chase-camera';
import type { Particles, ParticleShare } from './fx';
import { shareFx, SMOKE_LIFE, STAR_LIFE } from './fx-budget';
import { mixHex } from './geometry';
import { PAL } from './palette';

const SMOKE = [PAL.white, 0xffc4ec, 0xd8c4ff];
const STARS = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.white];
/** Contacts further from the camera than this throw no sparks, metres. */
const SPARK_RANGE = 90;

const rnd = (spread: number) => (Math.random() - 0.5) * spread;
const pick = (tones: readonly number[]) => tones[Math.floor(Math.random() * tones.length)];

export interface FxCar {
  car: Readonly<CarState>;
  view: CarView;
  /** Tints this car's smoke, so a cloud can be told from the player's. */
  tint: number;
}

/** Tyre smoke, Showtime stars and sparks, for the player and for rivals out of their own share of the particles. */
export class CarFx {
  /** Fractions of a particle owed, per car. */
  private debts: { smoke: number; stars: number }[] = [];
  /** Share of the smoke and the stars to make, 0..1. */
  density = 1;

  constructor(
    private particles: Particles,
    private track: Track,
  ) {}

  reset(): void {
    this.debts = [];
    this.particles.clear();
  }

  /** Player first. If `calm` there are few stars round the player, and none that fly in the face of whoever is looking. */
  emit(cars: readonly FxCar[], dt: number, calm = false): void {
    const [player, ...rivals] = cars;
    const slide = Math.min(1, Math.abs(slipAngle(player.car)) / 0.6);
    const rates = shareFx(rivals.map(({ car, view }) => ({ drifting: car.drifting, showtime: car.showtime > 0, distance: view.pose.distance })));
    rates.unshift({ smoke: player.car.drifting ? 80 + 90 * slide : 0, stars: player.car.showtime > 0 ? (calm ? 14 : 70) : 0 });
    rates.forEach((rate, i) => {
      const debt = (this.debts[i] ??= { smoke: 0, stars: 0 });
      const share = i === 0 ? 'player' : 'rivals';
      for (debt.smoke += rate.smoke * this.density * dt; debt.smoke > 1; debt.smoke--) this.smoke(share, cars[i]);
      for (debt.stars += rate.stars * this.density * dt; debt.stars > 1; debt.stars--) this.star(share, cars[i], calm);
    });
  }

  private smoke(share: ParticleShare, { car, view, tint }: FxCar): void {
    const at = view.rearTyre(Math.random() < 0.5 ? 0 : 1, 0.1 + rnd(0.4));
    const v = new THREE.Vector3(car.vx * 0.55 + rnd(4), 0.6 + Math.random() * 1.4, car.vz * 0.55 + rnd(4));
    // Fewer puffs further off, so bigger ones.
    // Fewer of them for want of a faster machine, so bigger ones as well.
    const size = ((0.35 + Math.random() * 0.4) / Math.sqrt(this.density)) * (share === 'player' ? 1 : 1.2 + view.pose.distance / 50);
    const tone = share === 'player' ? pick(SMOKE) : mixHex(PAL.white, tint, Math.random() * 0.45);
    this.particles.spawn(share, 'smoke', at, v, size, SMOKE_LIFE * (0.5 + Math.random() * 0.5), tone);
  }

  private star(share: ParticleShare, { car, view }: FxCar, calm = false): void {
    const player = share === 'player';
    const around = player && !calm;
    const at = around ? view.at(rnd(9), 0.3 + Math.random() * 3, 2 + rnd(10)) : view.at(rnd(4), 0.3 + Math.random() * 2, (player ? 2 : -1) + rnd(4));
    // Left behind, they go past the camera, and one of those can fill the picture.
    const along = player && calm ? 1 : 0.55;
    const v = new THREE.Vector3(car.vx * along + rnd(5), 1 + Math.random() * 4, car.vz * along + rnd(5));
    const size = (0.3 + Math.random() * 0.5) * (player ? 1 : 1 + view.pose.distance / 60);
    this.particles.spawn(share, 'star', at, v, size, STAR_LIFE * (0.6 + Math.random() * 0.4), pick(STARS));
  }

  /** The player has gone through a gate of a bonus stage: stars, and more of them for a perfect one. */
  gateStars(player: FxCar, perfect: boolean): void {
    for (let i = 0; i < (perfect ? 12 : 5); i++) this.star('player', player);
  }

  /** The player has hit a wall at `speed` m/s. */
  wallSparks(player: CarView, speed: number): void {
    const at = player.at(0, 0.6, 0);
    const p = this.track.project(at.x, at.z);
    const side = Math.sign(p.lateral) || 1;
    at.x += p.sample.right.x * side;
    at.z += p.sample.right.z * side;
    const force = Math.min(1, speed / 14);
    for (let i = 0; i < 10 + force * 16; i++) {
      const along = 14 * Math.random();
      const away = side * Math.random() * 6;
      const v = new THREE.Vector3(p.sample.tangent.x * along - p.sample.right.x * away, 2 + Math.random() * 5, p.sample.tangent.z * along - p.sample.right.z * away);
      this.particles.spawn('player', 'spark', at, v, 0.12 + Math.random() * 0.12, 0.3 + Math.random() * 0.4, i % 3 ? PAL.yellow : PAL.white);
    }
  }

  /** Two cars have hit each other at `speed` m/s. They touch between their centres, further from the longer one. */
  contactSparks(share: ParticleShare, a: FxCar, b: FxCar, speed: number): void {
    if (Math.min(a.view.pose.distance, b.view.pose.distance) > SPARK_RANGE) return;
    const at = a.view.at(0, 0.6, 0).lerp(b.view.at(0, 0.6, 0), a.view.halfLength / (a.view.halfLength + b.view.halfLength));
    const [vx, vz] = [(a.car.vx + b.car.vx) / 2, (a.car.vz + b.car.vz) / 2];
    const force = Math.min(1, speed / 10);
    for (let i = 0; i < 8 + force * 14; i++) {
      const v = new THREE.Vector3(vx * 0.8 + rnd(12), 2 + Math.random() * 5, vz * 0.8 + rnd(12));
      this.particles.spawn(share, 'spark', at, v, 0.16 + Math.random() * 0.16, 0.3 + Math.random() * 0.4, i % 3 ? PAL.yellow : PAL.white);
    }
  }
}
