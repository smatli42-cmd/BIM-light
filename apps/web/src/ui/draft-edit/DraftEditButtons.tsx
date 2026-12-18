// Skupiny nástrojů 2D kresby ED3 / ED4 (kreslení, šrafa, kóty) jedním tlačítkem s nabídkou – popisky skupin
// pro lištu příkazů B (tool-defs.ts). Palety ploch jsou od revize rozhraní R3 paleta C (palette/).
export const DRAFT_GROUPS = [
  { id: 'draw', label: 'Kreslit (tečny, mnohoúhelník, elipsa, křivka)' },
  { id: 'hatch', label: 'Šrafa klikem do oblasti' },
  { id: 'dim', label: 'Kóty 2D (poloměr, průměr, úhel, oblouk, hodnota)' },
] as const;
