// 3D tělesa pracovních desek (E4e): konvexní hranoly kusů z jádra (worktop/solids.ts), jedna barva podle
// materiálu desky. Hrany po kusech (spoj mezi kusy je vidět, švy konvexních částí jednoho kusu ne).
// Jen desky hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech grafiky a skrytí v pohledu.
import {
  categoryState,
  resolveGraphics,
  solidEdges,
  stairTriangles,
  viewShows,
  worktopFacts,
  worktopSolids,
  type GraphicView,
  type Model,
  type Vec3,
  type Worktop,
} from '@bim-light/core';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#c9b48f';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function worktopSolids3d(model: Model, w: Worktop): Solid[] {
  const all = worktopSolids(model, w);
  if (!all.length) return [];
  const mat = w.materialId ? model.materials[w.materialId] : undefined;
  const pieces = [...new Set(all.map((x) => x.piece))];
  return [
    {
      elementId: w.id,
      materialId: w.materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: all.flatMap((x) => stairTriangles(x).flatMap(flat)),
      edges: pieces.flatMap((p) => solidEdges(all.filter((x) => x.piece === p))),
    },
  ];
}

/** Desky, které 3D pohled ukáže. */
export const shownWorktops = (model: Model, view: GraphicView): Worktop[] =>
  categoryState(model.display, view, 'furniture').visible
    ? Object.values(model.worktops ?? {}).filter(
        (w) =>
          w.variant.kind === 'main' &&
          viewShows(model, view, w.id) &&
          resolveGraphics(model.display, view, worktopFacts(w)).effect.visible,
      )
    : [];
