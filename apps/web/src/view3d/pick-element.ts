// Prvek pod kurzorem ve 3D, který jde vybrat kliknutím (zamčená vrstva = jako do prázdna). Prvky mimo
// `elements` (okna, schodiště, zábradlí, skříně, pracovní desky, předměty) mají vlastní seznamy v modelu.
import { subjectState, type Category, type GraphicView, type Model } from '@bim-light/core';

export function pickedElement(
  m: Model,
  view: GraphicView,
  id: string | null,
): { readonly id: string } | undefined {
  if (!id) return undefined;
  // Zamčená vrstva 3D pohledu (panel Vrstvy ve 3D) = prvek nejde vybrat, klik jde jako do prázdna.
  // Strom vrstev: skříň a předmět mají vlastní podkategorii (druh), proto i `kind` (kontrola rozdílu H1).
  const free = (category: Category, kind?: string) =>
    !subjectState(m.display, view, kind ? { category, kind } : { category }).locked;
  const hit = m.elements[id];
  if (hit) return free(hit.category) ? hit : undefined;
  if (m.openings[id]?.fill) return m.openings[id]; // okno / dveře ve 3D = otvor s výplní
  if (m.slabOpenings[id]?.fill) return m.slabOpenings[id]; // střešní okno
  const other = [
    [m.stairs[id], 'stair', 'stair'], // schodiště (S2)
    [m.railings[id], 'railing', 'railing'], // zábradlí (S3)
    [m.cabinets[id], 'furniture', 'cabinet'], // skříň (nábytek N1)
    [m.worktops?.[id], 'furniture', 'worktop'], // pracovní deska (E4e; připomínka uživatele 2026-12-13)
    [m.items?.[id], 'furniture', 'item'], // volný předmět (předměty P1; připomínka uživatele 2026-12-13)
  ] as const;
  return other.find(([el, category, kind]) => el && free(category, kind))?.[0];
}
