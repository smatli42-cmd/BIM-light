// Hrany podhledu v půdorysu: kde se mění výška (čela mezi úrovněmi a volné okraje). Kreslí se čárkovaně a dá se za ně
// podhled vybrat; podhled v jedné výšce přes celou místnost v půdorysu žádnou čáru nemá.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ceilingEdges } from './edges.ts';
import { insidePolys, ringsOf, toSegment } from './segments.ts';
import { solvedCeiling, solvedCeilings, type CeilingSolved } from './solve.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';

/** Hrany spočítaného podhledu jako úsečky; u stěny žádná není. */
export const ceilingEdges2d = (m: Model, s: CeilingSolved): Vec2[][] =>
  ceilingEdges(m, s).map((e) => [e.a, e.b]);

export function ceilingEdgeLines(m: Model, id: Id): Vec2[][] {
  const s = solvedCeiling(m, id);
  return s ? ceilingEdges2d(m, s) : [];
}

/** Obrysy podhledu v půdorysu (zvýraznění výběru). */
export const ceilingOutlines = (m: Model, id: Id): Vec2[][] =>
  (solvedCeiling(m, id)?.regions ?? []).flatMap((r) => ringsOf(r.polygons)).map((r) => [...r]);

/** Podhledy, jejichž hrana leží u bodu (klik v půdorysu). */
export const ceilingEdgesAt = (m: Model, view: View, p: Vec2, tolerance: number): Id[] =>
  solvedCeilings(m)
    .filter((s) => isSelectable(m, view, s.ceiling.id))
    .filter((s) => ceilingEdges(m, s).some((e) => toSegment(p, [e.a, e.b]) <= tolerance))
    .map((s) => s.ceiling.id);

/** Podhledy nad bodem v pohledu (nástroj Podhled, informace o místnosti), nejnižší první. */
export const ceilingsOver = (m: Model, view: View, p: Vec2): Id[] =>
  solvedCeilings(m)
    .filter((s) => isSelectable(m, view, s.ceiling.id))
    .filter((s) => insidePolys(p, s.plan))
    .sort((a, b) => a.bottom - b.bottom)
    .map((s) => s.ceiling.id);

/** Úroveň podhledu nad bodem; null = bod mimo podhled. */
export const levelAt = (s: CeilingSolved, p: Vec2): Id | null =>
  s.levels.find((l) => insidePolys(p, l.plan))?.id ?? null;

/** Viditelný obrys úrovně v půdorysu. */
export const levelOutlines = (s: CeilingSolved, levelId: Id): Vec2[][] =>
  ringsOf(s.levels.find((l) => l.id === levelId)?.plan ?? []).map((r) => [...r]);
