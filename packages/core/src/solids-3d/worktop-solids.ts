// 3D tělesa pracovních desek (E4e): konvexní hranoly kusů z jádra (worktop/solids.ts), jedna barva podle
// materiálu desky. Hrany po kusech (spoj mezi kusy je vidět, švy konvexních částí jednoho kusu ne).
// Jen desky hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech grafiky a skrytí v pohledu.
import type { Vec3 } from '../covering/frame.ts';
import { WORKTOP_FALLBACK_COLOR } from '../item/role-color.ts';
import type { Model } from '../model/types.ts';
import { solidEdges } from '../stair/solid-edges.ts';
import { stairTriangles } from '../stair/solids.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import { worktopSolids } from '../worktop/solids.ts';
import type { Worktop } from '../worktop/types.ts';
import { materialOpacity, type Solid } from './solids.ts';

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
      color: mat?.color ?? WORKTOP_FALLBACK_COLOR,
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
