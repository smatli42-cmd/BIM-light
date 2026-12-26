// Kóty k hranám dílců skříně v řezu a pohledu (STAV-interier 1, pokyn uživatele 2026-12-12 „potrebuji
// kotovat … rovnou v pohledu“): levá / pravá hrana dílce na výkrese (vodorovná kóta) a horní / spodní hrana
// (svislá a výšková kóta). Odkaz drží skříň a dílec, ne souřadnici – po změně skříně se kóta přepočítá
// (asociativita jako u boků stěn, základ 4). Hrany se berou z těles dílce (i seříznutých šikminou).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { isSlatId, sheetPoints } from './board-points.ts';
import { sectionCabinets } from './section.ts';
import { inFront, onSheet } from './section-place.ts';
import { cabinetSolids } from './solids.ts';
import { drawnSolids } from './drawn-solids.ts';

/**
 * Hrana dílce, ke které jde kóta: po výkrese vlevo / vpravo / osa (střednice boku), výškově nahoře / dole /
 * osa, vrchol obrysu po výkrese a výškově (board-points.ts; střednice police: pokyn uživatele 2026-12-12 „okotovat i osy policek … bez tloustky lamina“).
 */
export type BoardEdge = 'left' | 'right' | 'axis' | 'top' | 'bottom' | 'mid' | 'pointU' | 'pointZ';

/** Výška horní / spodní hrany dílce (mm k ±0,000); null = skříň nebo dílec neexistuje. */
export function boardZ(
  model: Model,
  cabinetId: Id,
  boardId: Id,
  edge: 'top' | 'bottom' | 'axis',
): number | null {
  const c = model.cabinets?.[cabinetId];
  const xs = c ? cabinetSolids(model, c).filter((x) => x.boardId === boardId) : [];
  const zs = xs.flatMap((x) => x.faces.flat().map((p) => p.z));
  if (!zs.length) return null;
  const [lo, hi] = [Math.min(...zs), Math.max(...zs)];
  return edge === 'top' ? hi : edge === 'bottom' ? lo : (lo + hi) / 2;
}

type Frame = ReturnType<typeof effectiveFrame>;
type OnSheet = ReturnType<typeof onSheet>;

/** Dílec je v řezu vidět: před rovinou řezu, nebo jí proříznutý (stejně pro cíle i hodnotu kóty). */
const boardVisible = (f: Frame, r: OnSheet) => inFront(f, r) || (r.near < 0 && r.far > 0);

/** Rozsah dílce po výkrese řezu (u0–u1) a výškově (z0–z1); null = dílec v řezu není vidět. */
export function boardSpan(model: Model, s: Section, cabinetId: Id, boardId: Id) {
  const c = model.cabinets?.[cabinetId];
  if (!c) return null;
  const f = effectiveFrame(model.sectionPresets, s);
  const rs = drawnSolids(model, c, f)
    .filter((x) => x.boardId === boardId)
    .map((x) => onSheet(f, x))
    .filter((r) => boardVisible(f, r));
  if (!rs.length) return null;
  return {
    u0: Math.min(...rs.map((r) => r.u0)),
    u1: Math.max(...rs.map((r) => r.u1)),
    z0: Math.min(...rs.map((r) => r.z0)),
    z1: Math.max(...rs.map((r) => r.z1)),
  };
}

/** Cíl kóty na dílci: hrana, souřadnice (u u boků, z u horní / spodní) a rozsah druhé souřadnice. */
export interface BoardTarget {
  readonly cabinetId: Id;
  readonly boardId: Id;
  readonly edge: BoardEdge;
  readonly at: number;
  readonly from: number;
  readonly to: number;
  /** Vrchol obrysu (jen `pointU`, `pointZ`). */
  readonly vertex?: number;
}

/** Hrany dílců skříní a lamel a vrcholy obrysů viditelných v řezu (kování a zaklopení ne – nejsou dílce). */
export function boardTargets(model: Model, s: Section): BoardTarget[] {
  const f = effectiveFrame(model.sectionPresets, s);
  return sectionCabinets(model, s).flatMap(({ c }) => {
    const ids = new Set(c.boards.map((b) => b.id));
    const byBoard = new Map<Id, OnSheet[]>();
    for (const x of drawnSolids(model, c, f)) {
      const r = onSheet(f, x);
      if ((!ids.has(x.boardId) && !isSlatId(x.boardId)) || !boardVisible(f, r)) continue;
      byBoard.set(x.boardId, [...(byBoard.get(x.boardId) ?? []), r]);
    }
    return [...byBoard].flatMap(([boardId, rs]) => {
      const [u0, u1] = [Math.min(...rs.map((r) => r.u0)), Math.max(...rs.map((r) => r.u1))];
      const [z0, z1] = [Math.min(...rs.map((r) => r.z0)), Math.max(...rs.map((r) => r.z1))];
      const t = (edge: BoardEdge, at: number, from: number, to: number): BoardTarget => ({
        cabinetId: c.id,
        boardId,
        edge,
        at,
        from,
        to,
      });
      // Osa jen napříč tenkou stranou dílce na výkrese: police výškově, bok či příčka po výkrese.
      const flat = z1 - z0 <= u1 - u0;
      const points = sheetPoints(model, s, c.id, boardId).flatMap((p, vertex) => [
        { ...t('pointU', p.x, p.y, p.y), vertex },
        { ...t('pointZ', p.y, p.x, p.x), vertex },
      ]);
      // Body první: při shodě s hranou vyhraje hrana, změna obrysu ji nerozbije.
      return [
        ...points,
        t('left', u0, z0, z1),
        t('right', u1, z0, z1),
        ...(flat ? [] : [t('axis', (u0 + u1) / 2, z0, z1)]),
        t('top', z1, u0, u1),
        t('bottom', z0, u0, u1),
        ...(flat ? [t('mid', (z0 + z1) / 2, u0, u1)] : []),
      ];
    });
  });
}
