// Tvarované dílce v půdorysu (atyp A3b): vodorovný dílec z obrysu se kreslí obrysem (oblouky rozložené),
// ostatní dílce obdélníkem kvádru; profilový dílec v půdorysné rovině pásem mezi krajními čarami (po oblouku tvarem, pokos v rohu),
// ve svislé rovině obalem kusu při pohledu shora; svislá noha průřezem profilu (dutina v jemné podrobnosti).
// Pero z položky kresby `cabinet.boards`, kus zakrytý shora dílcem (podnož pod deskou) `cabinet.hidden`
// (připomínka uživatele 2026-12-18 k J3).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { boardOutlineHoles, boardOutlinePolygon } from './board-outline.ts';
import { isConvex } from '../cutout/plate.ts';
import { cutoutHoles } from '../cutout/outline.ts';
import { difference } from '../covering/polygon.ts';
import { boardBox, boxOutline, toPlan, type CabinetFrame } from './frame.ts';
import { miterRing } from './miter.ts';
import { partSegments } from './profile-part-solids.ts';
import { convexHull } from './sheet-hull.ts';
import type { Board, Cabinet } from './types.ts';

/** Obrys dílce v půdorysu: vodorovný z obrysu jeho tvarem, jinak obdélník kvádru. */
export function boardPlanRing(f: CabinetFrame, b: Board): Vec2[] {
  if (b.miter && b.orientation !== 'flat') return miterRing(f, b);
  if (b.orientation !== 'flat' || !b.outline) return boxOutline(f, boardBox(b));
  return boardOutlinePolygon(b).map((p) => toPlan(f, b.x + p.x, b.y + p.y));
}

/**
 * Obrysy dílce v půdorysu včetně děr (E4f / 1): vodorovný dílec s výřezy nebo otvory obrysu se kreslí jako
 * obrys bez materiálu – vnější obrysy a obrysy děr (výřez u hrany je zářez ve vnějším obrysu).
 */
export function boardPlanRings(f: CabinetFrame, b: Board): Vec2[][] {
  const holes = b.orientation === 'flat' ? boardOutlineHoles(b) : [];
  const cuts = b.orientation === 'flat' ? cutoutHoles(b.cutouts) : [];
  if (!holes.length && !cuts.length) return [boardPlanRing(f, b)];
  const at = (p: Vec2) => toPlan(f, b.x + p.x, b.y + p.y);
  return difference([{ outer: boardOutlinePolygon(b), holes }], cuts).flatMap((pl) => [
    pl.outer.map(at),
    ...pl.holes.map((h) => h.map(at)),
  ]);
}

/** Profilové dílce v půdorysu: obal úseku shora. */
export function drawProfilePartsPlan(
  m: Model,
  c: Cabinet,
  f: CabinetFrame,
  gx: ElementGraphics,
): Primitive[] {
  const seen = gx.item('cabinet.boards')?.stroke;
  const hidden = gx.item('cabinet.hidden')?.stroke;
  return (c.profileParts ?? []).flatMap((part) => {
    const p = m.profiles[part.profileId];
    if (!p) return [];
    // Šikmá a kuželová noha shora obalem paty i vršku.
    const plan = (part.plane ?? 'plan') === 'plan' && !part.level;
    return partSegments(part, p).flatMap((s) => {
      const role = `profilový dílec ${part.id}:${s.index}`;
      const pts = s.pieces.flatMap((pc) => [...pc.start, ...pc.end]);
      const stroke = coveredByBoard(c.boards, pts) ? hidden : seen;
      if (!stroke) return [];
      const at = (q: readonly { x: number; y: number }[]) => q.map((v) => toPlan(f, v.x, v.y));
      const hull = () => convexHull(at(pts));
      // Svislý kus: průřez profilu shora, dutina jen v jemné podrobnosti; konvexní profil obalem.
      const upright = () => {
        const [outer = [], ...holes] = s.section.map(at);
        const inner = gx.item('cabinet.hardware') ? holes : [];
        return [isConvex(outer) || isConvex([...outer].reverse()) ? hull() : outer, ...inner];
      };
      // Půdorysná dráha: pás mezi krajními čarami (po oblouku tvarem); jinak obal kusu shora.
      const bands = s.ring
        ? s.rails.map((r) => at(r.slice(0, -1)))
        : [at([...s.rails[0], ...[...s.rails[1]].reverse()])];
      const rings = !plan ? [hull()] : bands.flatMap((r) => (flatRing(r) ? upright() : [r]));
      return rings.map((ring) => ({
        kind: 'line' as const,
        points: ring,
        closed: true,
        stroke,
        source: { elementId: c.id, role },
      }));
    });
  });
}

/** Pás bez plochy (svislá noha v půdorysné dráze má krajní čáry splývající v bodě). */
const flatRing = (r: readonly Vec2[]): boolean => {
  const area = r.reduce((a, q, i) => {
    const n = r[(i + 1) % r.length] as Vec2;
    return a + q.x * n.y - n.x * q.y;
  }, 0);
  return Math.abs(area) < 2;
};

/** Kus profilu (body v soustavě skříně) leží celý pod některým dílcem a v jeho obrysu shora. */
function coveredByBoard(boards: readonly Board[], pts: readonly Vec3[]): boolean {
  if (!pts.length) return false;
  const lo = (k: 'x' | 'y' | 'z') => Math.min(...pts.map((q) => q[k]));
  const hi = (k: 'x' | 'y' | 'z') => Math.max(...pts.map((q) => q[k]));
  const e = 0.5;
  return boards.some((b) => {
    const o = boardBox(b);
    return (
      o.z >= hi('z') - e &&
      o.x <= lo('x') + e &&
      o.x + o.dx >= hi('x') - e &&
      o.y <= lo('y') + e &&
      o.y + o.dy >= hi('y') - e
    );
  });
}
