// Názvy výkresu kusu a jeho pohledů: bez vlastního názvu jdou za kusem („A3 Pult – čelo“). Počet stejných kusů
// v projektu (Revit Assembly Type: stejné celky mají jedny výkresy) se čte z klíče shody kusů.
import { sameTypeIds } from '../furniture/type-marks.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { PIECE_VIEW_SIDE_NAMES, type PieceDrawing, type PieceViewRef, type PieceViewSide } from './types.ts';

/** Označení a název kusu („A3 Pult“); prázdný řetězec = kus v modelu není. */
export function pieceLabel(m: Model, targetId: Id): string {
  const x = m.cabinets?.[targetId] ?? m.furnitureAssemblies?.[targetId];
  if (x) return `${x.mark} ${x.name}`.trim();
  const it = m.items?.[targetId];
  return it ? `${it.mark ?? ''} ${m.itemTypes?.[it.typeId]?.name ?? 'Předmět'}`.trim() : '';
}

export const pieceDrawingName = (m: Model, d: PieceDrawing): string =>
  d.name || `${pieceLabel(m, d.targetId)}${d.parts ? ' – část' : ''}`;

/** Krátký název pohledu ve skupině výkresu („čelo“, „řez A“). */
export function pieceViewName(s: Pick<Section, 'mark'> & { readonly piece: PieceViewRef }): string {
  const name = PIECE_VIEW_SIDE_NAMES[s.piece.side];
  return s.mark === s.piece.side ? name : `${name} ${s.mark}`;
}

export const pieceSectionName = (m: Model, d: PieceDrawing, s: Section): string =>
  s.piece ? `${pieceDrawingName(m, d)} – ${pieceViewName({ ...s, piece: s.piece })}` : s.name;

const paramsKey = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x)); // prettier-ignore

/** Kusy stejné jako `targetId` včetně něj (hlavní návrh). */
export function sameIds(m: Model, targetId: Id): Id[] {
  const it = m.items?.[targetId];
  if (!it) return m.cabinets?.[targetId] || m.furnitureAssemblies?.[targetId] ? sameTypeIds(m, targetId) : [];
  const key = paramsKey([it.params, !!it.mirrored]);
  return Object.values(m.items)
    .filter((x) => x.typeId === it.typeId && x.variant.kind === it.variant.kind)
    .filter((x) => paramsKey([x.params, !!x.mirrored]) === key)
    .map((x) => x.id);
}

/** Výkres celého kusu: vlastní, nebo stejného kusu, který už výkres má. */
export function drawingOfPiece(m: Model, targetId: Id): PieceDrawing | null {
  const whole = Object.values(m.pieceDrawings ?? {}).filter((d) => !d.parts);
  if (!whole.length) return null;
  const own = whole.find((d) => d.targetId === targetId);
  if (own) return own;
  const same = new Set(sameIds(m, targetId));
  return whole.find((d) => same.has(d.targetId)) ?? null;
}

/** Pohledy výkresu v pořadí založení. */
export const pieceSections = (m: Model, drawingId: Id): (Section & { piece: PieceViewRef })[] =>
  Object.values(m.sections ?? {}).filter(
    (s): s is Section & { piece: PieceViewRef } => s.piece?.drawingId === drawingId,
  );

export const pieceViews3d = (m: Model, drawingId: Id) =>
  Object.values(m.views3d ?? {}).filter((v) => v.piece?.drawingId === drawingId);

/** Pohledy výkresu celého kusu podle strany (víc řezů téhož druhu = poslední); kus bez výkresu nemá žádný. */
export function pieceViewIds(m: Model, targetId: Id): Partial<Record<PieceViewSide, Id>> {
  const d = drawingOfPiece(m, targetId);
  return d ? Object.fromEntries(pieceSections(m, d.id).map((s) => [s.piece.side, s.id])) : {};
}
