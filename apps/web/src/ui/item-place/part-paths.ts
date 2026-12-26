// Tvar vlastního dílu zepředu jako cesty v mm (šířka, výška od levého dolního rohu): náhled pod kurzorem, rozvinutá
// deska i hlava panelu kreslí skutečný díl, ne jen obdélník.
import {
  evaluateDraft,
  libraryInProject,
  PART_LIBRARY,
  templateShapes,
  type CustomTemplate,
  type ItemParams,
  type Model,
  type Vec2,
} from '@bim-light/core';

/** Šablona z projektu, nebo vzor knihovny dílů pod jeho klíčem. */
export function partTemplate(m: Model, key: string): CustomTemplate | null {
  const own = m.itemTemplates[key] ?? m.itemTemplates[libraryInProject(m, key) ?? ''];
  const lib = PART_LIBRARY[key];
  return own ?? (lib ? ({ ...lib.def, id: key, version: 1 } as CustomTemplate) : null);
}

export interface PartPaths {
  readonly fills: readonly (readonly Vec2[])[][];
  readonly lines: readonly (readonly Vec2[])[];
}

/** Poslední vyhodnocení každé šablony (tvar se při pohybu kurzoru nemění). */
const memo = new WeakMap<CustomTemplate, { key: string; paths: PartPaths }>();

export function partPaths(m: Model, t: CustomTemplate, params: ItemParams): PartPaths {
  const key = JSON.stringify(params);
  const have = memo.get(t);
  if (have?.key === key) return have.paths;
  const shapes = templateShapes(evaluateDraft(t, params, m.profiles).solids, 'front').filter((x) => !x.cut);
  const pts = shapes.flatMap((x) => x.polygons.flatMap((p) => p.outer));
  const [x0, y0] = [Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y))];
  const at = (r: readonly Vec2[]) => r.map((p) => ({ x: p.x - x0, y: p.y - y0 }));
  const paths = {
    fills: shapes.flatMap((x) => x.polygons.map((p) => [p.outer, ...p.holes].map(at))),
    lines: shapes.flatMap((x) => (x.lines ?? []).map(at)),
  };
  memo.set(t, { key, paths });
  return paths;
}
