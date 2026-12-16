// Tvarované dílce v půdorysu (atyp A3b): vodorovný dílec z obrysu se kreslí obrysem (oblouky rozložené),
// ostatní dílce obdélníkem kvádru; profilový dílec obalem každého úseku při pohledu shora (pokos v rohu).
// Pero z položky kresby `cabinet.boards` (funkce grafiky).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { boardOutlinePolygon } from './board-outline.ts';
import { boardBox, boxOutline, toPlan, type CabinetFrame } from './frame.ts';
import { partSegments } from './profile-part-solids.ts';
import { convexHull } from './sheet-hull.ts';
import type { Board, Cabinet } from './types.ts';

/** Obrys dílce v půdorysu: vodorovný z obrysu jeho tvarem, jinak obdélník kvádru. */
export function boardPlanRing(f: CabinetFrame, b: Board): Vec2[] {
  if (b.orientation !== 'flat' || !b.outline) return boxOutline(f, boardBox(b));
  return boardOutlinePolygon(b).map((p) => toPlan(f, b.x + p.x, b.y + p.y));
}

/** Profilové dílce v půdorysu: obal úseku shora. */
export function drawProfilePartsPlan(
  m: Model,
  c: Cabinet,
  f: CabinetFrame,
  gx: ElementGraphics,
): Primitive[] {
  const stroke = gx.item('cabinet.boards')?.stroke;
  if (!stroke) return [];
  return (c.profileParts ?? []).flatMap((part) => {
    const p = m.profiles[part.profileId];
    if (!p) return [];
    return partSegments(part, p).map((s) => ({
      kind: 'line' as const,
      points: convexHull(s.pieces.flatMap((pc) => [...pc.start, ...pc.end]).map((q) => toPlan(f, q.x, q.y))),
      closed: true,
      stroke,
      source: { elementId: c.id, role: `profilový dílec ${part.id}:${s.index}` },
    }));
  });
}
