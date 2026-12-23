import { ShaderChunk } from 'three';
import type { Plugin } from 'vite';

/** The materials of three.js that the game uses, by the names of their shaders. Ours are `ShaderMaterial`s, which bring their own and may include any part of these. */
const USED = { MeshBasicMaterial: 'meshbasic', MeshLambertMaterial: 'meshlambert', PointsMaterial: 'points' };
/** Three.js puts these into every shader. */
const ALWAYS = ['colorspace_pars_fragment', 'tonemapping_pars_fragment'];
const BUILT_IN = /\bTHREE\.((?:Mesh|Line|Points|Sprite|Shadow)\w*Material)\b/g;
/** These do with the shader of a basic one. */
const PLAIN = ['LineBasicMaterial'];

const chunks = ShaderChunk as unknown as Readonly<Record<string, string>>;

function needed(): Set<string> {
  const found = new Set<string>();
  const take = (name: string) => {
    if (found.has(name)) return;
    if (!(name in chunks)) throw new Error(`three.js has no shader called "${name}" any more`);
    found.add(name);
    for (const [, part] of chunks[name].matchAll(/#include <([\w./]+)>/g)) take(part);
  };
  for (const name of [...ALWAYS, ...Object.values(USED).flatMap((n) => [`${n}_vert`, `${n}_frag`])]) take(name);
  return found;
}

/**
 * Leaves the shaders of materials that the game does not have out of the build: they are text, so nothing else would. That is about a tenth of
 * what has to arrive before the first race. A material that is not on the list stops the build, rather than showing up black.
 */
export const slimThree: Plugin = {
  name: 'slim-three',
  apply: 'build',
  transform(code, id) {
    if (/\/src\/.*\.ts$/.test(id)) {
      for (const [, material] of code.matchAll(BUILT_IN)) {
        if (!(material in USED) && !PLAIN.includes(material)) this.error(`${material} is not in scripts/slim-three.ts, so its shader would be missing`);
      }
      return null;
    }
    if (!/three\/build\/three\.module\.js$/.test(id)) return null;
    const keep = needed();
    let slim = code;
    for (const [name, text] of Object.entries(chunks)) {
      if (keep.has(name)) continue;
      const literal = JSON.stringify(text);
      if (!slim.includes(literal)) this.error(`The shader "${name}" is written in another way than it was: see scripts/slim-three.ts`);
      slim = slim.replace(literal, () => JSON.stringify(`#error ${name} was left out by scripts/slim-three.ts`));
    }
    return { code: slim, map: null };
  },
};
