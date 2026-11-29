// Hranice pro Prodloužit / Oříznout z modelu: stěny podlaží svými líci (AutoCAD quick mode = všechny
// prvky; Revit prodlužuje stěnu k líci jiné stěny), trámy osou v půdorysu (konec trámu se pak zakončí
// k líci druhého trámu ve 3D, beam/end-cut.ts).
import type { Path } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWallGeometry } from '../wall/geometry.ts';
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

/** Líce stěn podlaží (bez prvku `self`); `only` = jen tyto hranice (např. viditelné v pohledu). */
export function wallBoundaries(model: Model, storeyId: Id, self: Id, only?: readonly Id[]): Boundary[] {
  const out: Boundary[] = [];
  for (const g of allWallGeometry(model, storeyId).values())
    if (allowed(only, g.wallId, self)) out.push({ elementId: g.wallId, curves: [g.faces.ref, g.faces.opp] });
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
