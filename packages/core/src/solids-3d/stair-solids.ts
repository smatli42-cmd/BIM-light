// 3D těleso schodiště (katalog-schodiste S1, S5a): stupně, podesty, sloupky a patky z jádra
// (stair/solids-all.ts) v barvě materiálu dílu; hrany = obrys sjednocení kusů jednoho materiálu
// (stair/solid-edges.ts – spáry mezi stupni a deskou podesty se nekreslí, hlášení 2026-12-09). Zobrazí se jen schodiště hlavní
// varianty ve viditelné vrstvě (kategorie stair).
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { stairFacts } from '../stair/draw-view.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { solidEdges, withSoffit } from '../stair/solid-edges.ts';
import { stairAllSolidsOf } from '../stair/solids-all.ts';
import { type StairSolid, stairTriangles } from '../stair/solids.ts';
import type { Stair } from '../stair/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#b5b5b5';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function stairSolids3d(model: Model, s: Stair): Solid[] {
  const g = stairGeometry(model, s);
  if (typeof g === 'string') return [];
  // Jedno těleso na materiál (ŽB deska, ocel schodnic, dřevo nášlapů – konstrukce podle typu).
  const byMat = new Map<string, StairSolid[]>();
  const all = stairAllSolidsOf(model, s, g);
  for (const x of all) {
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
      edges: solidEdges(
        withSoffit(list),
        all.filter((x) => !list.includes(x)),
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
