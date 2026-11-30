// Co se ve 3D okně zvýrazní barvou výběru (připomínka uživatele 2026-11-30, okna 3): stěny, desky,
// střechy, trámy i okna a dveře (tělesa výplně mají id otvoru – rám, křídla, sklo, kování) a otvory
// v deskách. Jen vzhled okna, model se nemění.
import type { Selection } from '../session/selection.ts';

export const selected3dIds = (x: Selection): string[] => [
  ...x.walls,
  ...x.slabs,
  ...x.roofs,
  ...x.beams,
  ...x.openings,
  ...x.slabOpenings,
];
