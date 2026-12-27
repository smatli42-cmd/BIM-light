// Souřadnice odkazu kóty v řezu z modelu: úroveň → z (levelZ), bok prvku → u z obsahu řezu (řezaný prvek
// má přednost před prvkem v pohledu). Kam jde kótu přichytit: úrovně (výškové kóty) a boky prvků.
import type { Id } from '../ids/index.ts';
import { draftPoint, levelZ } from '../level-dim/value.ts';
import type { Model } from '../model/types.ts';
import { exactSectionContent, sectionContent, type SectionContent } from '../section/content.ts';
import type { Section } from '../section/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { beamAxis } from '../beam/geometry.ts';
import { draftDimPoints } from '../drafting/dim-points.ts';
import { furnitureSpan } from '../piece-drawing/spans.ts';
import { sheetPoints } from '../cabinet/board-points.ts';
import { detailSideU } from '../ceiling-sheet/refs.ts';
import { boardSpan, boardTargets } from '../cabinet/board-refs.ts';
import type { SectionDimension, SectionDimRef, SideRef } from './types.ts';

interface Contents {
  readonly exact: SectionContent;
  readonly rounded: SectionContent;
}
const cache = new WeakMap<Model, Map<Id, Contents>>();

function contents(model: Model, s: Section): Contents {
  const byId = cache.get(model) ?? new Map<Id, Contents>();
  cache.set(model, byId);
  const hit = byId.get(s.id);
  if (hit) return hit;
  const exact = exactSectionContent(model, s);
  const c = { exact, rounded: sectionContent(model, s, exact) };
  byId.set(s.id, c);
  return c;
}

/** Obsah řezu v celých mm, spočítaný jednou pro daný model (popisy skladby v řezu). */
export const cachedSectionContent = (model: Model, s: Section): SectionContent => contents(model, s).rounded;

/** Na desetiny mm jako osa trámu (šum výpočtu). */
const tenth = (v: number) => Math.round(v * 10) / 10;

/** Rozsah prvku po výkrese řezu (u0–u1); null = prvek v řezu není. */
function elementSpan(model: Model, s: Section, id: Id): { u0: number; u1: number } | null {
  const c = contents(model, s).exact;
  const row = c.cut.find((r) => r.elementId === id) ?? c.seen.find((r) => r.elementId === id);
  return row ? { u0: tenth(row.u0), u1: tenth(row.u1) } : null;
}

/** Souřadnice odkazu: z (úroveň) nebo u (bok prvku); null = odkaz neplatí. */
export function sectionRefCoord(model: Model, s: Section, ref: SectionDimRef): number | null {
  if (ref.kind !== 'side')
    return s.piece?.plane === undefined ? levelZ(model, ref) : turnedCoord(model, s, ref);
  if (ref.side === 'edge' || ref.side === 'back') return detailSideU(model, ref.elementId, ref.side);
  if (ref.boardId) {
    if (ref.side === 'point')
      return sheetPoints(model, s, ref.elementId, ref.boardId)[ref.vertex ?? 0]?.x ?? null;
    const b = boardSpan(model, s, ref.elementId, ref.boardId);
    if (!b) return null;
    return ref.side === 'left' ? b.u0 : ref.side === 'right' ? b.u1 : (b.u0 + b.u1) / 2;
  }
  if (ref.side === 'axis') return beamAxisU(model, s, ref.elementId);
  if (ref.side === 'draft') return draftPoint(model, ref.elementId, ref.vertex ?? 0)?.x ?? null;
  const span = elementSpan(model, s, ref.elementId);
  return span ? (ref.side === 'left' ? span.u0 : span.u1) : null;
}

/** Pohled na kus shora: svislá souřadnice výkresu je hloubka kusu, ne výška – mají ji jen dílce a 2D kresba. */
function turnedCoord(model: Model, s: Section, ref: Exclude<SectionDimRef, SideRef>): number | null {
  if (ref.kind === 'draft') return levelZ(model, ref);
  if (ref.kind === 'board' && ref.edge === 'point')
    return sheetPoints(model, s, ref.cabinetId, ref.boardId)[ref.vertex ?? 0]?.y ?? null;
  if (ref.kind !== 'board' && ref.kind !== 'edge') return null;
  const b =
    ref.kind === 'board'
      ? boardSpan(model, s, ref.cabinetId, ref.boardId)
      : furnitureSpan(model, s, ref.elementId);
  if (!b) return null;
  return ref.edge === 'top' ? b.z1 : ref.edge === 'bottom' ? b.z0 : (b.z0 + b.z1) / 2;
}

