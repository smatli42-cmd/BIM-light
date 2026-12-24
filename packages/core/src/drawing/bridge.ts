// Výplň s dírou je jeden obrys s mostem k díře („klíčová dírka“). Obtah výplně, který kryje šev mezi sousedy, by most
// u průhledné výplně ukázal jako čáru – takový obrys se neobtahuje.
import type { Vec2 } from '../geometry/index.ts';

const known = new WeakMap<readonly Vec2[], boolean>();

/** Vrací se obrys po stejné hraně zpátky? */
export function hasBridge(polygon: readonly Vec2[]): boolean {
  const hit = known.get(polygon);
  if (hit !== undefined) return hit;
  const edges = new Set<string>();
  const back = polygon.some((a, i) => {
    const b = polygon[(i + 1) % polygon.length] as Vec2;
    if (a.x === b.x && a.y === b.y) return false;
    edges.add(`${a.x},${a.y},${b.x},${b.y}`);
    return edges.has(`${b.x},${b.y},${a.x},${a.y}`);
  });
  known.set(polygon, back);
  return back;
}
