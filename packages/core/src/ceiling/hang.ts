// Kam až podhled nad sebou sahá: závěsy a čelo u volného okraje končí na skutečné konstrukci nad místem (střecha,
// vikýř, deska). Kde nad místem nic není, končí ve výšce stropu místnosti.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { facesOver, levelOver, type AboveFace } from './above.ts';
import { roomPolys, type CeilingSolved } from './solve.ts';
import { isDefaultTop } from './structure.ts';

const cache = new WeakMap<CeilingSolved, readonly AboveFace[]>();

/** Konstrukce nad celou místností: volný okraj se dívá i kousek vedle podhledu. */
function facesAround(m: Model, s: CeilingSolved): readonly AboveFace[] {
  const known = cache.get(s);
  if (known) return known;
  const faces = facesOver(m, s.ceiling, [...s.plan, ...(s.room ? roomPolys(m, s.room) : [])], s.floor);
  cache.set(s, faces);
  return faces;
}

/** Výška, ke které závěs v bodě sahá. */
export function hangLevel(m: Model, s: CeilingSolved, p: Vec2): number {
  const z = Math.max(...s.levels.map((l) => l.bottom));
  const real = levelOver(facesAround(m, s), p, z);
  if (real === null) return s.top;
  // Vršek místnosti zadaný uživatelem platí, dokud podhled není nad ním.
  const own = !!s.room && !isDefaultTop(s.room.top) && s.top === s.structure;
  return own ? Math.min(real, s.structure) : real;
}
