// Hranice pro Prodloužit / Oříznout z modelu: stěny podlaží svými líci (AutoCAD quick mode = všechny
// prvky; Revit prodlužuje stěnu k líci jiné stěny), trámy osou v půdorysu (konec trámu se pak zakončí
// k líci druhého trámu ve 3D, beam/end-cut.ts).
import { tangentAt, withEnd, type Path, type PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { connectionsOf, findWall, sidesFor, typeToEnd, wallSection } from '../wall/queries.ts';
import type { Beam } from '../beam/types.ts';
import type { Boundary } from './plan.ts';

/** Osa trámu v půdorysu. */
export const beamPlanPath = (b: Beam): Path => ({
  kind: 'line',
  start: { x: b.start.x, y: b.start.y },
  end: { x: b.end.x, y: b.end.y },
});

const allowed = (only: readonly Id[] | undefined, id: Id, self: Id) =>
  id !== self && (!only || only.includes(id));

/** Přímý líc protažený za konec o `d` (oblouk zůstane). */
function stretch(p: Path, end: PathEnd, d: number): Path {
  if (p.kind !== 'line') return p;
  const t = tangentAt(p, end);
  const s = end === 'end' ? d : -d;
  const q = end === 'end' ? p.end : p.start;
  return withEnd(p, end, { x: q.x + t.x * s, y: q.y + t.y * s });
}

/** Konce stěn napojené v T na `self` (jejich líce končí na líci `self`, ne na její referenční čáře). */
function teeEnds(model: Model, self: Id): Map<Id, PathEnd> {
  const out = new Map<Id, PathEnd>();
  for (const c of connectionsOf(model, self)) {
    const { own, other } = sidesFor(c, self);
    const e = own.at === 'ATPATH' ? typeToEnd(other.at) : null;
    if (e) out.set(other.wallId, e);
  }
  return out;
}

/**
 * Líce stěn podlaží (bez prvku `self`); `only` = jen tyto hranice (např. viditelné v pohledu). Líce stěny,
 * která na `self` dochází v T, se protáhnou přes celou tloušťku `self` – i ty ji protínají.
 */
export function wallBoundaries(model: Model, storeyId: Id, self: Id, only?: readonly Id[]): Boundary[] {
  const out: Boundary[] = [];
  const tees = teeEnds(model, self);
  const w = findWall(model, self);
  const reach = w ? 2 * wallSection(model, w).thickness + 1 : 0;
  for (const g of allWallGeometry(model, storeyId).values()) {
    if (!allowed(only, g.wallId, self)) continue;
    const e = tees.get(g.wallId);
    const f = (p: Path) => (e ? stretch(p, e, reach) : p);
    out.push({ elementId: g.wallId, curves: [f(g.faces.ref), f(g.faces.opp)] });
  }
  return out;
}

/** Osy trámů podlaží v půdorysu (bez svislých sloupků – v půdorysu jsou bodem). */
export function beamBoundaries(model: Model, storeyId: Id, self: Id, only?: readonly Id[]): Boundary[] {
  const out: Boundary[] = [];
  for (const e of Object.values(model.elements)) {
    if (e.category !== 'beam' || e.storeyId !== storeyId || !allowed(only, e.id, self)) continue;
    if (Math.hypot(e.end.x - e.start.x, e.end.y - e.start.y) < 1) continue;
    out.push({ elementId: e.id, curves: [beamPlanPath(e)] });
  }
  return out;
}
