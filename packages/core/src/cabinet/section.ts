// Skříň v řezu a pohledu (návrh nábytku N2 – pohled na čelo a svislý řez, vzor kap. 3a): každý dílec je
// konvexní těleso (solids.ts, i se šikminou a zaklopením); rovinou řezu proříznutý dílec = řezaný kus se
// šrafou materiálu (každý dílec zvlášť, spáry mezi deskami zůstanou vidět), za rovinou pohledové plochy.
// Značky: úhlopříčky otevírání na čele dvířek (vrchol na straně závěsů, ČSN 01 3420 jako u oken) a dílce
// schované za dvířky čárkovaně. Pera a typy čar z položek kresby (funkce grafiky).
import { hingeEdges, isFront } from './roles.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { allCabinets, cabinetFacts } from './draw-view.ts';
import { boardBox, cabinetFrame, toPlan } from './frame.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Skříně, které řez / pohled ukáže, s grafikou. */
export function sectionCabinets(model: Model, s: Section): { c: Cabinet; g: ElementGraphics }[] {
  if (!categoryState(model.display, s, 'furniture').visible) return [];
  return allCabinets(model).flatMap((c) => {
    if (c.variant.kind !== 'main' || !viewShows(model, s, c.id)) return [];
    const g = resolveGraphics(model.display, s, cabinetFacts(c));
    return g.effect.visible ? [{ c, g }] : [];
  });
}

/** Řezané kusy dílců (jen řez; každý dílec zvlášť). */
export function cabinetSectionCut(model: Model, c: Cabinet, f: SectionFrame, s: Section): CutPiece[] {
  return cabinetSolids(model, c).flatMap((x) => convexCut(c.id, x.materialId ?? '', [x], f, s.range));
}

export function cabinetSectionProjection(model: Model, c: Cabinet, f: SectionFrame, s: Section): Projected[] {
  return convexProjection(c.id, cabinetSolids(model, c), f, s.range);
}

/** Bod v souřadnicích výkresu: u a hloubka za rovinou svého úseku (zalomený řez má úseky v různé hloubce). */
export function at(f: SectionFrame, p: Vec2): { u: number; d: number } {
  const { u, d } = toFrame(f, p);
  const part = f.parts.find((x) => u >= x.u0 - 0.5 && u <= x.u1 + 0.5) ?? f.parts[0];
  return { u, d: d - (part?.d0 ?? 0) };
}

/** Obdélník tělesa na výkrese (u, z) a jeho hloubka za rovinou (nejbližší a nejvzdálenější bod). */
export function onSheet(f: SectionFrame, x: CabinetSolid) {
  const pts = x.faces.flat();
  const us = pts.map((p) => at(f, p).u);
  const ds = pts.map((p) => at(f, p).d);
  const zs = pts.map((p) => p.z);
  return {
    u0: Math.min(...us),
    u1: Math.max(...us),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
    near: Math.min(...ds),
    far: Math.max(...ds),
  };
}
type Sheet = ReturnType<typeof onSheet>;

export const inFront = (f: SectionFrame, b: Sheet) => b.near >= -0.5 && b.near <= f.depth;
/** Leží obdélník `a` celý pod obdélníky dvířek? (Vzorky 6 × 6; dvoukřídlá dvířka zakrývají přes spáru.) */
function covered(a: Sheet, doors: readonly Sheet[], gap = 5): boolean {
  const grid = [0.02, 0.2, 0.4, 0.6, 0.8, 0.98];
  return grid.every((i) =>
    grid.every((j) => {
      const u = a.u0 + (a.u1 - a.u0) * i;
      const z = a.z0 + (a.z1 - a.z0) * j;
      return doors.some((d) => u >= d.u0 - gap && u <= d.u1 + gap && z >= d.z0 - gap && z <= d.z1 + gap);
    }),
  );
}

const line = (points: Vec2[], stroke: Stroke, id: string, role: string, closed = false): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source: { elementId: id, role },
});

/**
 * Úhlopříčky otevírání na čele dvířek, které je k pozorovateli: obě čáry vycházejí z rohů na straně pantů
 * a sbíhají se uprostřed strany úchytky (připomínka uživatele 2026-12-11).
 */
