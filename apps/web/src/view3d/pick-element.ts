// Prvek pod kurzorem ve 3D, který jde vybrat kliknutím, a prvky pro „Zobrazit výběr ve 3D“. O druhu rozhoduje
// registr druhů jádra (nálezy 57-2, 55-3): nový druh s tělesem jde vybrat a izolovat bez úprav tady.
import {
  CEILING_SUBJECT,
  hostIdsOf,
  itemOf,
  itemSubject,
  rulesFor,
  subjectState,
  type GraphicView,
  type Id,
  type Model,
  type ModelItem,
} from '@bim-light/core';
import { BODY_KINDS } from '@bim-light/core/solids-3d';

const inCeiling = (it: ModelItem) => it.kind === 'electro' && !!it.record.inCeiling;

/** Prvek, který klik na těleso `id` vybere; zamčená vrstva 3D pohledu = jako do prázdna. */
export function pickedElement(
  m: Model,
  view: GraphicView,
  id: string | null,
): { readonly id: string } | undefined {
  const it = id ? itemOf(m, id) : null;
  if (!it || !rulesFor(it.kind).selectable) return undefined;
  // Otvor má ve 3D vlastní těleso, jen když má výplň (okno, dveře, střešní okno).
  if ((it.kind === 'opening' || it.kind === 'slabOpening') && !it.record.fill) return undefined;
  // Zařízení v podhledu se ve 3D řídí vrstvou podhledů, elektro mu dává jen značku na výkrese.
  const subject = inCeiling(it) ? CEILING_SUBJECT : itemSubject(m, it);
  return subjectState(m.display, view, subject).locked ? undefined : it.record;
}

/** Prvky pro „Zobrazit výběr ve 3D“ (F4): vybrané prvky s tělesem a hostitelé vybraných otvorů. */
export function selectionElements(m: Model, ids: readonly Id[]): Set<Id> {
  return new Set(
    ids.flatMap((id) => {
      const it = itemOf(m, id);
      if (!it) return [];
      // Z elektra má těleso jen zařízení v podhledu, zásuvka by izolovala prázdno.
      if (BODY_KINDS.has(it.kind) && (it.kind !== 'electro' || inCeiling(it))) return [id];
      return rulesFor(it.kind).annotation ? [] : hostIdsOf(it);
    }),
  );
}
