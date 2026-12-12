// Tažení povrchu myší (navrh-povrchove-srafy 4.7; pokyn uživatele 2026-12-11): ze stromu povrchů nebo ze
// seznamu materiálů (výchozí povrch materiálu) na plochu ve 3D. Při tažení prohlížeč nedá data přečíst
// (jen typ), proto si tažený povrch pamatujeme i tady – pro zvýraznění a štítek pod kurzorem.
export const APPEARANCE_MIME = 'application/x-bim-appearance';

let dragged: string | null = null;

/** Povrch, který se právě táhne, nebo null. */
export const draggedAppearance = (): string | null => dragged;

/** Začátek tažení povrchu `id` (onDragStart zdroje). */
export function startAppearanceDrag(e: DragEvent, id: string) {
  dragged = id;
  e.dataTransfer?.setData(APPEARANCE_MIME, id);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
}

/** Konec tažení (onDragEnd zdroje – i po Esc nebo puštění mimo). */
export function endAppearanceDrag() {
  dragged = null;
}

/** Nese událost tažený povrch? (dragover zná jen typy dat). */
export const carriesAppearance = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes(APPEARANCE_MIME);