/** Poloha osy trámu po výkrese řezu (střed osy promítnutý na výkres); null = není trám v řezu. */
function beamAxisU(model: Model, s: Section, id: Id): number | null {
  const el = model.elements[id];
  if (el?.category !== 'beam' || !elementSpan(model, s, id)) return null;
  const ax = beamAxis(model, el);
  const f = effectiveFrame(model.sectionPresets, s);
  const mid = { x: (ax.a.x + ax.b.x) / 2, y: (ax.a.y + ax.b.y) / 2, z: 0 };
  return tenth(toFrame(f, mid).u);
}

export interface SideTarget {
  readonly ref: SideRef;
  readonly u: number;
  /** Výškový rozsah prvku (pro přichycení kurzoru k boku). */
  readonly z0: number;
  readonly z1: number;
}

/** Body 2D kresby řezu jako cíle vodorovné kóty (u = poloha bodu po výkrese). */
function draftSides(model: Model, s: Section): SideTarget[] {
  return Object.values(model.drafts ?? {})
    .filter((d) => d.owner.kind === 'section' && d.owner.sectionId === s.id)
    .flatMap((d) =>
      draftDimPoints(d).map((p, vertex) => ({
        ref: { kind: 'side' as const, elementId: d.id, side: 'draft' as const, vertex },
        u: p.x,
        z0: p.y,
        z1: p.y,
      })),
    );
}

/** Boky prvků v řezu, ke kterým jde vodorovná kóta (levý a pravý okraj každé stěny a desky, body 2D kresby). */
export function sideTargets(model: Model, s: Section): SideTarget[] {
  return [...draftSides(model, s), ...boardSides(model, s), ...elementSides(model, s)];
}

/** Levé a pravé hrany dílců skříní (STAV-interier 1). */
function boardSides(model: Model, s: Section): SideTarget[] {
  return boardTargets(model, s).flatMap((t) =>
    t.edge === 'left' || t.edge === 'right' || t.edge === 'axis' || t.edge === 'pointU'
      ? [
          {
            ref: {
              ...{ kind: 'side' as const, elementId: t.cabinetId, boardId: t.boardId },
              side: t.edge === 'pointU' ? ('point' as const) : t.edge,
              ...(t.vertex !== undefined && { vertex: t.vertex }),
            },
            u: t.at,
            z0: t.from,
            z1: t.to,
          },
        ]
      : [],
  );
}

function elementSides(model: Model, s: Section): SideTarget[] {
  const c = contents(model, s).exact;
  const rows = [...c.cut, ...c.seen.filter((r) => !c.cut.some((x) => x.elementId === r.elementId))];
  return rows.flatMap((r) => {
    const top = levelZ(model, { kind: 'edge', elementId: r.elementId, edge: 'top' });
    const bottom = levelZ(model, { kind: 'edge', elementId: r.elementId, edge: 'bottom' });
    if (top === null || bottom === null) return [];
    const beam = model.elements[r.elementId]?.category === 'beam';
    const sides = beam ? (['left', 'right', 'axis'] as const) : (['left', 'right'] as const);
    return sides.flatMap((side) => {
      const ref: SideRef = { kind: 'side', elementId: r.elementId, side };
      const u =
        side === 'axis' ? beamAxisU(model, s, r.elementId) : side === 'left' ? tenth(r.u0) : tenth(r.u1);
      return u === null ? [] : [{ ref, u, z0: bottom, z1: top }];
    });
  });
}

/** Hodnota kóty v řezu (vzdálenost obou odkazů), null = odkaz neplatí. */
export function sectionDimValue(m: Model, s: Section, d: SectionDimension): number | null {
  const [a, b] = [sectionRefCoord(m, s, d.a), sectionRefCoord(m, s, d.b)];
  return a === null || b === null ? null : Math.abs(a - b);
}
