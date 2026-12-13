// Co se ve 3D okně zvýrazní barvou výběru (připomínka uživatele 2026-11-30, okna 3; nábytek 2026-12-13):
// každý vybraný prvek, který má ve 3D těleso – stěny, desky, střechy, trámy, okna a dveře (tělesa výplně mají
// id otvoru – rám, křídla, sklo, kování), otvory v deskách, schodiště, zábradlí, skříně i předměty (všechny
// dílce nesou id prvku). Id bez tělesa (kóty, značky řezů) 3D okno přeskočí. Jen vzhled okna, model se nemění.
import type { Selection } from '../session/selection.ts';

export const selected3dIds = (x: Selection): string[] => x.ids();
