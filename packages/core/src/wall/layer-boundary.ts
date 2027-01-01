// Hranice vrstev uvnitř stěny jako čára v půdorysu (kóta na líc jádra, příčka s přizdívkou; Revit „Faces of core“).
// Pořadí hranice se počítá od referenčního líce: 1 = mezi první a druhou vrstvou. Jen výpočet z modelu (základ 4).
import { usableModel } from '../draw-guard/drawable.ts';
import { offsetPath, type Path } from '../geometry/index.ts';
import { trimPath } from '../junction/trim.ts';
import type { LayerEnd } from '../junction/types.ts';
import { wallJunction } from '../junction/wall.ts';
import type { Model } from '../model/types.ts';
import { builtModel } from './built-model.ts';
import { wallGeometry, type WallGeometry } from './geometry.ts';
import { wallSection } from './queries.ts';
import { slantedLine } from './taper.ts';
import type { Wall } from './types.ts';

const EMPTY: LayerEnd = { variants: [[]], extend: 0, extras: [] };
const known = new WeakMap<WallGeometry, readonly Path[]>();

/** Všechny vnitřní hranice stěny (index 0 = hranice 1); stěna s jednou vrstvou žádnou nemá. */
export function layerBoundaries(given: Model, wall: Wall): readonly Path[] {
  const g = wallGeometry(given, wall);
  const hit = known.get(g);
  if (hit) return hit;
  const model = usableModel(builtModel(given));
  const layers = wallSection(model, wall).layers;
  const far = wall.taper && wall.path.kind === 'line' ? wallSection(model, wall, undefined, 1).layers : null;
  const { ends } = wallJunction(model, wall);
  const out = layers.slice(1).map((l, k) => {
    // Konec čáry podle jádra, když k hranici přiléhá: jádro v napojení dojde dál než omítka.
    const owner = layers[k]?.layer.function === 'core' ? k : k + 1;
    const line = far
      ? slantedLine(wall.path, l.from, far[k + 1]?.from ?? l.from)
      : offsetPath(wall.path, l.from);
    return trimPath(line, {
      start: ends.start.layers[owner] ?? EMPTY,
      end: ends.end.layers[owner] ?? EMPTY,
    });
  });
  known.set(g, out);
  return out;
}

/** Hranice s pořadím `boundary` od referenčního líce, nebo null (taková ve skladbě není). */
export const layerBoundary = (model: Model, wall: Wall, boundary: number): Path | null =>
  layerBoundaries(model, wall)[boundary - 1] ?? null;
