// Souřadnice odkazu kóty v řezu z modelu: úroveň → z (levelZ), bok prvku → u z obsahu řezu (řezaný prvek
// má přednost před prvkem v pohledu). Kam jde kótu přichytit: úrovně (výškové kóty) a boky prvků.
import type { Id } from '../ids/index.ts';
import { draftPoint, levelZ } from '../level-dim/value.ts';
import type { Model } from '../model/types.ts';
import { exactCutRows, exactSeenRows, roundedCutRows, type CutRow } from '../section/content.ts';
import { sectionMemo } from '../section/drawn-model.ts';
import type { Section } from '../section/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { beamAxis } from '../beam/geometry.ts';
import { draftDimPoints } from '../drafting/dim-points.ts';
import { furnitureSpan } from '../piece-drawing/spans.ts';
import { sheetPoints } from '../cabinet/board-points.ts';
import { detailSideU } from '../ceiling-sheet/refs.ts';
import { boardSpan, boardTargets } from '../cabinet/board-refs.ts';
import { sectionRefShown } from '../view/ref-shown.ts';
import { boxLevels, boxSides } from '../beam-box/level.ts';
import { pointOf } from './line-ends.ts';
import type { SectionDimRef, SectionLayerRef, SideRef } from './types.ts';

// Obsah řezu: kóta, popiska ani jiný pohled ho nemění (section/drawn-model.ts), po nich se nepočítá znovu. Prvky
// za rovinou zvlášť – popisy skladby a většina kót je nepotřebují.
const cutRows = sectionMemo((m, s) => {
  const exact = exactCutRows(m, s);
  return { exact, rounded: roundedCutRows(exact) };
}, 'sectionContent');
const seenRows = sectionMemo(exactSeenRows, 'sectionContent');

/** Řezané prvky v celých mm (popisy skladby v řezu). */
export const cachedCutRows = (model: Model, s: Section): readonly CutRow[] => cutRows(model, s).rounded;

/** Na desetiny mm jako osa trámu (šum výpočtu). */
const tenth = (v: number) => Math.round(v * 10) / 10;

/** Rozsah prvku po výkrese řezu (u0–u1); null = prvek v řezu není. */
function elementSpan(model: Model, s: Section, id: Id): { u0: number; u1: number } | null {
  const own = (r: { readonly elementId: Id }) => r.elementId === id;
  const row = boxSides(model, s).get(id) ?? cutRows(model, s).exact.find(own) ?? seenRows(model, s).find(own);
  return row ? { u0: tenth(row.u0), u1: tenth(row.u1) } : null;
}

/** Souřadnice odkazu mimo hranice vrstev: z (úroveň) nebo u (bok prvku); null = odkaz neplatí. */
export function otherRefCoord(
  model: Model,
  s: Section,
  ref: Exclude<SectionDimRef, { kind: 'layer' }>,
): number | null {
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
  if (ref.side === 'point') return pointOf(model, s, ref)?.at.x ?? null;
  if (ref.side === 'axis') return beamAxisU(model, s, ref.elementId);
  if (ref.side === 'draft') return draftPoint(model, ref.elementId, ref.vertex ?? 0)?.x ?? null;
  const span = elementSpan(model, s, ref.elementId);
  return span ? (ref.side === 'left' ? span.u0 : span.u1) : null;
}

/** Pohled na kus shora: svislá souřadnice výkresu je hloubka kusu, ne výška – mají ji jen dílce a 2D kresba. */
function turnedCoord(
  model: Model,
  s: Section,
  ref: Exclude<SectionDimRef, SideRef | SectionLayerRef>,
): number | null {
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
  /** Cíl za přepínačem koty-v-rezu: boky kaslíku a střechy. */
  readonly fresh?: true;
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
  return [...draftSides(model, s), ...boardSides(model, s), ...elementSides(model, s)].filter((t) =>
    sectionRefShown(model, s, t.ref),
  );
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
  const cut = cutRows(model, s).exact;
  const seen = seenRows(model, s).filter((r) => !cut.some((x) => x.elementId === r.elementId));
  const rows = [...cut, ...seen].map((r) => ({ ...r, ...boxSides(model, s).get(r.elementId) }));
  return rows.flatMap((r) => {
    const box = boxLevels(model, r.elementId);
    const level = (edge: 'top' | 'bottom') =>
      box ? box[edge] : levelZ(model, { kind: 'edge', elementId: r.elementId, edge });
    const [top, bottom] = [level('top'), level('bottom')];
    if (top === null || bottom === null) return [];
    const category = model.elements[r.elementId]?.category;
    const beam = category === 'beam';
    const fresh = box || category === 'roof' ? { fresh: true as const } : {};
    const sides = beam ? (['left', 'right', 'axis'] as const) : (['left', 'right'] as const);
    return sides.flatMap((side) => {
      const ref: SideRef = { kind: 'side', elementId: r.elementId, side };
      const u =
        side === 'axis' ? beamAxisU(model, s, r.elementId) : side === 'left' ? tenth(r.u0) : tenth(r.u1);
      return u === null ? [] : [{ ref, u, z0: bottom, z1: top, ...fresh }];
    });
  });
}
