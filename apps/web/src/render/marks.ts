// Které primitivum kresby je zvýrazněné: vybraná anotace (kóta, 2D kresba, značka 2D…) se kreslí barvou výběru
// a tlustší (standard ručního kreslení 2.14), stejně jako obrys vybraného prvku. Jedno místo pro všechny
// druhy z registru – opakovaná chyba „vybraná značka není vidět“ (kolo oprav Z1) se tak nemůže vrátit
// u dalšího druhu (hlídá marks.test.ts).
import {
  ELEMENT_KINDS,
  pickKeyOfKind,
  rulesFor,
  type Id,
  type Model,
  type PickKey,
  type Primitive,
} from '@bim-light/core';
import type { Mark } from './highlight.ts';
import type { Selection } from '../session/selection.ts';

/** Klíče výběru anotací, které se zvýrazňují barvou své kresby (ostatní prvky obrysem, viz outlines.ts). */
export const MARKED_KEYS: readonly PickKey[] = [
  ...new Set(ELEMENT_KINDS.filter((k) => rulesFor(k).annotation).flatMap((k) => pickKeyOfKind(k) ?? [])),
];

/** Části modelu (`model.drafts`, `symbols`, `sections`…) druhů anotací, které jdou vybrat – podle registru. */
const MARKED_PARTS: readonly string[] = [
  ...new Set(
    ELEMENT_KINDS.filter((k) => rulesFor(k).annotation && pickKeyOfKind(k)).map((k) => rulesFor(k).part),
  ),
];

/** Vybrané anotace, jejichž kresba se zvýrazní. */
export const markedSelection = (sel: Selection): Id[] => MARKED_KEYS.flatMap((k) => sel.of(k));

/** Id vlastníka primitiva: kóta nebo anotace z registru (2D kresba, značka 2D, značka řezu…; i text a zakončení). */
export function markOwner(model: Model, p: Primitive): Id | undefined {
  const el = p.source.elementId;
  const rec = (part: string) => (model as unknown as Record<string, Record<Id, unknown> | undefined>)[part];
  return p.source.dimensionId ?? (el && MARKED_PARTS.some((part) => rec(part)?.[el]) ? el : undefined);
}

export interface MarkSets {
  readonly selected: ReadonlySet<Id>;
  readonly hover: ReadonlySet<Id>;
  readonly flash: ReadonlySet<Id>;
}

/** Zvýraznění primitiva: blikání > výběr > pod kurzorem; null = kreslí se běžně. */
export function markOf(model: Model, p: Primitive, m: MarkSets): Mark | null {
  const id = markOwner(model, p);
  if (!id) return null;
  if (m.flash.has(id)) return 'flash';
  if (m.selected.has(id)) return 'select';
  return m.hover.has(id) ? 'hover' : null;
}