function doorMarks(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const cf = cabinetFrame(model, c);
  return c.boards.flatMap((b) => {
    if (b.role !== 'door' && b.role !== 'drawerFront') return [];
    const k = boardBox(b);
    const front = at(f, toPlan(cf, k.x + k.dx / 2, k.y)).d;
    const back = at(f, toPlan(cf, k.x + k.dx / 2, k.y + k.dy)).d;
    // Čelo musí mířit k pozorovateli (dvířka z boku nebo zezadu značku nemají).
    if (back - front < k.dy / 2 || front < -0.5 || front > f.depth) return [];
    const [z0, z1] = [cf.z0 + k.z, cf.z0 + k.z + k.dz];
    const ul = at(f, toPlan(cf, k.x, k.y)).u;
    const ur = at(f, toPlan(cf, k.x + k.dx, k.y)).u;
    // Zásuvka: úhlopříčky do kříže (zvyklost truhlářských výkresů, Rozhodl Code).
    if (b.role === 'drawerFront')
      return [
        line(
          [
            { x: ul, y: z0 },
            { x: ur, y: z1 },
          ],
          stroke,
          c.id,
          `otevírání ${b.id}`,
        ),
        line(
          [
            { x: ul, y: z1 },
            { x: ur, y: z0 },
          ],
          stroke,
          c.id,
          `otevírání ${b.id}`,
        ),
      ];
    // Varianta A (pokyn uživatele 2026-12-11): čáry z rohů u pantů, vrchol uprostřed strany úchytky.
    const h = hingeEdges(b);
    const uh = at(f, toPlan(cf, h.hinge, k.y)).u;
    const uf = at(f, toPlan(cf, h.handle, k.y)).u;
    const pts = [
      { x: uh, y: z0 },
      { x: uf, y: (z0 + z1) / 2 },
      { x: uh, y: z1 },
    ];
    return [line(pts, stroke, c.id, `otevírání ${b.id}`)];
  });
}

/** Dílce celé za čely (police, příčky, korpusy zásuvek) čárkovaně – v pohledu na zavřenou skříň nejsou vidět. */
function hiddenBoards(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const solids = cabinetSolids(model, c).map((x) => ({ x, r: onSheet(f, x) }));
  const doors = solids.filter((d) => {
    const b = c.boards.find((x) => x.id === d.x.boardId);
    return !!b && isFront(b) && inFront(f, d.r);
  });
  if (!doors.length) return [];
  return solids.flatMap(({ x, r }) => {
    if (!inFront(f, r) || doors.some((d) => d.x === x)) return [];
    const before = doors.filter((d) => d.r.far <= r.near + 0.5).map((d) => d.r);
    if (!before.length || !covered(r, before)) return [];
    const ring = [
      { x: r.u0, y: r.z0 },
      { x: r.u1, y: r.z0 },
      { x: r.u1, y: r.z1 },
      { x: r.u0, y: r.z1 },
    ];
    return [line(ring, stroke, c.id, `skrytý dílec ${x.boardId}`, true)];
  });
}

/** Poloměr značky kolíku a její odsazení od konce police (mm modelu). */
const PIN_R = 2.5;
const PIN_IN = 8;

/**
 * Kolíky nastavitelných polic (připomínka uživatele – police 2): kroužek pod oběma konci police, kterou je
 * vidět (za zavřenými dvířky ne) – rozliší nastavitelnou polici od pevné (konstrukční) v pohledu i řezu.
 */
function shelfPins(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const solids = cabinetSolids(model, c).map((x) => ({ x, r: onSheet(f, x) }));
  const role = (id: string) => c.boards.find((b) => b.id === id);
  const doors = solids.filter((d) => {
    const b = role(d.x.boardId);
    return !!b && isFront(b) && inFront(f, d.r);
  });
  return solids.flatMap(({ x, r }) => {
    if (role(x.boardId)?.role !== 'shelfAdjustable' || !inFront(f, r)) return [];
    const before = doors.filter((d) => d.r.far <= r.near + 0.5).map((d) => d.r);
    if (before.length && covered(r, before)) return [];
    return [r.u0 + PIN_IN, r.u1 - PIN_IN].map((u) => {
      const ring = Array.from({ length: 12 }, (_, i) => ({
        x: u + PIN_R * Math.cos((i * Math.PI) / 6),
        y: r.z0 - PIN_R + PIN_R * Math.sin((i * Math.PI) / 6),
      }));
      return line(ring, stroke, c.id, `kolík police ${x.boardId}`, true);
    });
  });
}

/** Značky skříní v řezu a pohledu: otevírání dvířek, dílce za dvířky a kolíky nastavitelných polic. */
export function drawCabinetSectionMarks(model: Model, s: Section, f: SectionFrame): Primitive[] {
  return sectionCabinets(model, s).flatMap(({ c, g }) => {
    const open = g.item('cabinet.viewOpening')?.stroke;
    const hidden = g.item('cabinet.viewHidden')?.stroke;
    const pins = g.item('cabinet.viewPins')?.stroke;
    return [
      ...(pins ? shelfPins(model, c, f, pins) : []),
      ...(open ? doorMarks(model, c, f, open) : []),
      ...(hidden ? hiddenBoards(model, c, f, hidden) : []),
    ];
  });
}
