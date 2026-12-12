// 3D náhled typu střešního okna (Rozhodl Code 48, připomínka uživatele 2026-12-12): okno ve výseku pultové
// střechy 35° se skladbou, kolmo k rovině, s ostěním – tělesa ze stejného jádra jako hlavní 3D okno
// (roofWindowPreview → střecha s otvorem + díly okna). Jen čtení jádra; výsledek se pamatuje k typu.
import { findRoof, roofWindowPreview, roofWindowSolids, type Vec3, type WindowType } from '@bim-light/core';
import { roofSolids3d } from '../../view3d/roof-solids.ts';

export interface PreviewPart {
  readonly mesh: readonly number[];
  readonly edges?: readonly number[];
  readonly color: string;
  readonly opacity: number;
}

export interface RoofPreview3D {
  readonly parts: readonly PreviewPart[];
  readonly center: Vec3;
}

const cache = new WeakMap<WindowType, RoofPreview3D | null>();

/** Tělesa náhledu střešního okna (null = typ není střešní okno nebo se náhled nepovedl). */
export function roofPreview3D(t: WindowType): RoofPreview3D | null {
  if (!t.roof) return null;
  if (cache.has(t)) return cache.get(t) ?? null;
  const r = roofWindowPreview(t);
  const roof = typeof r === 'string' ? undefined : findRoof(r.model, r.roofId);
  const o = typeof r === 'string' ? undefined : r.model.slabOpenings[r.openingId];
  const out =
    typeof r === 'string' || !roof || !o
      ? null
      : {
          parts: [
            ...roofSolids3d(r.model, roof).flatMap((x) => (x.mesh ? [{ ...x, mesh: x.mesh }] : [])),
            ...roofWindowSolids(r.model, o),
          ],
          center: r.center,
        };
  cache.set(t, out);
  return out;
}
