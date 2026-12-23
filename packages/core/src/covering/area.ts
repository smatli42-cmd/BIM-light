// Plocha typů úprav povrchů v projektu (docs/maketa-editor-typu-ostatni.md 2.8: „3 místnosti · 41,2 m²“). Počítá se
// ze stejných ploch jako výkaz a 3D (`surfaces.ts`), nikam se neukládá (základ 4).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allSurfaces } from './surfaces.ts';

const cache = new WeakMap<Model, ReadonlyMap<Id, number>>();

/** Čistá plocha každého použitého typu úpravy (mm², otvory odečtené). */
export function coveringTypeAreas(m: Model): ReadonlyMap<Id, number> {
  const hit = cache.get(m);
  if (hit) return hit;
  const out = new Map<Id, number>();
  for (const s of allSurfaces(m)) if (s.typeId) out.set(s.typeId, (out.get(s.typeId) ?? 0) + s.area);
  cache.set(m, out);
  return out;
}
