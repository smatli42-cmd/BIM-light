// 3D tělesa zábradlí (katalog-schodiste S3): madlo, sloupky a výplň z jádra (railing/solids.ts), jedno těleso
// na materiál (ocel, sklo – průhledné podle materiálu); hrany = obrys sjednocení kusů (stair/solid-edges.ts). Zobrazí se jen zábradlí hlavní varianty ve viditelné
// vrstvě (kategorie railing), po filtru fáze, pravidlech grafiky a skrytí v pohledu.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { railingFacts } from '../railing/draw-view.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { type RailingSolid, railingSolids } from '../railing/solids.ts';
import type { Railing } from '../railing/types.ts';
import { solidEdges } from '../stair/solid-edges.ts';
import { stairTriangles } from '../stair/solids.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#6f7c87';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function railingSolids3d(model: Model, r: Railing): Solid[] {
  const g = railingGeometry(model, r);
  if (typeof g === 'string') return [];
  const byMat = new Map<string, RailingSolid[]>();
  const all = railingSolids(g.parts);
  for (const x of all) byMat.set(x.materialId ?? '', [...(byMat.get(x.materialId ?? '') ?? []), x]);
  return [...byMat].map(([materialId, list]) => {
    const own = new Set(list);
    const mat = materialId ? model.materials[materialId] : undefined;
    return {
      elementId: r.id,
      materialId: materialId || null,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: list.flatMap((x) => stairTriangles(x).flatMap(flat)),
      edges: solidEdges(
        list,
        all.filter((x) => !own.has(x)),
      ),
    };
  });
}

/** Zábradlí, která 3D pohled ukáže. */
export const shownRailings = (model: Model, view: GraphicView): Railing[] =>
  categoryState(model.display, view, 'railing').visible
    ? Object.values(model.railings ?? {}).filter(
        (r) =>
          r.variant.kind === 'main' &&
          viewShows(model, view, r.id) &&
          resolveGraphics(model.display, view, railingFacts(model, r)).effect.visible,
      )
    : [];
