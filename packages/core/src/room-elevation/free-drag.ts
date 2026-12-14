// Tah šikmé čáry dělení ve výkresu obkladu (dělení ploch D2, Rozhodl Code 3): oba body se posunou o stejný
// vektor. Bod, který by vyjel z líce, by dal zápornou vzdálenost od konce líce nebo podlahy (kontrola rozdílu
// 2026-12-14) – pak se uloží průsečíky posunuté přímky s okrajem líce (táž přímka, body uvnitř).
import type { Vec2 } from '../geometry/index.ts';
import { bindPoint } from '../division/divide.ts';
import { rebindAt } from '../division/edit.ts';
import { clipParam, freePoint, lineThrough, pointAt, uEnd, uStart } from '../division/line.ts';
import type { RunExtent } from '../division/segments.ts';
import type { FreePoint } from '../division/types.ts';

const EPS = 0.5;

/** Body šikmé čáry `pts` posunuté o `dx`, `dy`; null = přímka by z líce úplně vyjela. */
export function freeDragPts(
  pts: readonly [FreePoint, FreePoint],
  ext: RunExtent,
  dx: number,
  dy: number,
): readonly [FreePoint, FreePoint] | null {
  const moved = pts.map((x) => {
    const at = freePoint(x, ext);
    return { x: at.x + dx, y: at.y + dy };
  }) as [Vec2, Vec2];
  const inside = (m: Vec2) =>
    m.x >= uStart(ext) - EPS && m.x <= uEnd(ext) + EPS && m.y >= ext.vb - EPS && m.y <= ext.vt + EPS;
  if (moved.every(inside))
    return pts.map((x, i) => ({
      u: { from: x.u.from, d: rebindAt((moved[i] as Vec2).x, ext, x.u.from) },
      v: { from: x.v.from, d: rebindAt((moved[i] as Vec2).y, ext, x.v.from) },
    })) as [FreePoint, FreePoint];
  const l = lineThrough(moved[0], moved[1]);
  const c = l && clipParam(l, { u0: uStart(ext), u1: uEnd(ext), v0: ext.vb, v1: ext.vt });
  if (!l || !c) return null;
  return [bindPoint(pointAt(l, c[0]), ext), bindPoint(pointAt(l, c[1]), ext)];
}
