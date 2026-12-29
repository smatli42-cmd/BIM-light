// Popiska na zkoušku (docs/maketa-editor-popisek.md, náhled v Editoru typů): typ na zvoleném kusu, posunutý
// a s volbou čáry, bez zápisu do modelu. Kreslí stejná cesta jako výkres (drawDraft), jen položka je dočasná.
import type { Primitive } from '../drawing/primitives.ts';
import { drawDraftText } from '../drafting/draw-text.ts';
import { draftGraphics } from '../drafting/draw.ts';
import { DRAFT_DEFAULTS, type DraftItem } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { composeLines, type LabelLine } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import type { LabelLayout } from '../label/layout.ts';
import type { PieceOutline } from '../label/leader.ts';
import type { LabelType } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import { viewTextSettings } from '../style/text-settings.ts';
import type { GraphicView } from '../view/types.ts';
import { pieceFootprint } from './facts.ts';
import { furnitureTagLayout, type TagShape } from './tag.ts';

/** Kus, na kterém se typ ukazuje: hodnoty polí a obrys v půdorysu. */
export interface LabelSubject {
  readonly elementId: Id | null;
  readonly values: ScheduleRow;
  readonly piece: PieceOutline;
}

const SAMPLE_SIZE = { width: 1800, depth: 600, height: 2400 } as const;

/** Vzorový kus pro projekt bez nábytku. */
export const SAMPLE_SUBJECT: LabelSubject = {
  elementId: null,
  values: {
    mark: 'A01',
    name: 'Šatní skříň',
    kind: 'Skříň',
    ...SAMPLE_SIZE,
    size: '1800 × 600 × 2400',
    material: 'Dub',
    room: '101 Ložnice',
    storey: '1.NP',
    status: '',
    variant: '',
  },
  piece: {
    outline: [
      { x: -900, y: -300 },
      { x: 900, y: -300 },
      { x: 900, y: 300 },
      { x: -900, y: 300 },
    ],
    center: { x: 0, y: 0 },
  },
};

/** Kus nábytku jako předloha náhledu; null = neexistuje. */
export function labelSubject(m: Model, elementId: Id): LabelSubject | null {
  const values = labelValues(m, 'furniture', elementId);
  const piece = pieceFootprint(m, elementId);
  return values && piece && { elementId, values, piece };
}

/** Zařizovací předmět jako předloha náhledu štítku; bez předmětu vzorové WC. */
export function fixtureLabelSubject(m: Model, elementId: Id | null): LabelSubject {
  const values = elementId && labelValues(m, 'fixture', elementId);
  const piece = elementId && pieceFootprint(m, elementId);
  if (values && piece) return { elementId, values, piece };
  const { outline, center } = SAMPLE_SUBJECT.piece;
  return {
    elementId: null,
    values: {
      ...{ mark: 'WC1', name: 'WC závěsné', description: 'WC závěsné', dims: '360 × 530', top: '400' },
      ...{ connections: 'S, K DN 90', room: '101 Koupelna', storey: '1.NP', status: '', variant: '' },
    },
    piece: { center, outline: outline.map((p) => ({ x: p.x / 5, y: p.y })) },
  };
}

export interface LabelSample {
  readonly lines: readonly LabelLine[];
  readonly layout: LabelLayout;
  readonly primitives: readonly Primitive[];
  /** Pero obrysu a čáry po vyhodnocení grafiky. */
  readonly pen: number;
}

/** Popiska typu `type` na kusu, `offset` od jeho středu (mm výkresu). */
export function sampleLabel(
  m: Model,
  view: GraphicView & { readonly storeyId: Id },
  o: { type: LabelType; subject: LabelSubject; offset?: Vec2; scale: number },
): LabelSample {
  const { type, subject, offset = { x: 0, y: 0 }, scale } = o;
  const { center } = subject.piece;
  const lines = composeLines(type, subject.values);
  const shape: TagShape = {
    kind: 'label',
    tip: center,
    elbow: { x: center.x + offset.x, y: center.y + offset.y },
    text: '',
    height: type.size.mm / type.size.ratio,
    link: { elementId: subject.elementId ?? '', typeId: type.id },
    tag: { type, lines, piece: subject.piece },
  };
  const { pen, lineType } = DRAFT_DEFAULTS;
  const d: DraftItem = {
    id: 'label-sample',
    owner: { kind: 'storey', storeyId: view.storeyId },
    shape,
    pen,
    lineType,
    color: null,
    annotationLayerId: '',
    locked: false,
  };
  const g = draftGraphics(m, view, d);
  const ts = viewTextSettings(m.display, view);
  return {
    lines,
    layout: furnitureTagLayout(shape, scale),
    primitives: drawDraftText(d, shape, g, scale, ts),
    pen: g.projectionPen,
  };
}
