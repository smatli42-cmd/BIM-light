// Změna spodku stěny otvory neposune (nález z praxe 2026-12-28, Rozhodl Code okna 52): parapet se měří od
// podlaží jako Sill Height v Revitu, takže okno i dveře zůstanou ve své výšce. Uložený parapet je od spodku
// stěny, proto se při změně spodku přepočte. Otvor, který by ze stěny vyčníval, se posune jen o přesah.
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { openingsOf } from './geometry.ts';
import type { Opening } from './types.ts';

/** Menší rozdíl výšky je jen zaokrouhlení (mm). */
const TOL = 0.01;

/** Otvory stěny s parapetem přepočteným tak, aby po změně její výšky zůstaly stát (jen ty, co se mění). */
export function openingsKeptInPlace(model: Model, before: Wall, after: Wall): Opening[] {
  // Díly vikýře řídí vikýř; parapet se u nich měří od spodku čela.
  if (before.generator) return [];
  const old = resolveHeight(model, before.height);
  const now = resolveHeight(model, after.height);
  const drop = old.bottom - now.bottom;
  if (Math.abs(drop) < TOL) return [];
  return openingsOf(model, before.id).map((o) => {
    const highest = now.top - now.bottom - o.height;
    return { ...o, sill: Math.max(0, Math.min(o.sill + drop, highest)) };
  });
}
