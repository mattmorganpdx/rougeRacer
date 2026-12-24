import * as THREE from 'three';
import type { Track } from '../track/types';
import type { Steps } from './steps';
import { EVERGREEN, World } from './world';

/** Objects are drawn for the card one at a time, by having this layer while it is their turn. */
const TURN = 1;

/**
 * Builds the world for a track and sends it to the graphics card piece by piece, so that the first real frame of it costs no more
 * than any other. If it is left off half way (`return`), nothing stays behind.
 */
export function* putUp(track: Track, renderer: THREE.WebGLRenderer): Steps<World> {
  const world = yield* World.raise(track);
  let whole = false;
  try {
    yield* send(world, renderer);
    whole = true;
    return world;
  } finally {
    if (!whole) world.dispose();
  }
}

/**
 * Gets the wait for every shader there is over with. Three.js asks each about itself when it is first drawn with, and the answer only comes once
 * the card is done with all it has been sent: for the name tags or the streaks of light that would be at the start of a race, or in the middle.
 */
export function meetShaders({ info }: THREE.WebGLRenderer): void {
  for (const program of (info.programs ?? []) as unknown as readonly { getUniforms(): unknown }[]) program.getUniforms();
}

/** Has the shaders of these compiled for this scene, and kept, before anything is drawn with them. */
export function rehearse(materials: readonly THREE.Material[], renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'color']) geometry.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const parts = new THREE.Group().add(...materials.map((material) => new THREE.Mesh(geometry, material)));
  renderer.compile(parts, camera, scene);
  for (const material of materials) EVERGREEN.add(material);
  meetShaders(renderer);
}

const known = new WeakSet<object>();

/**
 * Shaders go with the last material that uses them, and compiling them again is most of what a second visit to a venue would cost.
 * There are some forty in all, so the first material to bring one along is never disposed of.
 */
function keepShaders(all: readonly Drawn[], renderer: THREE.WebGLRenderer): void {
  for (const material of all.flatMap((o) => o.material)) {
    const { currentProgram: program } = renderer.properties.get(material) as { currentProgram?: object };
    if (!program || known.has(program)) continue;
    known.add(program);
    EVERGREEN.add(material);
  }
}

type Drawn = THREE.Mesh | THREE.Points | THREE.Line;

function* send(world: World, renderer: THREE.WebGLRenderer): Steps<void> {
  const scene = new THREE.Scene();
  scene.fog = world.fog;
  // What a shader is made for includes the number of lights, so there are as many as in the real scene.
  const lights = [new THREE.HemisphereLight(), new THREE.DirectionalLight()];
  for (const light of lights) light.layers.enable(TURN);
  scene.add(world.root, ...lights);
  const camera = new THREE.PerspectiveCamera();
  camera.layers.set(TURN);
  const hidden: THREE.Object3D[] = [];
  const culled: Drawn[] = [];
  const all: Drawn[] = [];
  world.root.traverse((o) => {
    if (!o.visible) hidden.push(o);
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line)) return;
    all.push(o);
    if (o.frustumCulled) culled.push(o);
  });
  try {
    for (const o of hidden) o.visible = true;
    for (const o of culled) o.frustumCulled = false;
    renderer.compile(scene, camera);
    keepShaders(all, renderer);
    const programs = (renderer.info.programs ?? []) as unknown as readonly { isReady(): boolean }[];
    while (!programs.every((p) => p.isReady())) if (yield 'wait') break;
    for (const o of all) {
      o.layers.enable(TURN);
      // A corner of the picture that is about to be cleared. Anywhere else would need shaders of its own.
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      o.layers.disable(TURN);
      yield;
    }
  } finally {
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    world.root.removeFromParent();
  }
}
