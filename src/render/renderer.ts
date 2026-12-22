import * as THREE from 'three';
import type { CarState } from '../car/types';
import type { Track } from '../track/types';

const INTERNAL_HEIGHT = 270;

/** Skeleton renderer: flat road ribbon, box car, chase camera, low internal resolution. */
export class Renderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 2000);
  private carMesh: THREE.Mesh;
  private camPos = new THREE.Vector3();
  private camReady = false;

  constructor(
    private canvas: HTMLCanvasElement,
    track: Track,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.scene.background = new THREE.Color(0x2a1048);
    this.scene.fog = new THREE.Fog(0x2a1048, 200, 900);
    this.scene.add(new THREE.HemisphereLight(0xffc0e8, 0x301050, 1.6));

    this.scene.add(this.buildRoad(track));
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x1a0a30 }),
    );
    ground.position.y = -1;
    this.scene.add(ground);

    this.carMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1, 4.2).translate(0, 0.6, 0),
      new THREE.MeshLambertMaterial({ color: 0xff3fa4, flatShading: true }),
    );
    this.scene.add(this.carMesh);

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private buildRoad(track: Track): THREE.Mesh {
    const n = track.samples.length;
    const positions = new Float32Array((n + 1) * 2 * 3);
    const colors = new Float32Array((n + 1) * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i <= n; i++) {
      const c = track.samples[i % n];
      const half = c.width / 2;
      const shade = Math.floor(i / 4) % 2 ? 0.32 : 0.26;
      for (const side of [-1, 1]) {
        const o = (i * 2 + (side + 1) / 2) * 3;
        positions[o] = c.pos.x + c.right.x * half * side;
        positions[o + 1] = c.pos.y;
        positions[o + 2] = c.pos.z + c.right.z * half * side;
        colors[o] = shade;
        colors[o + 1] = shade * 0.9;
        colors[o + 2] = shade * 1.4;
      }
      if (i < n) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }

  private resize(): void {
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(Math.round(INTERNAL_HEIGHT * aspect), INTERNAL_HEIGHT, false);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  render(car: CarState): void {
    this.carMesh.position.set(car.x, car.y, car.z);
    this.carMesh.rotation.y = car.heading;

    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const target = new THREE.Vector3(car.x - fx * 8, car.y + 3.2, car.z - fz * 8);
    if (this.camReady) this.camPos.lerp(target, 0.15);
    else this.camPos.copy(target);
    this.camReady = true;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(car.x + fx * 6, car.y + 1, car.z + fz * 6);

    this.renderer.render(this.scene, this.camera);
  }
}
