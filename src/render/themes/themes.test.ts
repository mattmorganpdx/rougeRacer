import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { trackDefs } from '../../track/tracks';
import { disposeTree } from '../world';
import { loadTheme, themeNow } from './index';

describe.each(trackDefs.map((def) => [def.id, def] as const))('the theme of %s', async (_, def) => {
  const theme = await loadTheme(def.theme);

  it('exists, and dresses every kind of zone on the track', () => {
    expect(themeNow(def.theme)).toBe(theme);
    for (const { kind } of def.zones ?? []) expect(theme.zones).toContain(kind);
  });

  it('has flights to show it off with', () => {
    expect(theme.flights.length).toBeGreaterThan(1);
    for (const { at } of theme.flights) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(1);
    }
  });
});

describe('disposeTree', () => {
  it('frees every geometry, material and texture once, however they are shared', () => {
    const [geometry, map] = [new THREE.BoxGeometry(), new THREE.Texture()];
    const material = new THREE.MeshBasicMaterial({ map });
    const shader = new THREE.ShaderMaterial({ uniforms: { picture: { value: new THREE.Texture() } } });
    const freed = [geometry, map, material, shader, shader.uniforms.picture.value as THREE.Texture].map((thing) => {
      const gone = vi.fn();
      (thing as THREE.Texture).addEventListener('dispose', gone);
      return gone;
    });
    const [scene, root, inner] = [new THREE.Scene(), new THREE.Group(), new THREE.Group()];
    inner.add(new THREE.InstancedMesh(geometry, material, 2), new THREE.Points(new THREE.BufferGeometry(), shader));
    root.add(new THREE.Mesh(new THREE.BufferGeometry(), material), inner);
    scene.add(root);
    disposeTree(root);
    for (const gone of freed) expect(gone).toHaveBeenCalledTimes(1);
    expect(scene.children).toEqual([]);
  });
});
