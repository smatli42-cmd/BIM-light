// Pojistka proti zacyklení knihovny průniků v Node (most k AI, testy, zátěžová zkouška; RD-98). Prohlížeč bere
// knihovnu i její strom jako ES moduly a hlídá ho covering/robust-clip.ts v jádře; Node je bere jako CommonJS,
// tedy jinou kopii stromu, a na tu jádro bez Node nedosáhne. Soubor nenačítá jádro (běží před každým testem).
import { createRequire } from 'node:module';
import { guardTree } from '../../core/src/covering/tree-guard.ts';

const near = createRequire(import.meta.url);
const tree = createRequire(near.resolve('polygon-clipping'))('splaytree') as {
  prototype?: object;
  default?: { prototype: object };
};
guardTree((tree.default?.prototype ?? tree.prototype) as object);
