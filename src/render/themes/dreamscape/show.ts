import * as THREE from 'three';
import type { BonusStage, Ribbon } from '../../../bonus/types';
import type { TrackSample } from '../../../track/types';
import { add, GeoBuilder, mixHex, mul, rng, scaleHex, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { smoothstep } from '../../field';
import { forwardOf, onRoad } from '../../road';
import type { Look } from './looks';

/** Beats of road ahead of the car on which gates are up, and behind it. */
const AHEAD = 18;
const BEHIND = 1;
/** Beats a gate takes to grow when it comes up. */
const GROW = 3;
/** Beats behind the car between which a gate goes down again. The camera is not half a beat behind it. */
const SINK = { from: 0.02, to: 0.24 };
const GATE_HEIGHT = 3.3;
const MISSED = 0x5a5078;
/** Bars of light in the sea on either side of the road, from the start of the song to its end. */
const METERS = 64;

/** Across a lane a metre wide: a hoop with a star on it. */
function hoop(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const outline: V3[] = [[-0.5, 0, 0], [-0.5, 0.72, 0], [-0.3, 1, 0], [0.3, 1, 0], [0.5, 0.72, 0], [0.5, 0, 0]];
  const inner = outline.map(([x, y]): V3 => [x * 0.8, y === 0 ? 0 : y * 0.87, 0]);
  for (let i = 0; i < outline.length - 1; i++) {
    for (const z of [-0.05, 0.05]) {
      const at = (p: V3): V3 => [p[0], p[1], z];
      g.quad(at(outline[i]), at(outline[i + 1]), at(inner[i + 1]), at(inner[i]), 0xffffff, [0, 0, z]);
    }
    const [a, b] = [inner[i], inner[i + 1]];
    g.quad([a[0], a[1], -0.05], [b[0], b[1], -0.05], [b[0], b[1], 0.05], [a[0], a[1], 0.05], 0xb0b0b0);
  }
  g.star([0, 1.12, 0], [1, 0, 0], [0, 1, 0], 0.2, 0.06, 0xffffff);
  return g.build();
}

/** On the road in front of a gate: three arrowheads, the nearest the brightest. */
function runway(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  for (let i = 0; i < 3; i++) {
    const z = -0.12 - i * 0.3;
    const tone = scaleHex(0xffffff, 0.95 - i * 0.25);
    for (const s of [-1, 1]) g.quad([0, 0, z], [0, 0, z - 0.14], [s * 0.42, 0, z - 0.26], [s * 0.42, 0, z - 0.12], tone, UP);
  }
  return g.build();
}

/** Everything that keeps time: the beats painted on the road, the gates on them, the bends, and the meters in the sea. */
export class Show {
  readonly group = new THREE.Group();
  private hoops: THREE.InstancedMesh;
  private runways: THREE.InstancedMesh;
  private meters: THREE.InstancedMesh;
  private meterAt: { x: number; z: number; tall: number; beat: number; part: number }[];
  private bends: THREE.MeshBasicMaterial[];
  private beats = { beat: { value: 0 }, calm: { value: 0 } };
  private frames: THREE.Matrix4[];
  private tones: number[];
  private size = new THREE.Matrix4();
  private spot = new THREE.Matrix4();
  private color = new THREE.Color();

  constructor(
    private ribbon: Ribbon,
    look: Look,
  ) {
    const { chart, laneWidth } = ribbon;
    const most = Math.min(chart.gates.length, AHEAD + BEHIND + 2);
    const neon = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      for (let i = 0; i < count; i++) mesh.setColorAt(i, this.color.setHex(0xffffff));
      this.group.add(mesh);
      return mesh;
    };
    this.hoops = instanced(hoop(), neon, most);
    this.runways = instanced(runway(), neon, most);
    this.tones = chart.gates.map((g) => look.gates[Math.sign(g.lane) + 1]);
    this.frames = chart.gates.map(({ beat, lane }) => {
      const c = ribbon.sampleAt(ribbon.sAt(beat));
      const [f, u] = [forwardOf(c), c.up];
      const forward = new THREE.Vector3(f[0], 0, f[2]);
      const up = new THREE.Vector3(u.x, u.y, u.z);
      const right = new THREE.Vector3().crossVectors(up, forward).normalize();
      return new THREE.Matrix4().makeBasis(right, up, right.clone().cross(up)).setPosition(...onRoad(c, lane * laneWidth, 0.05));
    });

    this.group.add(this.paintBeats());
    this.bends = chart.holds.map((hold) => {
      const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
      this.group.add(new THREE.Mesh(this.paintBend(hold, look), material));
      return material;
    });

    const bar = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    this.meters = instanced(bar, new THREE.MeshBasicMaterial(), METERS * 2);
    const rand = rng(5);
    this.meterAt = Array.from({ length: METERS * 2 }, (_, i) => {
      const beat = ((Math.floor(i / 2) + 0.5) / METERS) * (chart.beats + 20);
      const c = ribbon.sampleAt(ribbon.sAt(beat));
      const out = (i % 2 ? 1 : -1) * (c.width / 2 + 16 + rand() * 12);
      this.meters.setColorAt(i, this.color.setHex(mixHex(look.meters[0], look.meters[1], rand())));
      return { x: c.pos.x + c.right.x * out, z: c.pos.z + c.right.z * out, tall: c.pos.y * (0.7 + rand() * 0.7), beat, part: i % 5 };
    });
  }

  /** A line across the road on every beat, wider on the first of a bar. Each lights up as the car gets to it: a metronome to look at. */
  private paintBeats(): THREE.Mesh {
    const { ribbon } = this;
    const [pos, when]: [number[], number[]] = [[], []];
    for (let beat = 0; beat < ribbon.chart.beats; beat++) {
      const c = ribbon.sampleAt(ribbon.sAt(beat));
      const half = c.width / 2 - 0.6;
      const deep = beat % 4 === 0 ? 0.55 : 0.2;
      const at = (x: number, z: number): V3 => add(onRoad(c, x, 0.035), mul([c.tangent.x, c.tangent.y, c.tangent.z], z));
      const [a, b, d, e] = [at(-half, -deep), at(half, -deep), at(half, deep), at(-half, deep)];
      pos.push(...a, ...d, ...b, ...a, ...e, ...d);
      for (let i = 0; i < 6; i++) when.push(beat);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('when', new THREE.Float32BufferAttribute(when, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: this.beats,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float when;
        varying float vOff, vBar;
        uniform float beat;
        void main() {
          vOff = when - beat;
          vBar = step(mod(when, 4.0), 0.5);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying float vOff, vBar;
        uniform float calm;
        void main() {
          float near = 1.0 - smoothstep(4.0, 22.0, vOff);
          float lit = exp(-5.0 * abs(vOff)) * mix(1.0, 0.35, calm);
          gl_FragColor = vec4(mix(vec3(0.72, 0.66, 0.95), vec3(1.0), lit), (0.16 + 0.24 * vBar) * near + 0.6 * lit);
        }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** The band to drift along, with arrows the way to steer. */
  private paintBend({ from, to, side }: Ribbon['chart']['holds'][number], look: Look): THREE.BufferGeometry {
    const { ribbon } = this;
    const g = new GeoBuilder();
    const [start, end] = [ribbon.sAt(from), ribbon.sAt(to)];
    const wide = ribbon.laneWidth * 0.62;
    const tone = look.gates[side + 1];
    const between = (s: number, visit: (a: TrackSample, b: TrackSample, i: number) => void) => {
      for (let i = 0; s + i * 2 < end; i++) visit(ribbon.sampleAt(s + i * 2), ribbon.sampleAt(s + i * 2 + 2), i);
    };
    between(start, (a, b) => {
      g.quad(onRoad(a, -wide, 0.05), onRoad(a, wide, 0.05), onRoad(b, wide, 0.05), onRoad(b, -wide, 0.05), scaleHex(tone, 0.34), UP);
      for (const x of [-wide, wide]) g.quad(onRoad(a, x - 0.14, 0.07), onRoad(a, x + 0.14, 0.07), onRoad(b, x + 0.14, 0.07), onRoad(b, x - 0.14, 0.07), tone, UP);
    });
    for (let s = start + 3; s < end - 3; s += 10) {
      const point = (x: number, z: number) => onRoad(ribbon.sampleAt(s + z), side * x, 0.09);
      for (const z of [-1, 1]) g.quad(point(1.1, 0), point(0.25, 0), point(-0.9, z * 1.7), point(-0.05, z * 1.7), mixHex(tone, PAL.white, 0.5), UP);
    }
    return g.build();
  }

  update(stage: BonusStage, calm: boolean): void {
    const { chart, laneWidth } = this.ribbon;
    const { beat } = stage;
    this.beats.beat.value = beat;
    this.beats.calm.value = calm ? 1 : 0;

    let shown = 0;
    chart.gates.forEach((gate, i) => {
      const off = gate.beat - beat;
      if (off > AHEAD || off < -BEHIND || shown >= this.hoops.count) return;
      const how = stage.gates[i];
      const hit = how === 'perfect' || how === 'good';
      // Up out of the road, a little wider once the car is through, and down again before the camera gets there: it would fill the picture, on every beat.
      const grown = Math.min(1, (AHEAD - off) / GROW) * (1 - smoothstep(SINK.from, SINK.to, -off));
      const open = hit ? 1 + Math.min(1, -off * 5) * 0.25 : 1;
      this.spot.copy(this.frames[i]).multiply(this.size.makeScale(laneWidth * 0.94 * open, GATE_HEIGHT * grown * open, 1.6));
      this.hoops.setMatrixAt(shown, this.spot);
      const tone = how === 'miss' ? MISSED : hit ? mixHex(this.tones[i], PAL.white, calm ? 0.3 : 0.7) : this.tones[i];
      this.hoops.setColorAt(shown, this.color.setHex(tone));
      this.spot.copy(this.frames[i]).multiply(this.size.makeScale(laneWidth, 1, how === null ? 12 : 0.001));
      this.runways.setMatrixAt(shown, this.spot);
      this.runways.setColorAt(shown, this.color.setHex(this.tones[i]));
      shown++;
    });
    for (const mesh of [this.hoops, this.runways]) {
      for (let i = shown; i < mesh.count; i++) mesh.setMatrixAt(i, this.size.makeScale(0, 0, 0));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }

    const bend = stage.holds.indexOf(null);
    this.bends.forEach((material, i) => material.color.setScalar(i === bend && stage.holding ? 1.7 : i === bend ? 1 : 0.6));

    // One more of every five for each layer the band has.
    const kick = Math.exp(-4 * (beat - Math.floor(beat)));
    this.meterAt.forEach(({ x, z, tall, beat: when, part }, i) => {
      const playing = part < stage.layers || stage.result !== null;
      const wave = 0.5 + 0.5 * Math.sin(when * 1.9 + Math.floor(beat) * 2.4);
      const height = playing ? tall * (0.45 + 0.4 * wave + (calm ? 0 : 0.3 * kick)) : 1.5;
      this.meters.setMatrixAt(i, this.spot.makeScale(5, Math.max(0.1, height), 5).setPosition(x, 0, z));
    });
    this.meters.instanceMatrix.needsUpdate = true;
  }
}
