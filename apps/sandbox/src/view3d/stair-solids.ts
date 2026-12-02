// 3D těleso schodiště (katalog-schodiste S1): stupně a podesty z jádra (stair/solids.ts) v barvě materiálu
// typu; hrany = obvody stěn těles. Zobrazí se jen schodiště hlavní varianty ve viditelné vrstvě (kategorie
// stair). Výběr klikem ve 3D a kresba v půdorysu přijdou v S2.
import {
  categoryState,
  resolveGraphics,
  stairFacts,
  viewShows,
  stairGeometry,
  stairSolids,
  stairTriangles,
  type GraphicView,
  type Model,
  type Stair,
  type StairSolid,
  type Vec3,
} from '@bim-light/core';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#b5b5b5';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function stairSolids3d(model: Model, s: Stair): Solid[] {
  const g = stairGeometry(model, s);
  if (typeof g === 'string') return [];
  // Jedno těleso na materiál (ŽB deska, ocel schodnic, dřevo nášlapů – konstrukce podle typu).
  const byMat = new Map<string, StairSolid[]>();
  for (const x of stairSolids(g, s.width)) {
    const k = x.materialId ?? g.type.materialId ?? '';
    byMat.set(k, [...(byMat.get(k) ?? []), x]);
  }
  return [...byMat].map(([materialId, list]) => {
    const mat = materialId ? model.materials[materialId] : undefined;
    return {
      elementId: s.id,
      materialId: materialId || null,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: list.flatMap((x) => stairTriangles(x).flatMap(flat)),
      edges: list.flatMap((x) =>
        x.faces.flatMap((f) => f.flatMap((p, i) => flat([p, f[(i + 1) % f.length] as Vec3]))),
      ),
    };
  });
}

/** Schodiště, která 3D pohled ukáže (hlavní varianta, vrstva, filtr fáze a pravidla, skrytí v pohledu). */
export const shownStairs = (model: Model, view: GraphicView): Stair[] =>
  categoryState(model.display, view, 'stair').visible
    ? Object.values(model.stairs ?? {}).filter(
        (s) =>
          s.variant.kind === 'main' &&
          viewShows(model, view, s.id) &&
          resolveGraphics(model.display, view, stairFacts(model, s)).effect.visible,
      )
    : [];
