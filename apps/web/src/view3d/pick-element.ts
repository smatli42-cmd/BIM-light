// Prvek pod kurzorem ve 3D, který jde vybrat kliknutím, a prvky pro „Zobrazit výběr ve 3D“. O druhu rozhoduje
// registr druhů jádra (nálezy 57-2, 55-3): nový druh s tělesem jde vybrat a izolovat bez úprav tady.
import {
  hostIdsOf,
  itemOf,
  itemSubject,
  rulesFor,
  subjectState,
  type GraphicView,
  type Id,
  type Model,
} from '@bim-light/core';
import { BODY_KINDS } from '@bim-light/core/solids-3d';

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
  return subjectState(m.display, view, itemSubject(m, it)).locked ? undefined : it.record;
}

/** Prvky pro „Zobrazit výběr ve 3D“ (F4): vybrané prvky s tělesem a hostitelé vybraných otvorů. */
export function selectionElements(m: Model, ids: readonly Id[]): Set<Id> {
  return new Set(
    ids.flatMap((id) => {
      const it = itemOf(m, id);
      if (!it) return [];
      if (BODY_KINDS.has(it.kind)) return [id];
      return rulesFor(it.kind).annotation ? [] : hostIdsOf(it);
    }),
  );
}
