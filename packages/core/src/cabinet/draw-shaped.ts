// Tvarované dílce v půdorysu (atyp A3b): vodorovný dílec z obrysu se kreslí obrysem (oblouky rozložené),
// ostatní dílce obdélníkem kvádru; profilový dílec v půdorysné rovině pásem mezi krajními čarami (po oblouku tvarem, pokos v rohu),
// ve svislé rovině obalem kusu při pohledu shora.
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
    const plan = (part.plane ?? 'plan') === 'plan';
    return partSegments(part, p).flatMap((s) => {
      const role = `profilový dílec ${part.id}:${s.index}`;
      const at = (pts: readonly { x: number; y: number }[]) => pts.map((q) => toPlan(f, q.x, q.y));
      // Půdorysná dráha: pás mezi krajními čarami (po oblouku tvarem); jinak obal kusu shora.
      const rings = !plan
        ? [convexHull(at(s.pieces.flatMap((pc) => [...pc.start, ...pc.end])))]
        : s.ring
          ? s.rails.map((r) => at(r.slice(0, -1)))
          : [at([...s.rails[0], ...[...s.rails[1]].reverse()])];
      return rings.map((points) => ({
        kind: 'line' as const,
        points,
        closed: true,
        stroke,
        source: { elementId: c.id, role },
      }));
    });
  });
}
